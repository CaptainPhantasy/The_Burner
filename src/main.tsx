import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { registerSW } from 'virtual:pwa-register'

// Register service worker with update handling
registerSW({
  immediate: true,
  onRegistered(registration) {
    console.log('Service Worker registered:', registration)

    // Check for updates every hour
    if (registration) {
      setInterval(() => {
        registration.update()
      }, 60 * 60 * 1000)
    }
  },
  onRegisterError(error) {
    console.error('Service Worker registration error:', error)
  },
  onUpdate(registration) {
    if (registration?.waiting) {
      // Dispatch custom event for the app to handle
      window.dispatchEvent(new CustomEvent('sw-update', {
        detail: registration.waiting
      }))
    }
  },
  onReady(registration) {
    console.log('Service Worker is ready:', registration)
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
