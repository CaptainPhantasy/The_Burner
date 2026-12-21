import type {
  HealthResponse,
  Settings,
  Session,
  ProvidersResponse,
  SSEEvent,
  FloydConfig,
  FloydMessageResponse,
} from '../types/api'

type Transport = 'http' | 'ws'

interface StreamCallbacks {
  onText: (text: string) => void
  onToolCall?: (tool: string, args: Record<string, unknown>, id: string) => void
  onToolResult?: (tool: string, id: string, result: unknown, success: boolean) => void
  onImage?: (data: string, format: string, mimeType: string) => void
  onDone: (usage: unknown, sessionId: string) => void
  onError: (error: string) => void
}

interface PendingRequest {
  resolve: (value: unknown) => void
  reject: (reason?: unknown) => void
}

interface StreamEvent {
  id?: string
  type?: string
  error?: string
  sessionId?: string
  tool?: string
  args?: Record<string, unknown>
  callId?: string
  result?: unknown
  success?: boolean
  content?: string
  data?: string
  format?: string
  mimeType?: string
}

interface FloydWebSocketConfig {
  wsUrl: string
  token: string
}

export interface FloydServerConfig {
  baseUrl: string
  apiKey?: string
  authToken?: string
  systemPrompt?: string
  transport?: Transport
}

function detectTransport(baseUrl: string, configuredTransport?: Transport): Transport {
  if (configuredTransport) return configuredTransport
  return baseUrl.startsWith('ws://') || baseUrl.startsWith('wss://') ? 'ws' : 'http'
}

export function toHttpBaseUrl(baseUrl: string): string {
  if (!baseUrl.startsWith('ws://') && !baseUrl.startsWith('wss://')) {
    return baseUrl.replace(/\/$/, '')
  }

  const url = new URL(baseUrl)
  url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:'
  if (url.pathname.endsWith('/mobile')) {
    url.pathname = url.pathname.slice(0, -7) || '/'
  }
  return url.toString().replace(/\/$/, '')
}

