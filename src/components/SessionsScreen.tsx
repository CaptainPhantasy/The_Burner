/**
 * Sessions List Screen Component
 * View and manage chat sessions
 */

import type { Session } from '../types/api'

interface SessionsScreenProps {
  sessions: Session[]
  currentSessionId: string | null
  onSelectSession: (id: string) => Promise<void>
  onCreateSession: () => Promise<void>
  onDeleteSession: (id: string) => Promise<void>
  isConnected: boolean
}

export function SessionsScreen({
  sessions,
  currentSessionId,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  isConnected,
}: SessionsScreenProps) {
  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)

    if (diffMins < 60) {
      return `${diffMins}m ago`
    } else if (diffMins < 1440) {
      return `${Math.floor(diffMins / 60)}h ago`
    } else {
      return date.toLocaleDateString()
    }
  }

  return (
    <div className="sessions-screen" style={{
      padding: '1rem',
      paddingTop: '45vh',
      paddingBottom: '6rem',
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '1rem',
      }}>
        <h1 style={{
          fontSize: '1.5rem',
          fontWeight: '700',
        }}>
          Sessions
        </h1>
        <button
          onClick={onCreateSession}
          disabled={!isConnected}
          className="btn-new-session"
          style={{
            padding: '0.5rem 1rem',
            background: isConnected ? '#667eea' : '#9ca3af',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '0.875rem',
            fontWeight: '500',
            cursor: isConnected ? 'pointer' : 'not-allowed',
          }}
        >
          + New
        </button>
      </div>

      {!isConnected && (
        <div style={{
          textAlign: 'center',
          padding: '2rem',
          color: '#6b7280',
        }}>
          Connect to the server to view sessions
        </div>
      )}

      {isConnected && sessions.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '2rem',
          color: '#6b7280',
        }}>
          No sessions yet. Create one to get started!
        </div>
      )}

      <ul style={{
        listStyle: 'none',
        padding: 0,
        margin: 0,
      }}>
        {sessions.map((session) => (
          <li
            key={session.id}
            className="session-item"
            style={{
              background: currentSessionId === session.id
                ? 'rgba(102, 126, 234, 0.1)'
                : 'rgba(255, 255, 255, 0.95)',
              borderRadius: '12px',
              padding: '1rem',
              marginBottom: '0.75rem',
              border: currentSessionId === session.id
                ? '1px solid #667eea'
                : '1px solid #e5e7eb',
              cursor: 'pointer',
            }}
            onClick={() => onSelectSession(session.id)}
          >
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
            }}>
              <div style={{ flex: 1 }}>
                <div style={{
                  fontWeight: '500',
                  marginBottom: '0.25rem',
                }}>
                  {session.customTitle || session.title}
                </div>
                <div style={{
                  fontSize: '0.75rem',
                  color: '#6b7280',
                }}>
                  {session.messageCount || session.messages?.length || 0} messages • {formatDate(session.updated)}
                </div>
              </div>
              {session.id !== currentSessionId && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeleteSession(session.id)
                  }}
                  className="btn-delete-session"
                  style={{
                    padding: '0.25rem 0.5rem',
                    background: 'transparent',
                    color: '#ef4444',
                    border: '1px solid #ef4444',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
