/**
 * Chat Screen Component
 * Main chat interface with message list and input
 */

import { useState, useRef, useEffect } from 'react'
import { ChatMessage } from './ChatMessage'
import { ToolCallCard } from './ToolCallCard'
import { useVoiceInput } from '../hooks/useVoiceInput'
import type { Message, ToolCall } from '../types/api'

interface ChatScreenProps {
  messages: Message[]
  streamingContent: string
  streaming: boolean
  activeToolCalls: ToolCall[]
  onSendMessage: (message: string) => void
  onCancel: () => void
  isConnected: boolean
  isOnline: boolean
}

export function ChatScreen({
  messages,
  streamingContent,
  streaming,
  activeToolCalls,
  onSendMessage,
  onCancel,
  isConnected,
  isOnline,
}: ChatScreenProps) {
  const [input, setInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const { isListening, isSupported, startListening, stopListening } = useVoiceInput()

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingContent, activeToolCalls])

  const handleSend = () => {
    if (input.trim() && isConnected && !streaming) {
      onSendMessage(input.trim())
      setInput('')
    }
  }

  const handleVoiceStart = () => {
    if (isListening) {
      stopListening()
    } else {
      startListening(
        (text) => setInput(input + text),
        (error) => console.error('Voice error:', error)
      )
    }
  }

  const showWelcome = messages.length === 0 && !streaming

  return (
    <div className="chat-screen" style={{
      display: 'flex',
      flexDirection: 'column',
      height: 'calc(100vh - 4rem)',
    }}>
      {/* Messages Area */}
      <div
        className="messages-area"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '1rem',
          paddingBottom: '6rem',
        }}
      >
        {showWelcome && (
          <div className="welcome-message" style={{
            textAlign: 'center',
            padding: '2rem 1rem',
            color: 'white',
          }}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>
              👋 Welcome to Floyd Mobile
            </h2>
            <p style={{ fontSize: '0.875rem', opacity: 0.8, marginBottom: '2rem' }}>
              Your AI coding assistant on the go
            </p>

            {!isOnline && (
              <div style={{
                padding: '1rem',
                background: 'rgba(239, 68, 68, 0.2)',
                borderRadius: '8px',
                marginBottom: '1rem',
              }}>
                ⚠️ You are offline
              </div>
            )}

            <div style={{
              background: 'rgba(255, 255, 255, 0.1)',
              borderRadius: '12px',
              padding: '1.5rem',
              textAlign: 'left',
            }}>
              <h3 style={{ fontSize: '1rem', marginBottom: '1rem', opacity: 0.9 }}>
                What Floyd can do:
              </h3>
              <ul style={{
                listStyle: 'none',
                padding: 0,
                fontSize: '0.875rem',
                opacity: 0.8,
                lineHeight: 1.6,
              }}>
                <li>✓ Read & write files</li>
                <li>✓ Execute terminal commands</li>
                <li>✓ Search and edit code</li>
                <li>✓ Git operations</li>
                <li>✓ Browser automation</li>
              </ul>
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <ChatMessage
            key={`${message.role}-${index}`}
            message={message}
          />
        ))}

        {streaming && streamingContent && (
          <ChatMessage
            message={{ role: 'assistant', content: streamingContent }}
            isStreaming={true}
          />
        )}

        {activeToolCalls.map((toolCall) => (
          <ToolCallCard key={toolCall.id} toolCall={toolCall} />
        ))}

        {streaming && !streamingContent && activeToolCalls.length === 0 && (
          <div style={{ padding: '1rem', color: 'white', textAlign: 'center' }}>
            <span style={{ display: 'inline-block' }}>
              ●●●
            </span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div
        style={{
          position: 'fixed',
          bottom: '4rem',
          left: 0,
          right: 0,
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          borderTop: '1px solid #e5e7eb',
          padding: '0.75rem',
          paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div style={{
          display: 'flex',
          gap: '0.5rem',
          alignItems: 'flex-end',
          maxWidth: '800px',
          margin: '0 auto',
        }}>
          <div style={{ flex: 1, display: 'flex', gap: '0.5rem' }}>
            {isSupported && (
              <button
                onClick={handleVoiceStart}
                disabled={!isConnected || streaming}
                style={{
                  padding: '0.75rem',
                  background: isListening ? '#ef4444' : 'rgba(102, 126, 234, 0.1)',
                  color: isListening ? 'white' : '#667eea',
                  border: '1px solid #667eea',
                  borderRadius: '8px',
                  cursor: isConnected && !streaming ? 'pointer' : 'not-allowed',
                  opacity: (!isConnected || streaming) ? 0.5 : 1,
                  minWidth: '3rem',
                }}
                aria-label={isListening ? 'Stop recording' : 'Start voice input'}
                aria-pressed={isListening}
              >
                {isListening ? '🛑' : '🎤'}
              </button>
            )}

            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSend()
                }
              }}
              placeholder="Message Floyd..."
              disabled={!isConnected || streaming}
              rows={1}
              style={{
                flex: 1,
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '8px',
                fontSize: '0.875rem',
                color: '#1f2937',
                resize: 'none',
                fontFamily: 'inherit',
                maxHeight: '120px',
              }}
            />
          </div>

          {streaming ? (
            <button
              onClick={onCancel}
              style={{
                padding: '0.75rem 1rem',
                background: '#ef4444',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontSize: '0.875rem',
                fontWeight: '500',
                cursor: 'pointer',
              }}
            >
              Stop
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim() || !isConnected}
              style={{
                padding: '0.75rem 1.5rem',
                background: input.trim() && isConnected ? '#667eea' : '#9ca3af',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontSize: '0.875rem',
                fontWeight: '500',
                cursor: input.trim() && isConnected ? 'pointer' : 'not-allowed',
              }}
            >
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