function toWebSocketUrl(baseUrl: string): string {
  if (baseUrl.startsWith('ws://') || baseUrl.startsWith('wss://')) {
    return baseUrl.replace(/\/$/, '')
  }

  const url = new URL(baseUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = '/mobile'
  url.search = ''
  url.hash = ''
  return url.toString().replace(/\/$/, '')
}

function randomId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

export class FloydWebSocketClient {
  private readonly config: FloydWebSocketConfig
  private ws: WebSocket | null = null
  private connectPromise: Promise<void> | null = null
  private pending = new Map<string, PendingRequest>()
  private streamCallbacks = new Map<string, StreamCallbacks>()
  private subscribers = new Map<string, Set<(payload: unknown) => void>>()
  private reconnecting = false
  private retries = 0
  private maxRetries = 5
  private backoffMs = [1000, 2000, 4000, 8000, 16000]
  private manualClose = false

  constructor(config: FloydWebSocketConfig) {
    this.config = config
  }

  async connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return
    }

    if (this.connectPromise) {
      return this.connectPromise
    }

    this.manualClose = false
    this.connectPromise = new Promise((resolve, reject) => {
      const ws = new WebSocket(this.config.wsUrl)
      let settled = false

      const cleanup = () => {
        ws.onopen = null
        ws.onmessage = null
        ws.onerror = null
        ws.onclose = null
      }

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth', token: this.config.token }))
      }

      ws.onmessage = (event: MessageEvent<string>) => {
        let payload: StreamEvent
        try {
          payload = JSON.parse(event.data) as StreamEvent
        } catch {
          return
        }

        if (payload.type === 'auth') {
          if (payload.error) {
            cleanup()
            settled = true
            this.connectPromise = null
            reject(new Error(payload.error))
            ws.close()
            return
          }

          cleanup()
          this.ws = ws
          this.bindRuntimeHandlers()
          this.retries = 0
          settled = true
          this.connectPromise = null
          resolve()
        }
      }

      ws.onerror = () => {
        if (!settled) {
          cleanup()
          settled = true
          this.connectPromise = null
          reject(new Error('WebSocket connection failed'))
        }
      }

      ws.onclose = (event) => {
        if (!settled) {
          cleanup()
          settled = true
          this.connectPromise = null
          reject(new Error(`WebSocket closed during connect: ${event.code} ${event.reason}`))
        }
      }
    })

    return this.connectPromise
  }

  disconnect(): void {
    this.manualClose = true
    this.connectPromise = null
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }

    for (const [, pending] of this.pending) {
      pending.reject(new Error('WebSocket disconnected'))
    }
    this.pending.clear()
    this.streamCallbacks.clear()
  }

  async request(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    await this.connect()
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket is not connected')
    }

    const id = randomId('rpc')
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws?.send(JSON.stringify({ id, method, params }))
    })
  }

  async streamChat(params: Record<string, unknown>, callbacks: StreamCallbacks, id = randomId('stream'), isActive = () => true): Promise<() => void> {
    await this.connect()
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket is not connected')
    }

    if (!isActive()) return () => {}

    return new Promise((resolve) => {
      this.streamCallbacks.set(id, callbacks)
      this.ws?.send(JSON.stringify({ id, method: 'chat.stream', params }))

      const cleanup = () => {
        this.streamCallbacks.delete(id)
      }

      this.subscribers.set(`stream-complete:${id}`, new Set([(payload) => {
        const event = payload as StreamEvent
        if (event.type === 'done' || event.type === 'error') {
          cleanup()
          resolve(cleanup)
          this.subscribers.delete(`stream-complete:${id}`)
        }
      }]))
    })
  }

  cancelStream(id: string): void {
    this.streamCallbacks.delete(id)
    this.subscribers.get(`stream-complete:${id}`)?.forEach(listener => listener({ type: 'done' }))
  }

  subscribe(event: string, callback: (payload: unknown) => void): () => void {
    const existing = this.subscribers.get(event) || new Set<(payload: unknown) => void>()
    existing.add(callback)
    this.subscribers.set(event, existing)
    return () => {
      const callbacks = this.subscribers.get(event)
      if (!callbacks) return
      callbacks.delete(callback)
      if (callbacks.size === 0) {
        this.subscribers.delete(event)
      }
    }
  }

  private bindRuntimeHandlers(): void {
    if (!this.ws) return

    this.ws.onmessage = (event: MessageEvent<string>) => {
      let payload: StreamEvent & { result?: unknown; event?: string; data?: unknown }
      try {
        payload = JSON.parse(event.data) as StreamEvent & { result?: unknown; event?: string; data?: unknown }
      } catch {
        return
      }

      if (payload.id && (payload.result !== undefined || payload.error)) {
        const pending = this.pending.get(payload.id)
        if (pending) {
          this.pending.delete(payload.id)
          if (payload.error) {
            pending.reject(new Error(payload.error))
          } else {
            pending.resolve(payload.result)
          }
        }
      }

      if (payload.id && payload.type) {
        const stream = this.streamCallbacks.get(payload.id)
        if (stream) {
          if (payload.type === 'text' && payload.content) {
            stream.onText(payload.content)
          } else if (payload.type === 'tool_call' && payload.tool && payload.args && payload.callId) {
            stream.onToolCall?.(payload.tool, payload.args, payload.callId)
          } else if (payload.type === 'tool_result' && payload.tool && payload.callId) {
            stream.onToolResult?.(payload.tool, payload.callId, payload.result, !!payload.success)
          } else if (payload.type === 'image' && payload.data && payload.format && payload.mimeType) {
            stream.onImage?.(payload.data, payload.format, payload.mimeType)
          } else if (payload.type === 'done') {
            stream.onDone({}, payload.sessionId || '')
          } else if (payload.type === 'error') {
            stream.onError(payload.error || 'Stream error')
          }

          const listeners = this.subscribers.get(`stream-complete:${payload.id}`)
          if (listeners) {
            for (const listener of listeners) {
              listener(payload)
            }
          }
        }
      }

      if (payload.type === 'event' && payload.event) {
        const listeners = this.subscribers.get(payload.event)
        if (listeners) {
          for (const listener of listeners) {
            listener(payload.data)
          }
        }
      }
    }

    this.ws.onclose = () => {
      this.ws = null
      this.connectPromise = null
      for (const [, pending] of this.pending) {
        pending.reject(new Error('WebSocket disconnected'))
      }
      this.pending.clear()

      if (!this.manualClose) {
        this.tryReconnect()
      }
    }
  }

  private async tryReconnect(): Promise<void> {
    if (this.reconnecting) return
    this.reconnecting = true

    while (!this.manualClose && this.retries < this.maxRetries) {
      const delay = this.backoffMs[this.retries] || this.backoffMs[this.backoffMs.length - 1]
      this.retries += 1
      await new Promise((resolve) => setTimeout(resolve, delay))
      try {
        await this.connect()
        this.reconnecting = false
        return
      } catch {
      }
    }

    this.reconnecting = false
  }
}

