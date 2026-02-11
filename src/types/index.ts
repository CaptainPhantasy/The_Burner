/**
 * Floyd API Response Types
 */

export interface FloydResponse {
  id: string
  success: boolean
  data?: unknown
  error?: {
    code: string
    message: string
  }
}

export interface FloydRequest {
  id: string
  method: string
  params: Record<string, unknown>
}
