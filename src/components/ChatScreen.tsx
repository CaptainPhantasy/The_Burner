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

  // Terminal colors - Charmed Bracelet Crush theme
  const terminalColors = {
    background: '#0d0d12',        // Deep dark terminal bg
    frameBg: '#1a1a24',           // Slightly lighter for frame
    titleBar: '#12121a',          // Title bar bg
    border: '#6b4c9a',            // Purple border - Charmed Bracelet Crush
    accent: '#bb9ac8',            // Light purple accent
    text: '#c0caf5',              // Tokio Night text
    userBubble: '#cba6f7',        // Purple user messages
    assistantText: '#a9b1d6',     // Tokio Night muted
    green: '#9ece6a',             // Green for success
    cyan: '#7dcfff',              // Cyan for highlights
    red: '#f7768e',               // Red for errors
    yellow: '#e0af68',            // Yellow for warnings
  }

  return (
    <div className="chat-screen" style={{
      display: 'flex',
      flexDirection: 'column',
      minHeight: '80dvh',
      flex: 1,
      padding: '0.5rem',
    }}>
      {/* Terminal Frame */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        background: terminalColors.background,
        borderRadius: '12px',
        border: `1px solid ${terminalColors.border}`,
        overflow: 'hidden',
        boxShadow: '0 4px 20px rgba(107, 76, 154, 0.3)',
        minHeight: 0,
      }}>
        {/* Terminal Title Bar */}
        <div style={{
          background: terminalColors.titleBar,
          padding: '0.5rem 1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          borderBottom: `1px solid ${terminalColors.border}`,
          flexShrink: 0,
        }}>
          {/* Window Controls */}
          <div style={{ display: 'flex', gap: '6px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f7768e' }} />
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#e0af68' }} />
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#9ece6a' }} />
          </div>
          <div style={{
            flex: 1,
            textAlign: 'center',
            fontSize: '0.7rem',
            color: terminalColors.accent,
            fontFamily: 'monospace',
            letterSpacing: '1px',
          }}>
            ▲ FLOYD TERMINAL
          </div>
        </div>

        {/* Messages Area */}
        <div
          className="messages-area"
          style={{
            flex: 1,
            overflowY: showWelcome ? 'hidden' : 'auto',
            padding: '0.75rem',
            paddingBottom: showWelcome ? '0' : '1rem',
            background: terminalColors.background,
            minHeight: 0,
          }}
        >
        {showWelcome && (
          <div className="welcome-message" style={{
            textAlign: 'center',
            padding: '2rem 1rem',
            color: 'white',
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
    </div>
  )
}