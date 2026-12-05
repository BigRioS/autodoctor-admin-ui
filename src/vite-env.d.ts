/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API origin for builds served from another domain; empty means same origin (dev proxy). */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
