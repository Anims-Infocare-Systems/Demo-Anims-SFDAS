import { useEffect, useState } from 'react'

const BLUE_THEME_KEY = 'anims-bms.blueTheme'
const KEYBOARD_STORAGE_KEY = 'anims-bms.virtualKeyboard'
const KEYPAD_STORAGE_KEY = 'anims-bms.numericKeypad'
const FULLSCREEN_STORAGE_KEY = 'anims-bms.fullscreen'

type Theme = 'default' | 'blue'

type SettingsState = {
  theme: Theme
  virtualKeyboard: boolean
  numericKeypad: boolean
  pinLogin: boolean
  fullscreen: boolean
  fullscreenSupported: boolean
  modalOpen: boolean
}

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
}

function readFlag(key: string, fallback = false): boolean {
  try {
    const value = localStorage.getItem(key)
    if (value === null) return fallback
    return value === 'true'
  } catch {
    return fallback
  }
}

// Keep the existing Blue Theme preference compatible with saved sessions.
function readTheme(): Theme {
  try {
    const value = localStorage.getItem(BLUE_THEME_KEY)
    return value === 'midnight' || value === 'true' ? 'blue' : 'default'
  } catch {
    return 'default'
  }
}

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null
  const doc = document as FullscreenDocument
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}

function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false
  const root = document.documentElement as FullscreenElement
  return Boolean(root.requestFullscreen || root.webkitRequestFullscreen)
}

export async function requestAppFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined' || getFullscreenElement()) return Boolean(getFullscreenElement())
  const root = document.documentElement as FullscreenElement
  try {
    if (root.requestFullscreen) {
      await root.requestFullscreen()
      return true
    }
    if (root.webkitRequestFullscreen) {
      await root.webkitRequestFullscreen()
      return true
    }
  } catch {
    // Browsers may block requestFullscreen outside a user gesture.
  }
  return false
}

export async function exitAppFullscreen(): Promise<void> {
  if (typeof document === 'undefined' || !getFullscreenElement()) return
  const doc = document as FullscreenDocument
  try {
    if (document.exitFullscreen) await document.exitFullscreen()
    else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen()
  } catch {
    // Ignore exit errors if document is no longer active.
  }
}

let state: SettingsState = {
  theme: readTheme(),
  virtualKeyboard: readFlag(KEYBOARD_STORAGE_KEY),
  numericKeypad: readFlag(KEYPAD_STORAGE_KEY),
  // Password mode is temporary. Each fresh app load starts with PIN login.
  pinLogin: true,
  fullscreen: Boolean(getFullscreenElement()),
  fullscreenSupported: isFullscreenSupported(),
  modalOpen: false,
}

const listeners = new Set<(s: SettingsState) => void>()

function emit(next: SettingsState) {
  state = next
  listeners.forEach((fn) => fn(next))
}

function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'default') root.removeAttribute('data-blue-theme')
  else root.setAttribute('data-blue-theme', theme)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'blue' ? '#011E3D' : '#1A1A1A')
}

applyTheme(state.theme)

let fullscreenInitialized = false

export function initDefaultFullscreen(): void {
  if (fullscreenInitialized || typeof window === 'undefined' || typeof document === 'undefined') return
  fullscreenInitialized = true

  const syncFullscreen = () => {
    emit({ ...state, fullscreen: Boolean(getFullscreenElement()) })
  }

  document.addEventListener('fullscreenchange', syncFullscreen)
  document.addEventListener('webkitfullscreenchange', syncFullscreen)

  if (!readFlag(FULLSCREEN_STORAGE_KEY, true) || !isFullscreenSupported() || getFullscreenElement()) {
    return
  }

  // Attempt immediately (succeeds in permissive/kiosk environments), then fall back
  // to the first user gesture so standard browsers enter fullscreen automatically.
  void requestAppFullscreen().then((entered) => {
    if (entered || getFullscreenElement()) return

    const onFirstGesture = () => {
      window.removeEventListener('click', onFirstGesture, true)
      window.removeEventListener('keydown', onFirstGesture, true)
      if (readFlag(FULLSCREEN_STORAGE_KEY, true)) {
        void requestAppFullscreen()
      }
    }

    window.addEventListener('click', onFirstGesture, { capture: true, once: true })
    window.addEventListener('keydown', onFirstGesture, { capture: true, once: true })
  })
}

// The tablet preview and its embedded application share the same preference.
window.addEventListener('storage', (event) => {
  if (event.key !== BLUE_THEME_KEY && event.key !== null) return
  const theme = readTheme()
  applyTheme(theme)
  emit({ ...state, theme })
})

export function setTheme(theme: Theme) {
  applyTheme(theme)
  try {
    localStorage.setItem(BLUE_THEME_KEY, String(theme === 'blue'))
  } catch {
    // Keep the theme active for this session when storage is unavailable.
  }
  emit({ ...state, theme })
}

export function setVirtualKeyboardEnabled(enabled: boolean) {
  try {
    localStorage.setItem(KEYBOARD_STORAGE_KEY, String(enabled))
  } catch {
    // Ignore storage errors in restricted environments
  }
  emit({ ...state, virtualKeyboard: enabled })
}

export function setNumericKeypadEnabled(enabled: boolean) {
  try {
    localStorage.setItem(KEYPAD_STORAGE_KEY, String(enabled))
  } catch {
    // Ignore storage errors in restricted environments
  }
  emit({ ...state, numericKeypad: enabled })
}

export function setPinLoginEnabled(enabled: boolean) {
  emit({ ...state, pinLogin: enabled })
}

export async function setFullscreenEnabled(enabled: boolean) {
  try {
    localStorage.setItem(FULLSCREEN_STORAGE_KEY, String(enabled))
  } catch {
    // Ignore storage errors in restricted environments
  }
  if (enabled) await requestAppFullscreen()
  else await exitAppFullscreen()
  emit({ ...state, fullscreen: Boolean(getFullscreenElement()) })
}

export function openSettingsModal() {
  emit({ ...state, modalOpen: true })
}

export function closeSettingsModal() {
  emit({ ...state, modalOpen: false })
}

export function useSettings() {
  const [snap, setSnap] = useState<SettingsState>(state)
  useEffect(() => {
    listeners.add(setSnap)
    return () => {
      listeners.delete(setSnap)
    }
  }, [])
  return snap
}
