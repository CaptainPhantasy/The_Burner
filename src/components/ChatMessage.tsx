/**
 * Chat Message Component
 * Displays user and assistant messages
 */

import type { Message } from '../types/api'

interface ChatMessageProps {
  message: Message
  isStreaming?: boolean
}

export function ChatMessage({ message, isStreaming }: ChatMessageProps) {
  const isUser = message.role === 'user'

  return (
    <div
      className={`chat-message ${isUser ? 'user-message' : 'assistant-message'}`}
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        marginBottom: '1rem',
      }}
    >
      <div
        className="message-bubble"
        style={{
          maxWidth: '80%',
          padding: '0.75rem 1rem',
          borderRadius: '12px',
          background: isUser ? '#667eea' : 'rgba(255, 255, 255, 0.95)',
          color: isUser ? 'white' : '#1f2937',
          ...(isUser ? {} : {
            borderBottomLeftRadius: '4px',
          }),
          ...(isStreaming ? {
            borderBottomRightRadius: '4px',
          } : {}),
        }}
      >
        <div className="message-content" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {message.content}
        </div>
        {message.timestamp && (
          <div className="message-timestamp" style={{
            fontSize: '0.65rem',
            opacity: 0.6,
            marginTop: '0.25rem',
          }}>
            {new Date(message.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            })}
          </div>
        )}
      </div>
    </div>
  )
}
