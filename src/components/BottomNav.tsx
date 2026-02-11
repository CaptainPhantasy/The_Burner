/**
 * Bottom Navigation Bar Component
 * Mobile-friendly tab navigation
 */

interface NavItem {
  id: string
  label: string
  icon: string
}

interface BottomNavProps {
  activeTab: string
  onTabChange: (tab: string) => void
  isConnected: boolean
  onNewChat?: () => void
}

const NAV_ITEMS: NavItem[] = [
  { id: 'chat', label: 'Chat', icon: '💬' },
  { id: 'sessions', label: 'Sessions', icon: '📋' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
]

export function BottomNav({ activeTab, onTabChange, isConnected, onNewChat }: BottomNavProps) {
  return (
    <>
      {/* Floating Action Button for New Chat */}
      {activeTab === 'chat' && onNewChat && (
        <button
          onClick={onNewChat}
          className="fab-new-chat"
          style={{
            position: 'fixed',
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5rem)',
            right: '1rem',
            width: '3.5rem',
            height: '3.5rem',
            borderRadius: '50%',
            background: isConnected ? '#667eea' : '#9ca3af',
            color: 'white',
            border: 'none',
            cursor: isConnected ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.5rem',
            boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)',
            zIndex: 10,
          }}
          disabled={!isConnected}
          aria-label="New chat"
        >
          +
        </button>
      )}

      {/* Bottom Tab Bar */}
      <nav
        className="bottom-nav"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          borderTop: '1px solid #e5e7eb',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          display: 'flex',
          justifyContent: 'space-around',
          padding: '0.5rem 0',
          zIndex: 5,
        }}
      >
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            onClick={() => onTabChange(item.id)}
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.25rem',
              padding: '0.5rem 1rem',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: activeTab === item.id ? '#667eea' : '#6b7280',
              fontSize: '0.65rem',
              transition: 'color 0.2s',
            }}
            aria-label={item.label}
            aria-current={activeTab === item.id ? 'page' : undefined}
          >
            <span className="nav-icon" style={{ fontSize: '1.5rem' }}>
              {item.icon}
            </span>
            <span className="nav-label">{item.label}</span>
          </button>
        ))}
      </nav>
    </>
  )
}
