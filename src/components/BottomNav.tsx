/**
 * Bottom Navigation Bar Component
 * Mobile-friendly unified bottom control center with action bar and navigation
 * Auto-hides after inactivity in chat mode
 */

interface NavItem {
  id: string
  label: string
}

interface BottomNavProps {
  activeTab: string
  onTabChange: (tab: string) => void
  isConnected: boolean
  onNewChat?: () => void
  input?: string
  onInputChange?: (value: string) => void
  onSend?: () => void
  onVoiceStart?: () => void
  isListening?: boolean
  isVoiceSupported?: boolean
  streaming?: boolean
  onCancel?: () => void
  visible?: boolean
  onShowNav?: () => void
}

const NAV_ITEMS: NavItem[] = [
  { id: 'chat', label: 'Chat' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'browork', label: 'Browork' },
  { id: 'terminal', label: 'Term' },
  { id: 'actions', label: 'Actions' },
  { id: 'settings', label: 'Settings' },
]

export function BottomNav({
  activeTab,
  onTabChange,
  isConnected,
  onNewChat,
  input = '',
  onInputChange,
  onSend,
  onVoiceStart,
  isListening = false,
  isVoiceSupported = false,
  streaming = false,
  onCancel,
  visible = true,
  onShowNav,
}: BottomNavProps) {
  return (
    <div 
      className="bottom-control-center"
      style={{
        transform: visible ? 'translateY(0)' : 'translateY(100%)',
        transition: 'transform 0.3s ease',
      }}
      onTouchStart={onShowNav}
      onClick={onShowNav}
    >
      {activeTab === 'chat' && (
        <div className="action-bar">
          {isVoiceSupported && (
            <button
              onClick={onVoiceStart}
              disabled={!isConnected || streaming}
              className="mic-button"
              aria-label={isListening ? 'Stop recording' : 'Start voice input'}
            >
              {isListening ? '🛑' : '🎤'}
            </button>
          )}

          <input
            type="text"
            value={input}
            onChange={(e) => onInputChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                onSend?.()
              }
            }}
            placeholder=">>>>>>>>>>>>"
            disabled={!isConnected || streaming}
            className="chat-input"
          />

          {streaming ? (
            <button
              onClick={onCancel}
              className="action-button stop-button"
            >
              ■
            </button>
          ) : (
            <button
              onClick={onNewChat}
              disabled={!isConnected}
              className="action-button add-button"
            >
              +
            </button>
          )}
        </div>
      )}

      <nav className="bottom-nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            onClick={() => onTabChange(item.id)}
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
