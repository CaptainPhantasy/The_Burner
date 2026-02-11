/**
 * Get the application version from package.json
 * This is imported at build time by Vite
 */
export const APP_VERSION = '__APP_VERSION__'

/**
 * Format the version for display
 */
export function formatVersion(version: string): string {
  if (version.startsWith('__')) {
    // Fallback during development
    return '1.0.0-dev'
  }
  return version
}
