import { useEffect, useState } from 'react'

const BLUE_THEME_KEY = 'anims-bms.blueTheme'
const KEYBOARD_STORAGE_KEY = 'anims-bms.virtualKeyboard'
const KEYPAD_STORAGE_KEY = 'anims-bms.numericKeypad'

type Theme = 'default' | 'blue'

type SettingsState = {
  theme: Theme
  virtualKeyboard: boolean
  numericKeypad: boolean
  pinLogin: boolean
  modalOpen: boolean
}

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true'
  } catch {
    return false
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

let state: SettingsState = {
  theme: readTheme(),
  virtualKeyboard: readFlag(KEYBOARD_STORAGE_KEY),
  numericKeypad: readFlag(KEYPAD_STORAGE_KEY),
  // Password mode is temporary. Each fresh app load starts with PIN login.
  pinLogin: true,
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
