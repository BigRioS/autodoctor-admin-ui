import { useSyncExternalStore } from 'react'

export type Session = {
  accessToken: string
  refreshToken: string
  adminId: number
  fullName: string
}

const STORAGE_KEY = 'autodoctor.session'
const REFRESH_MARGIN_MS = 30_000

// Kept in localStorage so a reload keeps the admin signed in.
// TODO(security): move the refresh token to an httpOnly cookie before production.
let current: Session | null = read()
const listeners = new Set<() => void>()

function read(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

function emit() {
  listeners.forEach((listener) => listener())
}

export function getSession() {
  return current
}

export function setSession(session: Session) {
  current = session
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  emit()
}

export function clearSession() {
  current = null
  localStorage.removeItem(STORAGE_KEY)
  emit()
}

export function useSession() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}

function expiresSoon(token: string) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload.exp * 1000 - Date.now() < REFRESH_MARGIN_MS
  } catch {
    return true
  }
}

let refreshing: Promise<string | null> | null = null

/** Returns a valid access token, refreshing it first when it is about to expire. */
export async function getAccessToken(): Promise<string | null> {
  const session = current
  if (!session) return null
  if (!expiresSoon(session.accessToken)) return session.accessToken

  refreshing ??= refresh(session).finally(() => {
    refreshing = null
  })
  return refreshing
}

async function refresh(session: Session): Promise<string | null> {
  const response = await fetch(`${import.meta.env.VITE_API_URL ?? ''}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessToken: session.accessToken, refreshToken: session.refreshToken }),
  })
  if (!response.ok) {
    clearSession()
    return null
  }

  const { token } = await response.json()
  setSession({ ...session, accessToken: token.accessToken, refreshToken: token.refreshToken })
  return token.accessToken
}
