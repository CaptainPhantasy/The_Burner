import { useState, useEffect, useCallback, useRef } from 'react'
import { useFloydAPI } from './hooks/useFloydAPI'
import { useOnlineStatus } from './hooks/useOnlineStatus'
import { useVoiceInput } from './hooks/useVoiceInput'
import { BottomNav } from './components/BottomNav'
import { ChatScreen } from './components/ChatScreen'
import { SessionsScreen } from './components/SessionsScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { BroworkScreen } from './components/BroworkScreen'
import { TerminalScreen } from './components/TerminalScreen'
import { ActionsScreen } from './components/ActionsScreen'
import { ServiceWorkerUpdateBanner } from './components/ServiceWorkerUpdateBanner'
import { formatVersion, APP_VERSION } from './utils/version'
import './App.css'

// Default system prompt - simple wake-up trigger
// Floyd4 will read full rules from SUPERCACHE on initialization
const DEFAULT_SYSTEM_PROMPT = `Wake-up protocol: Initialize Floyd v4.0.0. Mount SUPERCACHE, load project context, verify identity, then write boot summary.`

function App() {
  const defaultUrl = import.meta.env.VITE_FLOYD_API_URL || ''
  const [serverUrl, setServerUrlState] = useState(() => {
    return localStorage.getItem('floyd_server_url') || defaultUrl
  })

  const setServerUrl = useCallback((url: string) => {
    setServerUrlState(url)
    localStorage.setItem('floyd_server_url', url)
  }, [])

  const savedSystemPrompt = localStorage.getItem('floyd_system_prompt') || DEFAULT_SYSTEM_PROMPT

  const api = useFloydAPI({ baseUrl: serverUrl, systemPrompt: savedSystemPrompt })

  const [activeTab, setActiveTab] = useState('chat')
  
  // Auto-hide states for immersive mode
  const [headerVisible, setHeaderVisible] = useState(true)
  const [navVisible, setNavVisible] = useState(true)
  const [lastScrollY, setLastScrollY] = useState(0)
  const navTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [showSWUpdate, setShowSWUpdate] = useState(false)
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null)

  const isOnline = useOnlineStatus()

  const [input, setInput] = useState('')
  const { isListening, isSupported, startListening, stopListening } = useVoiceInput()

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
    const session = api.currentSession ?? await api.createSession()
    if (session) await api.sendMessage(message, session)
  }, [api])

  const handleSend = useCallback(() => {
    if (input.trim() && api.connected && !api.streaming) {
      handleSendMessage(input.trim())
      setInput('')
    }
  }, [input, api.connected, api.streaming, handleSendMessage])

  const handleVoiceStart = useCallback(() => {
    if (isListening) {
      stopListening()
    } else {
      startListening(
        (text) => setInput(prev => prev + text),
        (error) => console.error('Voice error:', error)
      )
    }
  }, [isListening, startListening, stopListening])

  const applySWUpdate = useCallback(() => {
    if (waitingWorker) {
      waitingWorker.addEventListener('controlling', () => {
        window.location.reload()
      })
      waitingWorker.postMessage({ type: 'SKIP_WAITING' })
    }
  }, [waitingWorker])

  // Auto-hide header on scroll down, show on scroll up
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY
      if (currentScrollY > lastScrollY && currentScrollY > 50) {
        setHeaderVisible(false)
      } else if (currentScrollY < lastScrollY - 10) {
        setHeaderVisible(true)
      }
      setLastScrollY(currentScrollY)
    }
    
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [lastScrollY])

  // Auto-hide nav after 3 seconds of inactivity (only in chat mode)
  useEffect(() => {
    if (activeTab !== 'chat') {
      setNavVisible(true)
      return
    }
    
    const hideNav = () => {
      if (!api.streaming) {
        setNavVisible(false)
      }
    }
    
    // Clear existing timeout
    if (navTimeoutRef.current) {
      clearTimeout(navTimeoutRef.current)
    }
    
    // Set new timeout
    navTimeoutRef.current = setTimeout(hideNav, 3000)
    
    return () => {
      if (navTimeoutRef.current) {
        clearTimeout(navTimeoutRef.current)
      }
    }
  }, [activeTab, api.streaming])

  // Show nav on any interaction
  const showNav = useCallback(() => {
    setNavVisible(true)
    if (navTimeoutRef.current) {
      clearTimeout(navTimeoutRef.current)
    }
  }, [])

  return (
    <div className="app">
      {showSWUpdate && (
        <ServiceWorkerUpdateBanner
          onApplyUpdate={applySWUpdate}
          onDismiss={() => setShowSWUpdate(false)}
        />
      )}

      <header className="top-header" style={{
        transform: headerVisible ? 'translateY(0)' : 'translateY(-100%)',
        transition: 'transform 0.3s ease',
      }}>
        <div className="header-left">
          <span className="floyd-text">FLOYD</span>
          <span className="header-subtitle"> Mobile</span>
        </div>
        <div className="header-right">
          <span className={`status-pill ${api.connected ? 'connected' : 'disconnected'}`}>
            <span className="status-dot">●</span>
          </span>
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
            type="button"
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
            input={input}
            onInputChange={setInput}
            onSend={handleSend}
            onVoiceStart={handleVoiceStart}
            isListening={isListening}
            isVoiceSupported={isSupported}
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

        {activeTab === 'browork' && (
          <BroworkScreen
            isConnected={api.connected}
            serverUrl={serverUrl}
          />
        )}

        {activeTab === 'terminal' && (
          <TerminalScreen
            isConnected={api.connected}
            serverUrl={serverUrl}
          />
        )}

        {activeTab === 'actions' && (
          <ActionsScreen
            isConnected={api.connected}
            serverUrl={serverUrl}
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

      <BottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isConnected={api.connected}
        onNewChat={handleCreateSession}
        input={input}
        onInputChange={(v) => { showNav(); setInput(v); }}
        onSend={() => { showNav(); handleSend(); }}
        onVoiceStart={() => { showNav(); handleVoiceStart(); }}
        isListening={isListening}
        isVoiceSupported={isSupported}
        streaming={api.streaming}
        onCancel={api.cancelRequest}
        visible={navVisible}
        onShowNav={showNav}
      />

      {/* Small recall button when nav is hidden */}
      {!navVisible && activeTab === 'chat' && (
        <button
          type="button"
          onClick={showNav}
          style={{
            position: 'fixed',
            bottom: '1rem',
            right: '1rem',
            width: '3rem',
            height: '3rem',
            borderRadius: '50%',
            background: 'rgba(107, 76, 154, 0.9)',
            border: '2px solid #6b4c9a',
            color: '#bb9ac8',
            fontSize: '1.25rem',
            cursor: 'pointer',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
          }}
          aria-label="Show controls"
        >
          ▲
        </button>
      )}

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
