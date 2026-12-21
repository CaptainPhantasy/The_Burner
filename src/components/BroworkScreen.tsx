import { useState, useEffect, useCallback, useMemo } from 'react'
import { toHttpBaseUrl } from '../api/client'

interface BroworkTask {
  id: string
  name: string
  description: string
  status: 'pending' | 'running' | 'completed' | 'failed'
  progress: number
  createdAt: number
  logs: string[]
}

interface BroworkScreenProps {
  isConnected: boolean
  serverUrl: string
}

export function BroworkScreen({ isConnected, serverUrl }: BroworkScreenProps) {
  const httpUrl = useMemo(() => toHttpBaseUrl(serverUrl), [serverUrl])
  const [tasks, setTasks] = useState<BroworkTask[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set())

  const fetchTasks = useCallback(async () => {
    if (!isConnected || !httpUrl) return

    try {
      const response = await fetch(`${httpUrl}/api/browork/tasks`)
      if (!response.ok) {
        throw new Error(`Failed to fetch tasks: ${response.statusText}`)
      }
      const data = await response.json()
      setTasks(data.tasks || [])
      setError(null)
    } catch (err) {
      console.error('Error fetching browork tasks:', err)
    }
  }, [isConnected, httpUrl])

  useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

  useEffect(() => {
    const hasRunningTasks = tasks.some(t => t.status === 'running' || t.status === 'pending')
    if (!hasRunningTasks) return

    const interval = setInterval(fetchTasks, 3000)
    return () => clearInterval(interval)
  }, [tasks, fetchTasks])

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !isConnected) return

    setIsSubmitting(true)
    setError(null)

    try {
      const response = await fetch(`${httpUrl}/api/browork/tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim()
        }),
      })

      if (!response.ok) {
        throw new Error(`Failed to create task: ${response.statusText}`)
      }

      setName('')
      setDescription('')
      await fetchTasks()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancelTask = async (id: string) => {
    try {
      const response = await fetch(`${httpUrl}/api/browork/tasks/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error(`Failed to cancel task: ${response.statusText}`)
      }

      await fetchTasks()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel task')
    }
  }

  const toggleTaskExpanded = (id: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'var(--neon-cyan)'
      case 'completed': return 'var(--success-green, #4ade80)'
      case 'failed': return 'var(--error-red, #ef4444)'
      default: return 'var(--fire-amber)'
    }
  }

  return (
    <div className="screen-container">
      <div className="card">
        <h2>New Browork Task</h2>
        <form onSubmit={handleCreateTask} className="task-form">
          <input
            type="text"
            className="input"
            placeholder="Task Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!isConnected || isSubmitting}
            required
          />
          <textarea
            className="input"
            placeholder="Task Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={!isConnected || isSubmitting}
            rows={3}
          />
          <button 
            type="submit" 
            className="btn btn-primary btn-full"
            disabled={!isConnected || isSubmitting || !name.trim()}
          >
            {isSubmitting ? 'Creating...' : 'Create Task'}
          </button>
        </form>
        {error && <div className="error-message">{error}</div>}
      </div>

      <div className="task-list">
        {tasks.length === 0 ? (
          <div className="empty-state">No tasks found</div>
        ) : (
          tasks.map(task => (
            <div key={task.id} className="card task-card">
              <div className="task-header">
                <div className="task-title-row">
                  <h3>{task.name}</h3>
                  <span 
                    className="status-badge"
                    style={{ color: getStatusColor(task.status), borderColor: getStatusColor(task.status) }}
                  >
                    {task.status}
                  </span>
                </div>
                <div className="task-meta">
                  <span>{new Date(task.createdAt).toLocaleString()}</span>
                  <span>{task.progress}%</span>
                </div>
              </div>
              
              {task.description && (
                <p className="task-description">{task.description}</p>
              )}

              <div className="task-actions">
                <button 
                  type="button"
                  className="btn-link"
                  onClick={() => toggleTaskExpanded(task.id)}
                >
                  {expandedTasks.has(task.id) ? 'Hide Logs' : 'Show Logs'}
                </button>
                
                {(task.status === 'running' || task.status === 'pending') && (
                  <button 
                    type="button"
                    className="btn-clear"
                    onClick={() => handleCancelTask(task.id)}
                  >
                    Cancel
                  </button>
                )}
              </div>

              {expandedTasks.has(task.id) && task.logs && task.logs.length > 0 && (
                <div className="output task-logs">
                  {task.logs.map((log, i) => (
                    <div key={`${task.id}-log-${i}`} className="log-line">{log}</div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
