/**
 * Chat Screen Component
 * Main chat interface with message list and input
 */

import { useRef, useEffect } from 'react'
import { ChatMessage } from './ChatMessage'
import { ToolCallCard } from './ToolCallCard'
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
  input: string
  onInputChange: (value: string) => void
  onSend: () => void
  onVoiceStart: () => void
  isListening: boolean
  isVoiceSupported: boolean
}

export function ChatScreen({
  messages,
  streamingContent,
  streaming,
  activeToolCalls,
  onSendMessage: _onSendMessage,
  onCancel: _onCancel,
  isConnected: _isConnected,
  isOnline,
  input: _input,
  onInputChange: _onInputChange,
  onSend: _onSend,
  onVoiceStart: _onVoiceStart,
  isListening: _isListening,
  isVoiceSupported: _isVoiceSupported,
}: ChatScreenProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingContent, activeToolCalls])

  const showWelcome = messages.length === 0 && !streaming

  return (
    <div className="chat-screen" style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      overflow: 'hidden',
    }}>
      <div
        className="messages-area"
        style={{
          flex: 1,
          overflowY: showWelcome ? 'hidden' : 'auto',
          padding: '1rem',
          paddingTop: showWelcome ? '0' : '45vh',
          paddingBottom: showWelcome ? '0' : '10rem',
          height: '100vh',
          position: showWelcome ? 'fixed' : 'relative',
          top: showWelcome ? '0' : 'auto',
          left: showWelcome ? '0' : 'auto',
          right: showWelcome ? '0' : 'auto',
        }}
      >
        {showWelcome && (
          <div className="welcome-message" style={{
            textAlign: 'center',
            padding: '2rem 1rem',
            paddingTop: '8rem',
            color: 'white',
            position: 'relative',
          }}>
            <h2 style={{
              fontSize: '1.5rem',
              marginBottom: '1rem',
              color: 'white',
            }}>
              Welcome to Floyd Mobile App
            </h2>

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
              background: 'linear-gradient(to bottom, rgba(40, 10, 10, 0.7), rgba(10, 5, 5, 0.8))',
              borderRadius: '12px',
              padding: '1.5rem',
              textAlign: 'left',
              border: 'none',
            }}>
              <h3 style={{
                fontSize: '1rem',
                marginBottom: '1rem',
                color: 'white',
              }}>
                What Floyd can do:
              </h3>
              <ul style={{
                listStyle: 'none',
                padding: 0,
                fontSize: '0.875rem',
                color: 'rgba(255, 255, 255, 0.9)',
                lineHeight: 1.8,
              }}>
                <li style={{ color: '#ff4d00' }}>✓ <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Read & write files</span></li>
                <li style={{ color: '#ff4d00' }}>✓ <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Execute terminal commands</span></li>
                <li style={{ color: '#ff4d00' }}>✓ <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Search and edit code</span></li>
                <li style={{ color: '#ff4d00' }}>✓ <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Git operations</span></li>
                <li style={{ color: '#ff4d00' }}>✓ <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Browser automation</span></li>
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
    </div>
  )
}