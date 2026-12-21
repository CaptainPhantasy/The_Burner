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

  // Tokio Night + Charmed Bracelet Crush inspired colors
  const terminalColors = {
    userBubble: '#cba6f7',        // Purple - Charmed Bracelet Crush
    userText: '#1a1a24',          // Dark text on purple
    assistantBg: 'transparent',   // Transparent for assistant
    assistantText: '#c0caf5',     // Tokio Night text
    accent: '#bb9ac8',            // Light purple accent
    dim: '#565f89',               // Muted text
  }

  return (
    <div
      className={`chat-message ${isUser ? 'user-message' : 'assistant-message'}`}
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        marginBottom: '0.75rem',
        fontFamily: '"Fira Code", "SF Mono", Monaco, monospace',
        fontSize: '0.8rem',
      }}
    >
      <div
        className="message-bubble"
        style={{
          maxWidth: '85%',
          padding: '0.6rem 0.8rem',
          borderRadius: '6px',
          background: isUser ? terminalColors.userBubble : terminalColors.assistantBg,
          color: isUser ? terminalColors.userText : terminalColors.assistantText,
          border: isUser ? 'none' : `1px solid ${terminalColors.dim}22`,
          ...(isUser ? {} : {
            borderBottomLeftRadius: '2px',
          }),
          ...(isStreaming ? {
            borderBottomRightRadius: '2px',
          } : {}),
        }}
      >
        {!isUser && (
          <div style={{
            fontSize: '0.6rem',
            color: terminalColors.accent,
            marginBottom: '0.25rem',
            fontWeight: '600',
          }}>
            ▶ FLOYD
          </div>
        )}
        <div className="message-content" style={{ 
          whiteSpace: 'pre-wrap', 
          wordBreak: 'break-word',
          lineHeight: '1.5',
        }}>
          {message.content}
        </div>
        {message.timestamp && (
          <div className="message-timestamp" style={{
            fontSize: '0.55rem',
            color: terminalColors.dim,
            marginTop: '0.25rem',
            textAlign: 'right',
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
