import { useCallback } from 'react'

interface ServiceWorkerUpdateBannerProps {
  onApplyUpdate: () => void
  onDismiss: () => void
}

export function ServiceWorkerUpdateBanner({
  onApplyUpdate,
  onDismiss
}: ServiceWorkerUpdateBannerProps) {
  // Memoize handlers to prevent unnecessary re-renders
  const handleApply = useCallback(() => onApplyUpdate(), [onApplyUpdate])
  const handleDismiss = useCallback(() => onDismiss(), [onDismiss])

  return (
    <div
      className="sw-update-banner"
      role="alert"
      aria-live="polite"
    >
      <span className="sw-update-text">A new version is available</span>
      <div className="sw-update-actions">
        <button
          onClick={handleApply}
          className="btn-sw-update"
          aria-label="Update to latest version"
        >
          Update Now
        </button>
        <button
          onClick={handleDismiss}
          className="btn-sw-dismiss"
          aria-label="Dismiss update notification"
        >
          Dismiss
        </button>
      </div>
    </div>
  )
}
