/**
 * Floyd API Client
 * Communicates with Floyd Desktop Web V2 server
 */

import type {
  HealthResponse,
  Settings,
  Session,
  ProvidersResponse,
  SSEEvent,
} from '../types/api'

export interface FloydServerConfig {
  baseUrl: string
  apiKey?: string
  systemPrompt?: string
}

export class FloydAPIClient {
  private config: FloydServerConfig
  private abortController: AbortController | null = null

  constructor(config: FloydServerConfig) {
    this.config = config
  }

  /**
   * Update the server configuration
   */
  setConfig(config: Partial<FloydServerConfig>) {
    this.config = { ...this.config, ...config }
  }

  /**
   * Get the current base URL
   */
  getBaseUrl(): string {
    return this.config.baseUrl
  }

  /**
   * Check server health and connection status
   */
  async checkHealth(): Promise<HealthResponse> {
    const response = await this.fetch('/health')
    return response as HealthResponse
  }

  /**
   * Get current server settings
   */
  async getSettings(): Promise<Settings> {
    const response = await this.fetch('/settings')
    return response as Settings
  }

  /**
   * Get available providers and models
   */
  async getProviders(): Promise<ProvidersResponse> {
    const response = await this.fetch('/providers')
    return response as ProvidersResponse
  }

  /**
   * Create a new chat session
   */
  async createSession(): Promise<Session> {
    const response = await this.fetch('/sessions', {
      method: 'POST',
    })
    return response as Session
  }

  /**
   * List all sessions
   */
  async getSessions(): Promise<Session[]> {
    const response = await this.fetch('/sessions')
    return response as Session[]
  }

  /**
   * Get a specific session
   */
  async getSession(id: string): Promise<Session> {
    const response = await this.fetch(`/sessions/${id}`)
    return response as Session
  }

  /**
   * Delete a session
   */
  async deleteSession(id: string): Promise<{ success: boolean }> {
    const response = await this.fetch(`/sessions/${id}`, {
      method: 'DELETE',
    })
    return response as { success: boolean }
  }

  /**
   * Send a message and stream the response
   */
  async sendMessageStream(
    sessionId: string,
    message: string,
    callbacks: {
      onText: (text: string) => void
      onToolCall?: (tool: string, args: Record<string, unknown>, id: string) => void
      onToolResult?: (tool: string, id: string, result: unknown, success: boolean) => void
      onImage?: (data: string, format: string, mimeType: string) => void
      onDone: (usage: unknown, sessionId: string) => void
      onError: (error: string) => void
    }
  ): Promise<() => void> {
    // Cancel any existing request
    if (this.abortController) {
      this.abortController.abort()
    }

    this.abortController = new AbortController()

    try {
      const response = await fetch(`${this.config.baseUrl}/api/chat/stream`, {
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
        throw new Error(data.error || `HTTP ${response.status}`)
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
          buffer = lines.pop() || '' // Keep incomplete line in buffer

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data: SSEEvent = JSON.parse(line.slice(6))

                switch (data.type) {
                  case 'text':
                    callbacks.onText(data.content)
                    break
                  case 'tool_call':
                    callbacks.onToolCall?.(data.tool, data.args, data.id)
                    break
                  case 'tool_result':
                    callbacks.onToolResult?.(data.tool, data.id, data.result, data.success)
                    break
                  case 'image':
                    callbacks.onImage?.(data.data, data.format, data.mimeType)
                    break
                  case 'done':
                    callbacks.onDone({}, data.sessionId)
                    break
                  case 'error':
                    callbacks.onError(data.error)
                    break
                }
              } catch (e) {
                // Ignore parse errors for malformed JSON
                console.error('Failed to parse SSE data:', line, e)
              }
            }
          }
        }
      }

      await read()
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') {
        // Request was cancelled, ignore
      } else {
        const message = error instanceof Error ? error.message : 'Stream error'
        callbacks.onError(message)
      }
    }

    // Return cleanup function
    return () => {
      if (this.abortController) {
        this.abortController.abort()
        this.abortController = null
      }
    }
  }

  /**
   * Cancel any ongoing request
   */
  cancelRequest() {
    if (this.abortController) {
      this.abortController.abort()
      this.abortController = null
    }
  }

  /**
   * Internal fetch wrapper
   */
  private async fetch(path: string, options?: RequestInit): Promise<unknown> {
    const url = `${this.config.baseUrl}/api${path}`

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

/**
 * Global API client instance
 */
let globalApiClient: FloydAPIClient | null = null

export function getApiClient(config?: FloydServerConfig): FloydAPIClient {
  if (!globalApiClient) {
    globalApiClient = new FloydAPIClient(
      config || { baseUrl: import.meta.env.VITE_FLOYD_API_URL || 'http://localhost:3001' }
    )
  }

  if (config) {
    globalApiClient.setConfig(config)
  }

  return globalApiClient
}
