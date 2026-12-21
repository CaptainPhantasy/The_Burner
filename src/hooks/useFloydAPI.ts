import { useState, useCallback, useRef } from 'react'
import { getApiClient, type FloydServerConfig } from '../api/client'
import type {
  HealthResponse,
  Session,
  ProvidersResponse,
  ToolCall,
} from '../types/api'

export interface UseFloydAPIResult {
  connected: boolean
  connecting: boolean
  health: HealthResponse | null
  error: string | null
  sessions: Session[]
  currentSession: Session | null
  providers: ProvidersResponse | null
  streaming: boolean
  streamingContent: string
  activeToolCalls: ToolCall[]
  systemPrompt: string
  useFloyd4: boolean
  toggleFloyd4Mode: (enabled: boolean) => void
  floydConfig: { available: boolean; binaryPath: string; models: Array<{ id: string; name: string; flag: string }>; flags: Array<{ id: string; name: string; flag: string; description: string }>; defaultModel: string; defaultFlags: string[]; promptLoaded: boolean; activeSession: { sessionId: string; pid: number; uptime: number } | null } | null
  getFloydConfig: () => Promise<any>
  startFloyd4Chat: (options?: { model?: string; flags?: string[] }) => Promise<any>
  sendFloydMessage: (message: string, options?: { model?: string; flags?: string[] }) => Promise<any>
  stopFloyd4Chat: () => Promise<any>
  connect: (config?: FloydServerConfig) => Promise<void>
  disconnect: () => void
  createSession: () => Promise<Session | null>
  selectSession: (id: string) => Promise<void>
  deleteSession: (id: string) => Promise<void>
  sendMessage: (message: string, session?: Session) => Promise<void>
  cancelRequest: () => void
  refreshSessions: () => Promise<void>
  setSystemPrompt: (prompt: string) => void
}

