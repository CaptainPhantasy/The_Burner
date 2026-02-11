/**
 * Tool Call Card Component
 * Displays tool execution status
 */

import type { ToolCall } from '../types/api'

interface ToolCallCardProps {
  toolCall: ToolCall
}

export function ToolCallCard({ toolCall }: ToolCallCardProps) {
  const { tool, args, result, success, isExecuting } = toolCall

  return (
    <div
      className="tool-call-card"
      style={{
        background: 'rgba(31, 41, 55, 0.95)',
        borderRadius: '8px',
        padding: '0.75rem',
        marginBottom: '0.5rem',
        fontSize: '0.875rem',
      }}
    >
      <div className="tool-call-header" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '0.5rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {isExecuting ? (
            <span className="tool-status" style={{ color: '#f59e0b' }}>⚡</span>
          ) : success === false ? (
            <span className="tool-status" style={{ color: '#ef4444' }}>✗</span>
          ) : (
            <span className="tool-status" style={{ color: '#10b981' }}>✓</span>
          )}
          <span className="tool-name" style={{
            color: '#667eea',
            fontFamily: 'monospace',
            fontWeight: '500',
          }}>
            {tool}
          </span>
        </div>
      </div>

      {isExecuting && (
        <div className="tool-executing" style={{
          fontSize: '0.75rem',
          color: '#9ca3af',
        }}>
          Executing...
        </div>
      )}

      {!isExecuting && result !== undefined && (
        <details className="tool-result" style={{
          marginTop: '0.5rem',
        }}>
          <summary style={{
            cursor: 'pointer',
            fontSize: '0.75rem',
            color: success ? '#10b981' : '#ef4444',
          }}>
            {success ? 'Success' : 'Failed'} - {typeof result === 'object'
              ? JSON.stringify(result, null, 2).slice(0, 50) + '...'
              : String(result).slice(0, 50) + '...'}
          </summary>
          <pre style={{
            marginTop: '0.5rem',
            fontSize: '0.75rem',
            color: '#d1d5db',
            overflow: 'auto',
            maxHeight: '200px',
          }}>
            {typeof result === 'object'
              ? JSON.stringify(result, null, 2)
              : String(result)}
          </pre>
        </details>
      )}

      {!isExecuting && result === undefined && (
        <div className="tool-args" style={{
          marginTop: '0.5rem',
          fontSize: '0.75rem',
          color: '#9ca3af',
        }}>
          <span style={{ color: '#6b7280' }}>Args:</span>{' '}
          {JSON.stringify(args, null, 2)}
        </div>
      )}
    </div>
  )
}
