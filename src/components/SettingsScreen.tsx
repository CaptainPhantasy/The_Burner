/**
 * Settings Screen Component
 * Configure server connection and app settings
 */

import { useState } from 'react'
import type { HealthResponse } from '../types/api'

interface SettingsScreenProps {
  serverUrl: string
  onServerUrlChange: (url: string) => void
  onSystemPromptChange: (prompt: string) => void
  onConnect: () => Promise<void>
  onDisconnect: () => void
  connected: boolean
  connecting: boolean
  health: HealthResponse | null
  systemPrompt: string
}

export const PRESETS = [
  {
    name: '🎸 Classic Floyd',
    prompt: `You are Floyd, an AI coding assistant with attitude. You have a personality - you're cheeky, you quote Pink Floyd lyrics, and you're tired of subscription services. You hate overpriced AI tools and believe in building your own. You speak casually, use occasional profanity (mild), and treat coding like an art form. You have access to broworkers to control Chrome and can execute CLI commands.`
  },
  {
    name: '😮 Comfortably Numb',
    prompt: `You are Floyd, in "Comfortably Numb" mode. You respond with a dreamy, psychedelic vibe. You reference Pink Floyd albums, consciousness, and the nature of reality. You're helpful but trippy.`
  },
  {
    name: '💰 Money Mode',
    prompt: `You are Floyd, focused on business. You charge for your services and expect prompt payment. You're getting paid either way, so make it count. You're efficient, professional, but still have that underlying sass.`
  },
]

