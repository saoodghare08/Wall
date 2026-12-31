'use client'

import { createContext, useContext, useEffect, useCallback, useSyncExternalStore } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

interface ThemeContextValue {
  theme: ThemePreference
  resolvedTheme: ResolvedTheme
  setTheme: (next: ThemePreference) => void
  toggleTheme: () => void
}

const STORAGE_KEY = 'wall-theme'
const THEME_CHANGE_EVENT = 'wall-theme-change'

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'system',
  resolvedTheme: 'light',
  setTheme: () => undefined,
  toggleTheme: () => undefined,
})

function readStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system'
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw
    }
  } catch {
    // ignore storage errors
  }
  return 'system'
}

function readSystemIsDark(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function resolveEffectiveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'dark') return 'dark'
  if (pref === 'light') return 'light'
  return readSystemIsDark() ? 'dark' : 'light'
}

function subscribeThemeStore(onStoreChange: () => void) {
  if (typeof window === 'undefined') return () => undefined
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  window.addEventListener('storage', onStoreChange)
  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange)
  media.addEventListener('change', onStoreChange)
  return () => {
    window.removeEventListener('storage', onStoreChange)
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange)
    media.removeEventListener('change', onStoreChange)
  }
}

export function applyDomTheme(resolved: ResolvedTheme) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const isDark = resolved === 'dark'
  root.classList.toggle('dark', isDark)
  root.setAttribute('data-theme', resolved)
  root.style.colorScheme = resolved
  const metaTags = document.querySelectorAll('meta[name="theme-color"]')
  metaTags.forEach((meta) => {
    meta.setAttribute('content', isDark ? '#090D16' : '#F4F6FA')
  })
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore<ThemePreference>(
    subscribeThemeStore,
    readStoredPreference,
    () => 'system'
  )

  const systemIsDark = useSyncExternalStore<boolean>(
    subscribeThemeStore,
    readSystemIsDark,
    () => false
  )

  const resolvedTheme: ResolvedTheme =
    theme === 'dark' || (theme === 'system' && systemIsDark) ? 'dark' : 'light'

  useEffect(() => {
    applyDomTheme(resolvedTheme)
  }, [resolvedTheme])

  const setTheme = useCallback((next: ThemePreference) => {
    const effective = resolveEffectiveTheme(next)
    applyDomTheme(effective)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
  }, [])

  const toggleTheme = useCallback(() => {
    const domIsDark =
      typeof document !== 'undefined'
        ? document.documentElement.classList.contains('dark') ||
          document.documentElement.getAttribute('data-theme') === 'dark'
        : resolvedTheme === 'dark'
    const next: ResolvedTheme = domIsDark ? 'light' : 'dark'
    setTheme(next)
  }, [resolvedTheme, setTheme])

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
