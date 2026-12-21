import { useState, useEffect, useCallback, useMemo } from 'react'
import { toHttpBaseUrl } from '../api/client'

interface Project {
  id: string
  name: string
  description?: string
  rootPath?: string
}

interface ActionsScreenProps {
  isConnected: boolean
  serverUrl: string
}

export function ActionsScreen({ isConnected, serverUrl }: ActionsScreenProps) {
  const httpUrl = useMemo(() => toHttpBaseUrl(serverUrl), [serverUrl])
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string>('')
  const [statusOutput, setStatusOutput] = useState<string>('')
  const [commitMessage, setCommitMessage] = useState<string>('')
  const [actionOutput, setActionOutput] = useState<string>('')
  const [isExecuting, setIsExecuting] = useState(false)

  const fetchProjects = useCallback(async () => {
    if (!isConnected || !httpUrl) return

    try {
      const response = await fetch(`${httpUrl}/api/projects`)
      if (!response.ok) throw new Error('Failed to fetch projects')
      
      const data = await response.json()
      const projectList = data.projects || []
      setProjects(projectList)
      
      if (projectList.length > 0 && !selectedProjectId) {
        setSelectedProjectId(data.activeId || projectList[0].id)
      }
    } catch (err) {
      console.error('Error fetching projects:', err)
    }
  }, [isConnected, httpUrl, selectedProjectId])

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  const selectedProject = projects.find(p => p.id === selectedProjectId)

  const executeCommand = useCallback(async (command: string, setOutput: (out: string) => void) => {
    if (!isConnected || !httpUrl || !selectedProject?.rootPath) {
      setOutput('Error: No project selected or project has no root path.')
      return
    }

    setIsExecuting(true)
    setOutput(`$ ${command}\nExecuting...`)

    try {
      const response = await fetch(`${httpUrl}/api/cli/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          command,
          cwd: selectedProject.rootPath
        })
      })

      if (!response.ok) {
        throw new Error(`Command failed: ${response.statusText}`)
      }

      const data = await response.json()
      
      if (data.error) {
        setOutput(`$ ${command}\nError: ${data.error}`)
      } else {
        setOutput(`$ ${command}\n${data.output || 'Success (no output)'}`)
      }
    } catch (err) {
      setOutput(`$ ${command}\nError: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setIsExecuting(false)
    }
  }, [isConnected, httpUrl, selectedProject])

  const fetchStatus = useCallback(() => {
    if (selectedProject?.rootPath) {
      executeCommand('git status --short', setStatusOutput)
    } else {
      setStatusOutput('Select a project with a root path to see git status.')
    }
  }, [selectedProject, executeCommand])

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  const handleCommit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!commitMessage.trim()) return
    
    const safeMessage = commitMessage.replace(/"/g, '\\"')
    const cmd = `git add . && git commit -m "${safeMessage}" && git push`
    
    await executeCommand(cmd, setActionOutput)
    setCommitMessage('')
    fetchStatus()
  }

  return (
    <div className="screen-container">
      <div className="card">
        <h2>Git Actions</h2>
        
        <div style={{ marginBottom: '1rem' }}>
          <select 
            className="input"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            disabled={!isConnected || isExecuting}
          >
            <option value="" disabled>Select a project...</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} {p.rootPath ? `(${p.rootPath})` : '(No local path)'}
              </option>
            ))}
          </select>
        </div>

        <div className="status-section" style={{ marginBottom: '1.5rem' }}>
          <div className="card-header" style={{ marginBottom: '0.5rem' }}>
            <h3 style={{ fontSize: '0.875rem', color: 'var(--neon-cyan)', margin: 0 }}>Current Status</h3>
            <button 
              type="button"
              className="btn-link" 
              onClick={fetchStatus}
              disabled={!isConnected || isExecuting || !selectedProject?.rootPath}
              style={{ margin: 0, padding: 0 }}
            >
              Refresh
            </button>
          </div>
          <div className="output" style={{ minHeight: '60px', maxHeight: '150px' }}>
            {statusOutput || 'No changes'}
          </div>
        </div>

        <form onSubmit={handleCommit} style={{ marginBottom: '1.5rem' }}>
          <input
            type="text"
            className="input"
            placeholder="Commit message..."
            value={commitMessage}
            onChange={(e) => setCommitMessage(e.target.value)}
            disabled={!isConnected || isExecuting || !selectedProject?.rootPath}
            required
          />
          <button 
            type="submit" 
            className="btn btn-primary btn-full"
            disabled={!isConnected || isExecuting || !commitMessage.trim() || !selectedProject?.rootPath}
          >
            Commit & Push
          </button>
        </form>

        <div className="quick-actions" style={{ marginBottom: '1rem' }}>
          <h3 style={{ fontSize: '0.875rem', color: 'var(--neon-cyan)', marginBottom: '0.5rem' }}>Quick Actions</h3>
          <div className="button-group" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
            <button 
              type="button"
              className="btn btn-secondary"
              onClick={() => executeCommand('git pull', setActionOutput)}
              disabled={!isConnected || isExecuting || !selectedProject?.rootPath}
            >
              Pull
            </button>
            <button 
              type="button"
              className="btn btn-secondary"
              onClick={() => executeCommand('git status', setActionOutput)}
              disabled={!isConnected || isExecuting || !selectedProject?.rootPath}
            >
              Status
            </button>
            <button 
              type="button"
              className="btn btn-secondary"
              onClick={() => executeCommand('git log --oneline -10', setActionOutput)}
              disabled={!isConnected || isExecuting || !selectedProject?.rootPath}
            >
              Log
            </button>
          </div>
        </div>

        {actionOutput && (
          <div className="output" style={{ maxHeight: '200px' }}>
            {actionOutput}
          </div>
        )}
      </div>
    </div>
  )
}