export class FloydAPIClient {
  private config: FloydServerConfig
  private abortController: AbortController | null = null
  private transport: Transport
  private wsClient: FloydWebSocketClient | null = null
  private activeStreamId: string | null = null

  constructor(config: FloydServerConfig) {
    this.config = config
    this.transport = detectTransport(config.baseUrl, config.transport)
    this.initializeTransport()
  }

  setConfig(config: Partial<FloydServerConfig>) {
    const oldBaseUrl = this.config.baseUrl
    const oldTransport = this.transport
    this.config = { ...this.config, ...config }
    this.transport = detectTransport(this.config.baseUrl, this.config.transport)

    if (this.config.baseUrl !== oldBaseUrl || this.transport !== oldTransport) {
      this.initializeTransport()
    }
  }

  getBaseUrl(): string {
    return this.config.baseUrl
  }

  async checkHealth(): Promise<HealthResponse> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('health')) as HealthResponse
    }
    return (await this.fetch('/health')) as HealthResponse
  }

  async getSettings(): Promise<Settings> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('settings.get')) as Settings
    }
    return (await this.fetch('/settings')) as Settings
  }

  async getProviders(): Promise<ProvidersResponse> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('providers.get')) as ProvidersResponse
    }
    return (await this.fetch('/providers')) as ProvidersResponse
  }

  async createSession(): Promise<Session> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('sessions.create')) as Session
    }
    return (await this.fetch('/sessions', { method: 'POST' })) as Session
  }

  async getSessions(): Promise<Session[]> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('sessions.list')) as Session[]
    }
    return (await this.fetch('/sessions')) as Session[]
  }

  async getSession(id: string): Promise<Session> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('sessions.get', { sessionId: id })) as Session
    }
    return (await this.fetch(`/sessions/${id}`)) as Session
  }

  async deleteSession(id: string): Promise<{ success: boolean }> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('sessions.delete', { sessionId: id })) as { success: boolean }
    }
    return (await this.fetch(`/sessions/${id}`, { method: 'DELETE' })) as { success: boolean }
  }

  async sendMessageStream(sessionId: string, message: string, callbacks: StreamCallbacks): Promise<() => void> {
    if (this.transport === 'ws') {
      const cleanup = await this.wsStream(
        {
          sessionId,
          message,
          enableTools: true,
          systemPrompt: this.config.systemPrompt,
        },
        callbacks,
      )
      return cleanup
    }

    if (this.abortController) {
      this.abortController.abort()
    }

    this.abortController = new AbortController()

    try {
      const response = await fetch(`${toHttpBaseUrl(this.config.baseUrl)}/api/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          message,
          enableTools: true,
          systemPrompt: this.config.systemPrompt,
        }),
        signal: this.abortController.signal,
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error((data as { error?: string }).error || `HTTP ${response.status}`)
      }

      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('No response body')
      }

      const decoder = new TextDecoder()
      let buffer = ''

      const read = async (): Promise<void> => {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue
            try {
              const data: SSEEvent = JSON.parse(line.slice(6))
              if (data.type === 'text') {
                callbacks.onText(data.content)
              } else if (data.type === 'tool_call') {
                callbacks.onToolCall?.(data.tool, data.args, data.id)
              } else if (data.type === 'tool_result') {
                callbacks.onToolResult?.(data.tool, data.id, data.result, data.success)
              } else if (data.type === 'image') {
                callbacks.onImage?.(data.data, data.format, data.mimeType)
              } else if (data.type === 'done') {
                callbacks.onDone({}, data.sessionId)
              } else if (data.type === 'error') {
                callbacks.onError(data.error)
              }
            } catch {
            }
          }
        }
      }

      await read()
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') {
      } else {
        const msg = error instanceof Error ? error.message : 'Stream error'
        callbacks.onError(msg)
      }
    }

    return () => {
      if (this.abortController) {
        this.abortController.abort()
        this.abortController = null
      }
    }
  }

  cancelRequest() {
    if (this.transport === 'ws' && this.wsClient && this.activeStreamId) {
      this.wsClient.cancelStream(this.activeStreamId)
      this.activeStreamId = null
      return
    }

    if (this.abortController) {
      this.abortController.abort()
      this.abortController = null
    }
  }

  disconnect() {
    this.cancelRequest()
    if (this.wsClient) {
      this.wsClient.disconnect()
    }
  }

  async getFloydConfig(): Promise<FloydConfig> {
    return (await this.fetch('/chat/floyd/config')) as FloydConfig
  }

  async startFloydChat(options: { model?: string; flags?: string[]; cwd?: string } = {}): Promise<{ success: boolean; sessionId: string; pid: number }> {
    return (await this.fetch('/chat/floyd/start', {
      method: 'POST',
      body: JSON.stringify(options),
    })) as { success: boolean; sessionId: string; pid: number }
  }

  async sendFloydMessage(message: string, sessionId?: string): Promise<FloydMessageResponse> {
    return (await this.fetch('/chat/floyd/message', {
      method: 'POST',
      body: JSON.stringify({ message, sessionId }),
    })) as FloydMessageResponse
  }

  async getFloydOutput(): Promise<{ output: string; isRunning: boolean; exitCode: number | null }> {
    return (await this.fetch('/chat/floyd/output')) as { output: string; isRunning: boolean; exitCode: number | null }
  }

  async stopFloydChat(): Promise<{ success: boolean; message: string }> {
    return (await this.fetch('/chat/floyd/session', { method: 'DELETE' })) as { success: boolean; message: string }
  }

  async executeCLICommand(command: string, cwd?: string, timeout?: number): Promise<{ sessionId: string; pid: number; status: string }> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('cli.execute', { command, cwd, timeout })) as {
        sessionId: string
        pid: number
        status: string
      }
    }

    return (await this.fetch('/cli/execute', {
      method: 'POST',
      body: JSON.stringify({ command, cwd, timeout }),
    })) as { sessionId: string; pid: number; status: string }
  }

  async getCLISessionStatus(sessionId: string): Promise<{ id: string; pid: number; command: string; cwd: string; isRunning: boolean; runtime: number }> {
    return (await this.fetch(`/cli/status/${sessionId}`)) as {
      id: string
      pid: number
      command: string
      cwd: string
      isRunning: boolean
      runtime: number
    }
  }

  async getCLIOutput(sessionId: string): Promise<{ output: string }> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('cli.output', { sessionId })) as { output: string }
    }
    return (await this.fetch(`/cli/output/${sessionId}`)) as { output: string }
  }

  async interactWithCLI(sessionId: string, input: string): Promise<{ success: boolean; output: string; isRunning: boolean }> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('cli.interact', { sessionId, input })) as {
        success: boolean
        output: string
        isRunning: boolean
      }
    }

    return (await this.fetch(`/cli/interact/${sessionId}`, {
      method: 'POST',
      body: JSON.stringify({ input }),
    })) as { success: boolean; output: string; isRunning: boolean }
  }

  async terminateCLISession(sessionId: string): Promise<{ success: boolean; message: string }> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('cli.terminate', { sessionId })) as { success: boolean; message: string }
    }
    return (await this.fetch(`/cli/session/${sessionId}`, { method: 'DELETE' })) as { success: boolean; message: string }
  }

  async listCLISessions(): Promise<{ sessions: Array<{ id: string; pid: number; command: string; cwd: string; isRunning: boolean; runtime: number }> }> {
    if (this.transport === 'ws') {
      return (await this.wsRequest('cli.sessions')) as {
        sessions: Array<{ id: string; pid: number; command: string; cwd: string; isRunning: boolean; runtime: number }>
      }
    }
    return (await this.fetch('/cli/sessions')) as {
      sessions: Array<{ id: string; pid: number; command: string; cwd: string; isRunning: boolean; runtime: number }>
    }
  }

  private initializeTransport() {
    if (this.transport !== 'ws') {
      if (this.wsClient) {
        this.wsClient.disconnect()
      }
      this.wsClient = null
      return
    }

    if (this.wsClient) {
      this.wsClient.disconnect()
    }

    const token = this.config.authToken
      || this.config.apiKey
      || import.meta.env.VITE_MOBILE_AUTH_TOKEN
      || ''
    this.wsClient = new FloydWebSocketClient({
      wsUrl: toWebSocketUrl(this.config.baseUrl),
      token,
    })
  }

  private async wsRequest(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    if (!this.wsClient) {
      this.initializeTransport()
    }
    if (!this.wsClient) {
      throw new Error('WebSocket transport not initialized')
    }
    return this.wsClient.request(method, params)
  }

  private async wsStream(params: Record<string, unknown>, callbacks: StreamCallbacks): Promise<() => void> {
    if (!this.wsClient) {
      this.initializeTransport()
    }
    if (!this.wsClient) {
      throw new Error('WebSocket transport not initialized')
    }

    const streamId = randomId('stream')
    this.activeStreamId = streamId

    const wrapped: StreamCallbacks = {
      ...callbacks,
      onDone: (usage, sessionId) => {
        this.activeStreamId = null
        callbacks.onDone(usage, sessionId)
      },
      onError: (error) => {
        this.activeStreamId = null
        callbacks.onError(error)
      },
    }

    return this.wsClient.streamChat(params, wrapped, streamId, () => this.activeStreamId === streamId)
  }

  private async fetch(path: string, options?: RequestInit): Promise<unknown> {
    const url = `${toHttpBaseUrl(this.config.baseUrl)}/api${path}`

    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      ...options,
    })

    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error((data as { error?: string }).error || `HTTP ${response.status}`)
    }

    return response.json()
  }
}

let globalApiClient: FloydAPIClient | null = null
let lastConfigJson = ''

export function getApiClient(config?: FloydServerConfig): FloydAPIClient {
  if (!globalApiClient) {
    globalApiClient = new FloydAPIClient(
      config || { baseUrl: import.meta.env.VITE_FLOYD_API_URL || 'http://localhost:3001' },
    )
    lastConfigJson = JSON.stringify(config || {})
  }

  if (config) {
    const configJson = JSON.stringify(config)
    if (configJson !== lastConfigJson) {
      lastConfigJson = configJson
      globalApiClient.setConfig(config)
    }
  }

  return globalApiClient
}
