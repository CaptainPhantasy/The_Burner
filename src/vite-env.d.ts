/// <reference types="vite/client" />

declare module 'virtual:pwa-register' {
  export interface RegisterSWOptions {
    immediate?: boolean
    onRegistered?(registration: ServiceWorkerRegistration | undefined): void
    onRegisterError?(error: Error): void
    onUpdate?(registration: ServiceWorkerRegistration): void
    onReady?(registration: ServiceWorkerRegistration): void
  }

  export function registerSW(options?: RegisterSWOptions): (
    reloadPage?: boolean
  ) => Promise<void>
}

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_FLOYD_WS_URL?: string
  readonly VITE_FLOYD_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
  readonly env: {
    __APP_VERSION__?: string
    __APP_BUILD_DATE__?: string
  }
}
