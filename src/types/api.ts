/**
 * Floyd API Types
 * Based on Floyd Desktop Web V2 server API
 */

export interface Message {
  role: 'user' | 'assistant'
  content: string
  timestamp?: number
}

export interface Session {
  id: string
  title: string
  created: number
  updated: number
  messages: Message[]
  customTitle?: string
  messageCount?: number
  pinned?: boolean
  archived?: boolean
  folder?: string
}

export interface Settings {
  provider: 'anthropic' | 'openai' | 'glm' | 'anthropic-compatible'
  apiKey: string
  model: string
  systemPrompt?: string
  maxTokens?: number
  baseURL?: string
}

export interface HealthResponse {
  status: string
  hasApiKey: boolean
  provider: string
  model: string
}

export interface Provider {
  id: string
  name: string
}

export interface ProviderModel {
  id: string
  name: string
}

export interface ProvidersResponse {
  providers: Provider[]
  models: Record<string, ProviderModel[]>
}

export interface ToolCall {
  id: string
  tool: string
  args: Record<string, unknown>
  result?: unknown
  success?: boolean
  isExecuting: boolean
}

export interface Skill {
  id: string
  name: string
  description: string
  systemPromptAddition: string
  isActive?: boolean
}

export interface Project {
  id: string
  name: string
  description?: string
  files: ProjectFile[]
}

export interface ProjectFile {
  path: string
  type: 'file' | 'snippet'
  name?: string
  content?: string
}

// SSE Event Types
export interface SSETextEvent {
  type: 'text'
  content: string
}

export interface SSEToolCallEvent {
  type: 'tool_call'
  tool: string
  args: Record<string, unknown>
  id: string
}

export interface SSEToolResultEvent {
  type: 'tool_result'
  tool: string
  id: string
  result: unknown
  success: boolean
}

export interface SSEDoneEvent {
  type: 'done'
  sessionId: string
  turns?: number
}

export interface SSEErrorEvent {
  type: 'error'
  error: string
}

export interface SSEImageEvent {
  type: 'image'
  tool: string
  id: string
  data: string  // base64-encoded image data
  format: string
  mimeType: string
}

export type SSEEvent =
  | SSETextEvent
  | SSEToolCallEvent
  | SSEToolResultEvent
  | SSEImageEvent
  | SSEDoneEvent
  | SSEErrorEvent

// Floyd4 CLI Types
export interface FloydModel {
  id: string
  name: string
  flag: string
}

export interface FloydFlag {
  id: string
  name: string
  flag: string
  description: string
}

export interface FloydActiveSession {
  sessionId: string
  pid: number
  uptime: number
}

export interface FloydConfig {
  available: boolean
  binaryPath: string
  models: FloydModel[]
  flags: FloydFlag[]
  defaultModel: string
  defaultFlags: string[]
  promptLoaded: boolean
  activeSession: FloydActiveSession | null
}

export interface FloydMessageResponse {
  success: boolean
  output: string
  isRunning: boolean
  exitCode: number | null
}
