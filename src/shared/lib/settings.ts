import { useEffect, useState } from 'react'

const KEYBOARD_STORAGE_KEY = 'anims-bms.virtualKeyboard'
const KEYPAD_STORAGE_KEY = 'anims-bms.numericKeypad'
const PIN_LOGIN_STORAGE_KEY = 'anims-bms.pinLogin'

type SettingsState = {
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

let state: SettingsState = {
  virtualKeyboard: readFlag(KEYBOARD_STORAGE_KEY),
  numericKeypad: readFlag(KEYPAD_STORAGE_KEY),
  pinLogin: readFlag(PIN_LOGIN_STORAGE_KEY),
  modalOpen: false,
}

const listeners = new Set<(s: SettingsState) => void>()

function emit(next: SettingsState) {
  state = next
  listeners.forEach((fn) => fn(next))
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
  try {
    localStorage.setItem(PIN_LOGIN_STORAGE_KEY, String(enabled))
  } catch {
    // Ignore storage errors in restricted environments
  }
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
