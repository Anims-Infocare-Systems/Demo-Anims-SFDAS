import React, { useEffect, useRef } from 'react'
import { LogOut, Menu, Settings } from 'lucide-react'

import { openSettingsModal } from '../lib/settings'
import { SettingsModal } from './SettingsModal'

export type NavId = 'production' | 'quality' | 'logout'
// A temporary inspector session keeps the operator's screen mounted underneath.
export const QualityVisit = React.createContext(false)

export function HeaderNavigation({
  active,
  onNavigate,
}: {
  active?: NavId
  onNavigate: (id: NavId) => void
}) {
  const visiting = React.useContext(QualityVisit)
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) ref.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  if (visiting && active === 'production') return null
  return (
    <>
      <details ref={ref} className="relative shrink-0" onKeyDown={event => {
        if (event.key === 'Escape' && ref.current?.open) {
          ref.current.open = false
          ref.current.querySelector('summary')?.focus()
        }
      }}>
        <summary aria-label="Navigation" className="group flex size-11 cursor-pointer list-none items-center justify-center rounded-lg focus-visible:outline-white [&::-webkit-details-marker]:hidden">
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent group-hover:bg-accent-hover">
            <Menu size={20} />
          </span>
        </summary>
        <nav aria-label="Application navigation" className="absolute right-0 top-full z-50 w-40 rounded-xl border border-line bg-surface p-1 text-ink shadow-lg">
          <button type="button"
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3.5 text-left text-sm font-semibold hover:bg-surface-2 focus-visible:bg-surface-2"
            onClick={() => { if (ref.current) ref.current.open=false; openSettingsModal() }}>
            <Settings className="size-4 shrink-0 text-ink-2" aria-hidden="true" />
            Settings
          </button>
          <button type="button"
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3.5 text-left text-sm font-semibold text-rej hover:bg-rej-soft focus-visible:bg-rej-soft"
            onClick={() => { if (ref.current) ref.current.open=false; onNavigate('logout') }}>
            <LogOut className="size-4 shrink-0 text-rej" aria-hidden="true" />
            Logout
          </button>
        </nav>
      </details>
      <SettingsModal />
    </>
  )
}
