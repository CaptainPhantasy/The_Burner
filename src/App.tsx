import { useState, useEffect, useCallback, useRef } from 'react'
import { useFloydAPI } from './hooks/useFloydAPI'
import { useOnlineStatus } from './hooks/useOnlineStatus'
import { BottomNav } from './components/BottomNav'
import { ChatScreen } from './components/ChatScreen'
import { SessionsScreen } from './components/SessionsScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { ServiceWorkerUpdateBanner } from './components/ServiceWorkerUpdateBanner'
import { PRESETS } from './components/SettingsScreen'
import { formatVersion, APP_VERSION } from './utils/version'
import './App.css'

function App() {
  // Server configuration (stored in localStorage)
  const defaultUrl = import.meta.env.VITE_FLOYD_API_URL || 'http://192.168.1.215:3001'
  const [serverUrl, setServerUrlState] = useState(() => {
    return localStorage.getItem('floyd_server_url') || defaultUrl
  })

  const setServerUrl = useCallback((url: string) => {
    setServerUrlState(url)
    localStorage.setItem('floyd_server_url', url)
  }, [])

  // Load system prompt from localStorage
  const savedSystemPrompt = localStorage.getItem('floyd_system_prompt') || PRESETS[0].prompt

  // Floyd API hook
  const api = useFloydAPI({ baseUrl: serverUrl, systemPrompt: savedSystemPrompt })

  // Navigation
  const [activeTab, setActiveTab] = useState('chat')

  // Service worker updates
  const [showSWUpdate, setShowSWUpdate] = useState(false)
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null)

  const isOnline = useOnlineStatus()

  // Listen for service worker updates
  useEffect(() => {
    const handleSWUpdate = (event: Event) => {
      const waitingSW = (event as CustomEvent).detail as ServiceWorker
      if (waitingSW) {
        setWaitingWorker(waitingSW)
        setShowSWUpdate(true)
      }
    }

    window.addEventListener('sw-update', handleSWUpdate)
    return () => window.removeEventListener('sw-update', handleSWUpdate)
  }, [])

  // Auto-connect on mount if we have a saved URL
  const hasInitializedRef = useRef(false)
  useEffect(() => {
    if (!hasInitializedRef.current && serverUrl && !api.connected && !api.connecting) {
      hasInitializedRef.current = true
      api.connect().catch(console.error)
    }
  }, [serverUrl, api.connected, api.connecting, api])

  // Session management
  const handleCreateSession = useCallback(async () => {
    await api.createSession()
    setActiveTab('chat')
  }, [api])

  const handleSelectSession = useCallback(async (id: string) => {
    await api.selectSession(id)
    setActiveTab('chat')
  }, [api])

  const handleDeleteSession = useCallback(async (id: string) => {
    await api.deleteSession(id)
  }, [api])

  // Send message
  const handleSendMessage = useCallback(async (message: string) => {
    if (!api.currentSession) {
      // Create session if none exists
      await api.createSession()
    }
    await api.sendMessage(message)
  }, [api])

  // Apply service worker update
  const applySWUpdate = useCallback(() => {
    if (waitingWorker) {
      waitingWorker.addEventListener('controlling', () => {
        window.location.reload()
      })
      waitingWorker.postMessage({ type: 'SKIP_WAITING' })
    }
  }, [waitingWorker])

  // Connection status text
  const connectionStatus = api.connecting
    ? 'Connecting...'
    : api.connected
    ? 'Connected'
    : 'Disconnected'

  return (
    <div className="app">
      {/* Service Worker Update Banner */}
      {showSWUpdate && (
        <ServiceWorkerUpdateBanner
          onApplyUpdate={applySWUpdate}
          onDismiss={() => setShowSWUpdate(false)}
        />
      )}

      {/* Header */}
      <header className="header" style={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
        background: 'rgba(0, 0, 0, 0.2)',
        backdropFilter: 'blur(10px)',
        padding: '1rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <h1 style={{
          fontSize: '1.25rem',
          fontWeight: '700',
          color: 'white',
          margin: 0,
        }}>
          Floyd Mobile
        </h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span
            className={`status ${api.connected ? 'online' : 'offline'}`}
            style={{
              fontSize: '0.75rem',
              padding: '0.25rem 0.75rem',
              borderRadius: '999px',
              fontWeight: '500',
            }}
          >
            {api.connecting ? '○' : (api.connected ? '●' : '○')} {connectionStatus}
          </span>
          {!isOnline && (
            <span
              className="status offline"
              style={{
                fontSize: '0.75rem',
                padding: '0.25rem 0.75rem',
                borderRadius: '999px',
                fontWeight: '500',
              }}
            >
              Offline
            </span>
          )}
        </div>
      </header>

      {/* Error Display */}
      {api.error && (
        <div
          className="error-banner"
          role="alert"
          style={{
            background: 'rgba(239, 68, 68, 0.9)',
            color: 'white',
            padding: '0.75rem 1rem',
            fontSize: '0.875rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{api.error}</span>
          <button
            onClick={() => api.disconnect()}
            style={{
              background: 'transparent',
              color: 'white',
              border: '1px solid white',
              padding: '0.25rem 0.5rem',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '0.75rem',
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="main" style={{ paddingBottom: '4rem' }}>
        {activeTab === 'chat' && (
          <ChatScreen
            messages={api.currentSession?.messages || []}
            streamingContent={api.streamingContent}
            streaming={api.streaming}
            activeToolCalls={api.activeToolCalls}
            onSendMessage={handleSendMessage}
            onCancel={api.cancelRequest}
            isConnected={api.connected}
            isOnline={isOnline}
          />
        )}

        {activeTab === 'sessions' && (
          <SessionsScreen
            sessions={api.sessions}
            currentSessionId={api.currentSession?.id || null}
            onSelectSession={handleSelectSession}
            onCreateSession={handleCreateSession}
            onDeleteSession={handleDeleteSession}
            isConnected={api.connected}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            serverUrl={serverUrl}
            onServerUrlChange={setServerUrl}
            onSystemPromptChange={(prompt) => {
              localStorage.setItem('floyd_system_prompt', prompt)
              api.setSystemPrompt(prompt)
            }}
            onConnect={async () => await api.connect({ baseUrl: serverUrl })}
            onDisconnect={() => api.disconnect()}
            connected={api.connected}
            connecting={api.connecting}
            health={api.health}
            systemPrompt={api.systemPrompt}
          />
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isConnected={api.connected}
        onNewChat={handleCreateSession}
      />

      {/* Footer */}
      <footer
        className="footer"
        style={{
          position: 'fixed',
          bottom: '4rem',
          left: 0,
          right: 0,
          textAlign: 'center',
          padding: '0.5rem',
          color: 'rgba(255, 255, 255, 0.5)',
          fontSize: '0.65rem',
          pointerEvents: 'none',
        }}
      >
        Floyd Mobile PWA v{formatVersion(APP_VERSION)}
      </footer>
    </div>
  )
}

export default App