export function useFloydAPI(config?: FloydServerConfig): UseFloydAPIResult {
  const client = useRef(getApiClient(config))

  const [connected, setConnected] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [systemPrompt, setSystemPrompt] = useState(config?.systemPrompt || '')

  const [sessions, setSessions] = useState<Session[]>([])
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [providers, setProviders] = useState<ProvidersResponse | null>(null)

  const [streaming, setStreaming] = useState(false)
  const [streamingContent, setStreamingContent] = useState('')
  const streamingContentRef = useRef('')
  const [activeToolCalls, setActiveToolCalls] = useState<ToolCall[]>([])

  const [useFloyd4, setUseFloyd4] = useState(() => {
    const saved = localStorage.getItem('floyd_use_floyd4')
    if (saved === null) return true
    return saved === 'true'
  })
  const [floydConfig, setFloydConfig] = useState<{
    available: boolean
    binaryPath: string
    models: Array<{ id: string; name: string; flag: string }>
    flags: Array<{ id: string; name: string; flag: string; description: string }>
    defaultModel: string
    defaultFlags: string[]
    promptLoaded: boolean
    activeSession: { sessionId: string; pid: number; uptime: number } | null
  } | null>(null)

  const toggleFloyd4Mode = useCallback((enabled: boolean) => {
    setUseFloyd4(enabled)
    localStorage.setItem('floyd_use_floyd4', String(enabled))
  }, [])

  const getFloydConfig = useCallback(async () => {
    try {
      const configData = await client.current.getFloydConfig()
      setFloydConfig(configData)
      return configData
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to get Floyd4 config'
      setError(message)
      throw err
    }
  }, [])

  const startFloyd4Chat = useCallback(async (options: { model?: string; flags?: string[] } = {}) => {
    try {
      const result = await client.current.startFloydChat(options)
      return result
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to start Floyd4'
      setError(message)
      throw err
    }
  }, [])

  const sendFloydMessage = useCallback(async (message: string, options?: { model?: string; flags?: string[]; sessionId?: string }) => {
    setStreaming(true)
    streamingContentRef.current = ''
    setStreamingContent('')
    setError(null)

    try {
      const result = await client.current.sendFloydMessage(message, options?.model)

      const id = options?.sessionId ?? currentSession?.id
      const append = (s: Session): Session => s.id !== id ? s : {
        ...s, updated: Date.now(), messages: [...(s.messages ?? []),
          { role: 'user', content: message }, { role: 'assistant', content: result.output }],
      }
      setSessions(previous => previous.map(append))
      setCurrentSession(previous => previous && append(previous))
      streamingContentRef.current = result.output
      setStreamingContent(result.output)
      setStreaming(false)

      return result
    } catch (err: unknown) {
      const messageText = err instanceof Error ? err.message : 'Failed to send Floyd4 message'
      setError(messageText)
      setStreaming(false)
      throw err
    }
  }, [currentSession])

  const stopFloyd4Chat = useCallback(async () => {
    try {
      const result = await client.current.stopFloydChat()
      return result
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to stop Floyd4'
      setError(message)
      throw err
    }
  }, [])

  const refreshSessions = useCallback(async () => {
    try {
      const sessionList = await client.current.getSessions()
      setSessions(sessionList)

      if (currentSession) {
        const updated = sessionList.find((s: Session) => s.id === currentSession.id)
        if (updated) {
          setCurrentSession(updated)
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to refresh sessions'
      console.error('Failed to refresh sessions:', message)
    }
  }, [currentSession])

  const connect = useCallback(async (newConfig?: FloydServerConfig) => {
    setConnecting(true)
    setError(null)

    try {
      if (newConfig) {
        client.current = getApiClient(newConfig)
      }

      const healthData = await client.current.checkHealth()
      setHealth(healthData)
      setConnected(true)
      setConnecting(false)

      const sessionList = await client.current.getSessions()
      setSessions(sessionList)

      if (currentSession) {
        const updated = sessionList.find((s: Session) => s.id === currentSession.id)
        if (updated) {
          setCurrentSession(updated)
        }
      }

      const providersData = await client.current.getProviders()
      setProviders(providersData)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to connect to server'
      setError(message)
      setConnected(false)
      setConnecting(false)
    }
  }, [currentSession])

  const disconnect = useCallback(() => {
    client.current.disconnect()
    setConnected(false)
    setHealth(null)
    setCurrentSession(null)
    setSessions([])
  }, [])

  const createSession = useCallback(async () => {
    try {
      const sessionData = await client.current.createSession()
      setSessions((prev: Session[]) => [sessionData, ...prev])
      setCurrentSession(sessionData)
      return sessionData
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create session'
      setError(message)
      throw err
    }
  }, [])

  const selectSession = useCallback(async (id: string) => {
    try {
      const sessionData = await client.current.getSession(id)
      setCurrentSession(sessionData)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load session'
      setError(message)
      throw err
    }
  }, [])

  const deleteSession = useCallback(async (id: string) => {
    try {
      await client.current.deleteSession(id)
      setSessions((prev) => prev.filter((s: Session) => s.id !== id))

      if (currentSession?.id === id) {
        if (sessions.length > 1) {
          const next = sessions.find((s: Session) => s.id !== id)
          if (next) {
            setCurrentSession(next)
          }
        } else {
          setCurrentSession(null)
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete session'
      setError(message)
      throw err
    }
  }, [currentSession, sessions])

  const sendMessage = useCallback(async (message: string, session = currentSession) => {
    if (!session || streaming) return

    if (useFloyd4) {
      await sendFloydMessage(message, { sessionId: session.id })
      return
    }

    setStreaming(true)
    streamingContentRef.current = ''
    setStreamingContent('')
    setActiveToolCalls([])
    setError(null)

    try {
      await client.current.sendMessageStream(session.id, message, {
        onText: (text: string) => {
          streamingContentRef.current += text
          setStreamingContent(streamingContentRef.current)
        },
        onToolCall: (tool: string, args: Record<string, unknown>, id: string) => {
          setActiveToolCalls((prev: ToolCall[]) => [
            ...prev,
            { id, tool, args, isExecuting: true },
          ])
        },
        onToolResult: (_tool: string, id: string, result: unknown, success: boolean) => {
          setActiveToolCalls((prev) =>
            prev.map((tc: ToolCall) =>
              tc.id === id
                ? { ...tc, result, success, isExecuting: false }
                : tc,
            ),
          )
        },
        onDone: async () => {
          setStreaming(false)
          setActiveToolCalls([])
        },
        onError: (errMsg: string) => {
          setError(errMsg)
          setStreaming(false)
          setActiveToolCalls([])
        },
      })
    } catch (err: unknown) {
      const messageText = err instanceof Error ? err.message : 'Failed to send message'
      setError(messageText)
      setStreaming(false)
      setActiveToolCalls([])
    }
  }, [currentSession, streaming, useFloyd4, sendFloydMessage])

  const cancelRequest = useCallback(() => {
    client.current.cancelRequest()
    setStreaming(false)
    setActiveToolCalls([])
  }, [])

  const updateSystemPrompt = useCallback((prompt: string) => {
    setSystemPrompt(prompt)
    client.current.setConfig({ systemPrompt: prompt })
  }, [])

  return {
    connected,
    connecting,
    health,
    error,
    sessions,
    currentSession,
    providers,
    streaming,
    streamingContent,
    activeToolCalls,
    systemPrompt,
    connect,
    disconnect,
    createSession,
    selectSession,
    deleteSession,
    sendMessage,
    cancelRequest,
    refreshSessions,
    setSystemPrompt: updateSystemPrompt,
    useFloyd4,
    toggleFloyd4Mode,
    floydConfig,
    getFloydConfig,
    startFloyd4Chat,
    sendFloydMessage,
    stopFloyd4Chat,
  }
}