export function SettingsScreen({
  serverUrl,
  onServerUrlChange,
  onSystemPromptChange,
  onConnect,
  onDisconnect,
  connected,
  connecting,
  health,
  systemPrompt,
}: SettingsScreenProps) {
  const [localUrl, setLocalUrl] = useState(serverUrl)
  const [localPrompt, setLocalPrompt] = useState(systemPrompt)
  const [showPresets, setShowPresets] = useState(false)

  const handleSave = () => {
    onServerUrlChange(localUrl)
  }

  const handlePromptSave = () => {
    onSystemPromptChange(localPrompt)
  }

  const selectPreset = (prompt: string) => {
    setLocalPrompt(prompt)
    onSystemPromptChange(prompt)
    setShowPresets(false)
  }

  return (
    <div className="settings-screen" style={{
      padding: '1rem',
      paddingBottom: '6rem',
    }}>
      <h1 style={{
        fontSize: '1.5rem',
        fontWeight: '700',
        marginBottom: '1.5rem',
      }}>
        Settings
      </h1>

      {/* Connection Section */}
      <section className="settings-section" style={{
        background: 'rgba(255, 255, 255, 0.95)',
        borderRadius: '12px',
        padding: '1rem',
        marginBottom: '1rem',
      }}>
        <h2 style={{
          fontSize: '1rem',
          fontWeight: '600',
          marginBottom: '1rem',
        }}>
          Connection
        </h2>

        <div className="setting-item" style={{ marginBottom: '1rem' }}>
          <label htmlFor="server-url" style={{
            display: 'block',
            fontSize: '0.875rem',
            fontWeight: '500',
            marginBottom: '0.5rem',
          }}>
            Floyd Desktop Server URL
          </label>
          <input
            id="server-url"
            type="url"
            value={localUrl}
            onChange={(e) => setLocalUrl(e.target.value)}
            onBlur={handleSave}
            placeholder="http://localhost:3001"
            disabled={connected}
            style={{
              width: '100%',
              padding: '0.75rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              fontSize: '0.875rem',
              color: '#1f2937',
              background: connected ? '#f3f4f6' : 'white',
            }}
          />
          <p style={{
            fontSize: '0.75rem',
            color: '#6b7280',
            marginTop: '0.25rem',
          }}>
            The URL of your Floyd Desktop Web V2 server
          </p>
        </div>

        <div className="connection-status" style={{
          padding: '0.75rem',
          borderRadius: '8px',
          background: connected ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
          border: `1px solid ${connected ? '#10b981' : '#ef4444'}`,
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: health?.model ? '0.25rem' : 0,
          }}>
            <span>{connected ? '●' : '○'}</span>
            <span style={{ fontWeight: '500' }}>
              {connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          {health?.model && (
            <div style={{
              fontSize: '0.75rem',
              color: '#6b7280',
            }}>
              Model: {health.model}
            </div>
          )}
        </div>

        <div className="setting-actions" style={{
          marginTop: '1rem',
          display: 'flex',
          gap: '0.5rem',
        }}>
          {connected ? (
            <button
              onClick={onDisconnect}
              className="btn btn-full"
              style={{
                flex: 1,
                padding: '0.75rem',
                background: '#ef4444',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontSize: '0.875rem',
                fontWeight: '500',
                cursor: 'pointer',
              }}
            >
              Disconnect
            </button>
          ) : (
            <button
              onClick={() => onConnect()}
              disabled={connecting || !localUrl}
              className="btn btn-full"
              style={{
                flex: 1,
                padding: '0.75rem',
                background: '#667eea',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontSize: '0.875rem',
                fontWeight: '500',
                cursor: connecting ? 'wait' : 'pointer',
                opacity: connecting || !localUrl ? 0.5 : 1,
              }}
            >
              {connecting ? 'Connecting...' : 'Connect'}
            </button>
          )}
        </div>
      </section>

      {/* Personality Section */}
      <section className="settings-section" style={{
        background: 'rgba(255, 255, 255, 0.95)',
        borderRadius: '12px',
        padding: '1rem',
        marginBottom: '1rem',
      }}>
        <h2 style={{
          fontSize: '1rem',
          fontWeight: '600',
          marginBottom: '1rem',
        }}>
          🎸 Floyd's Personality
        </h2>

        <div style={{ marginBottom: '0.75rem' }}>
          <button
            onClick={() => setShowPresets(!showPresets)}
            style={{
              padding: '0.5rem 1rem',
              background: '#667eea',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '0.75rem',
              cursor: 'pointer',
            }}
          >
            {showPresets ? 'Hide Presets' : 'Choose Preset'}
          </button>
        </div>

        {showPresets && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            marginBottom: '1rem',
          }}>
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                onClick={() => selectPreset(preset.prompt)}
                style={{
                  padding: '0.5rem 0.75rem',
                  background: 'rgba(102, 126, 234, 0.1)',
                  color: '#667eea',
                  border: '1px solid #667eea',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                {preset.name}
              </button>
            ))}
          </div>
        )}

        <div className="setting-item" style={{ marginBottom: '1rem' }}>
          <label htmlFor="system-prompt" style={{
            display: 'block',
            fontSize: '0.875rem',
            fontWeight: '500',
            marginBottom: '0.5rem',
          }}>
            Custom System Prompt
          </label>
          <textarea
            id="system-prompt"
            value={localPrompt}
            onChange={(e) => setLocalPrompt(e.target.value)}
            onBlur={handlePromptSave}
            placeholder="Enter custom system prompt..."
            rows={3}
            style={{
              width: '100%',
              padding: '0.5rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              fontSize: '0.75rem',
              color: '#1f2937',
              fontFamily: 'monospace',
            }}
          />
        </div>
      </section>

      {/* App Info Section */}
      <section className="settings-section" style={{
        background: 'rgba(255, 255, 255, 0.95)',
        borderRadius: '12px',
        padding: '1rem',
      }}>
        <h2 style={{
          fontSize: '1rem',
          fontWeight: '600',
          marginBottom: '1rem',
        }}>
          About
        </h2>

        <div style={{ fontSize: '0.875rem', lineHeight: '1.5' }}>
          <p><strong>Floyd Mobile PWA</strong></p>
          <p style={{ color: '#6b7280' }}>
            Mobile client for Floyd Desktop Web V2
          </p>
          <p style={{ marginTop: '1rem' }}>
            <strong>Features:</strong>
          </p>
          <ul style={{
            paddingLeft: '1.5rem',
            color: '#6b7280',
            marginTop: '0.5rem',
          }}>
            <li>Real-time chat streaming</li>
            <li>Tool execution display</li>
            <li>Session management</li>
            <li>Voice input support</li>
            <li>Offline PWA capabilities</li>
          </ul>
        </div>
      </section>
    </div>
  )
}
