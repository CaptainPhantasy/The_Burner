/**
 * React hook for Floyd API
 */

import { useState, useCallback, useRef } from 'react'
import { getApiClient, type FloydServerConfig } from '../api/client'
import type {
  HealthResponse,
  Session,
  ProvidersResponse,
  ToolCall,
} from '../types/api'

export interface UseFloydAPIResult {
  // Connection state
  connected: boolean
  connecting: boolean
  health: HealthResponse | null
  error: string | null

  // Data
  sessions: Session[]
  currentSession: Session | null
  providers: ProvidersResponse | null

  // Chat state
  streaming: boolean
  streamingContent: string
  activeToolCalls: ToolCall[]

  // Settings
  systemPrompt: string

  // Methods
  connect: (config?: FloydServerConfig) => Promise<void>
  disconnect: () => void
  createSession: () => Promise<Session | null>
  selectSession: (id: string) => Promise<void>
  deleteSession: (id: string) => Promise<void>
  sendMessage: (message: string) => Promise<void>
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

  /**
   * Refresh the sessions list
   */
  const refreshSessions = useCallback(async () => {
    try {
      const sessionList = await client.current.getSessions()
      setSessions(sessionList)

      // Update current session if it exists in the list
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

  /**
   * Connect to the Floyd server
   */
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

      // Load sessions
      await refreshSessions()

      // Load providers
      const providersData = await client.current.getProviders()
      setProviders(providersData)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to connect to server'
      setError(message)
      setConnected(false)
      setConnecting(false)
    }
  }, [refreshSessions])

  /**
   * Disconnect from the server
   */
  const disconnect = useCallback(() => {
    client.current.cancelRequest()
    setConnected(false)
    setHealth(null)
    setCurrentSession(null)
    setSessions([])
  }, [])

  /**
   * Create a new session
   */
  const createSession = useCallback(async () => {
    try {
      const session = await client.current.createSession()
      setSessions((prev: Session[]) => [session, ...prev])
      setCurrentSession(session)
      return session
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create session'
      setError(message)
      throw err
    }
  }, [])

  /**
   * Select a session
   */
  const selectSession = useCallback(async (id: string) => {
    try {
      const session = await client.current.getSession(id)
      setCurrentSession(session)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load session'
      setError(message)
      throw err
    }
  }, [])

  /**
   * Delete a session
   */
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

  /**
   * Send a message and stream the response
   */
  const sendMessage = useCallback(async (message: string) => {
    if (!currentSession || streaming) return

    setStreaming(true)
    streamingContentRef.current = ''
    setStreamingContent('')
    setActiveToolCalls([])
    setError(null)

    try {
      await client.current.sendMessageStream(currentSession.id, message, {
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
                : tc
            )
          )
        },
        onDone: async () => {
          setStreaming(false)
          setActiveToolCalls([])
          // Don't refresh sessions on every message - too slow
          // User can manually pull to refresh if needed
        },
        onError: (errMsg: string) => {
          setError(errMsg)
          setStreaming(false)
          setActiveToolCalls([])
        },
      })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send message'
      setError(message)
      setStreaming(false)
      setActiveToolCalls([])
    }
  }, [currentSession, streaming, refreshSessions])

  /**
   * Cancel the current request
   */
  const cancelRequest = useCallback(() => {
    client.current.cancelRequest()
    setStreaming(false)
    setActiveToolCalls([])
  }, [])

  /**
   * Update the system prompt
   */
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
  }
}
