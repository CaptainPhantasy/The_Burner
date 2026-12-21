import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { toHttpBaseUrl } from '../api/client'
import { Terminal } from 'xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import 'xterm/css/xterm.css'

interface TerminalScreenProps {
  isConnected: boolean
  serverUrl: string
}

export function TerminalScreen({ isConnected, serverUrl }: TerminalScreenProps) {
  const httpUrl = useMemo(() => toHttpBaseUrl(serverUrl), [serverUrl])
  const terminalRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputSubscription = useRef<{ dispose(): void } | null>(null)

  useEffect(() => {
    if (!terminalRef.current || xtermRef.current) return

    const container = terminalRef.current

    const term = new Terminal({
      theme: {
        background: '#1a1a2e',
        foreground: '#bb9ac8',
        cursor: '#6b4c9a',
        cursorAccent: '#1a1a2e',
        selectionBackground: 'rgba(107,76,154,0.3)'
      },
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      fontSize: 14,
      cursorBlink: true,
      convertEol: true,
    })

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.loadAddon(new WebLinksAddon())

    const rafId = requestAnimationFrame(() => {
      if (!container.isConnected) return
      term.open(container)
      try { fitAddon.fit() } catch { /* expected when hidden */ }
    })

    xtermRef.current = term
    fitAddonRef.current = fitAddon

    const handleResize = () => {
      try { fitAddonRef.current?.fit() } catch { /* expected when hidden */ }
    }

    window.addEventListener('resize', handleResize)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', handleResize)
      term.dispose()
      xtermRef.current = null
      fitAddonRef.current = null
    }
  }, [])

  const pollOutput = useCallback(async (sid: string) => {
    if (!httpUrl) return

    try {
      const response = await fetch(`${httpUrl}/api/cli/output/${sid}`)
      if (!response.ok) return

      const data = await response.json()
      if (data.output && xtermRef.current) {
        xtermRef.current.write(data.output)
      }
    } catch (err) {
      console.error('Error polling terminal output:', err)
    }
  }, [httpUrl])

  const startSession = async () => {
    if (!isConnected || !httpUrl || !xtermRef.current) return

    setIsConnecting(true)
    setError(null)
    xtermRef.current.clear()
    xtermRef.current.write('Connecting to terminal...\r\n')

    try {
      const response = await fetch(`${httpUrl}/api/cli/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: '/bin/bash' })
      })

      if (!response.ok) {
        throw new Error(`Failed to start session: ${response.statusText}`)
      }

      const data = await response.json()
      const sid = data.sessionId
      
      if (!sid) {
        throw new Error('No session ID returned')
      }

      setSessionId(sid)
      xtermRef.current.clear()

      inputSubscription.current?.dispose()
      inputSubscription.current = xtermRef.current.onData(async (input) => {
        try {
          await fetch(`${httpUrl}/api/cli/interact/${sid}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ input })
          })
        } catch (err) {
          console.error('Error sending input:', err)
        }
      })

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect'
      setError(msg)
      if (xtermRef.current) {
        xtermRef.current.write(`\r\nError: ${msg}\r\n`)
      }
    } finally {
      setIsConnecting(false)
    }
  }

  const stopSession = useCallback(async () => {
    if (!sessionId || !httpUrl) return

    try {
      await fetch(`${httpUrl}/api/cli/session/${sessionId}`, {
        method: 'DELETE'
      })
    } catch (err) {
      console.error('Error stopping session:', err)
    } finally {
      inputSubscription.current?.dispose()
      inputSubscription.current = null
      setSessionId(null)
      if (xtermRef.current) {
        xtermRef.current.write('\r\nSession terminated.\r\n')
      }
    }
  }, [sessionId, httpUrl])

  useEffect(() => {
    if (!sessionId || !httpUrl) return
    const timer = setInterval(() => pollOutput(sessionId), 500)
    return () => clearInterval(timer)
  }, [sessionId, httpUrl, pollOutput])

  const stopOnUnmount = useRef(stopSession)
  useEffect(() => { stopOnUnmount.current = stopSession }, [stopSession])
  useEffect(() => () => { void stopOnUnmount.current() }, [])

  return (
    <div className="screen-container terminal-screen">
      <div className="card terminal-header-card">
        <div className="card-header">
          <h2>Terminal</h2>
          <div className="status-container">
            <span className={`status-pill ${sessionId ? 'connected' : 'disconnected'}`}>
              <span className="status-dot">●</span>
              {sessionId ? 'Active' : 'Inactive'}
            </span>
            {sessionId ? (
              <button 
                type="button"
                className="btn btn-clear" 
                onClick={stopSession}
              >
                Disconnect
              </button>
            ) : (
              <button 
                type="button"
                className="btn btn-primary" 
                onClick={startSession}
                disabled={!isConnected || isConnecting}
              >
                {isConnecting ? 'Connecting...' : 'Connect'}
              </button>
            )}
          </div>
        </div>
        {error && <div className="error-message">{error}</div>}
      </div>

      <div className="terminal-container card">
        <div ref={terminalRef} className="xterm-wrapper" />
      </div>
    </div>
  )
}
