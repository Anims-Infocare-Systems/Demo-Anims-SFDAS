import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'

import { showToast } from '../components/Toast'
import { initDefaultFullscreen } from './settings'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

type PwaSnapshot = {
  canInstall: boolean
  isStandalone: boolean
}

let snapshot: PwaSnapshot = {
  canInstall: false,
  isStandalone: checkStandalone(),
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let initialized = false
const listeners = new Set<(s: PwaSnapshot) => void>()

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    nav.standalone === true
  )
}

function emit(patch: Partial<PwaSnapshot>) {
  snapshot = { ...snapshot, ...patch }
  listeners.forEach((fn) => fn(snapshot))
}

export function initPwa(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  initDefaultFullscreen()

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    emit({ canInstall: true, isStandalone: checkStandalone() })
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    emit({ canInstall: false, isStandalone: true })
    showToast('Anims SFDAS installed as an app.')
  })

  const mq = window.matchMedia('(display-mode: standalone)')
  mq.addEventListener?.('change', () => {
    emit({ isStandalone: checkStandalone() })
  })

  try {
    registerSW({ immediate: true })
  } catch {
    // SW registration is skipped in unsupported/non-secure contexts
  }
}

export async function promptPwaInstall(): Promise<boolean> {
  if (!deferredPrompt) return false
  await deferredPrompt.prompt()
  const { outcome } = await deferredPrompt.userChoice
  if (outcome === 'accepted') {
    deferredPrompt = null
    emit({ canInstall: false })
    return true
  }
  return false
}

export function usePwaStatus(): PwaSnapshot {
  const [state, setState] = useState<PwaSnapshot>(snapshot)
  useEffect(() => {
    initPwa()
    listeners.add(setState)
    return () => {
      listeners.delete(setState)
    }
  }, [])
  return state
}
