import React from 'react'

import { Header } from './Header'
import { QualityVisit, type NavId } from './HeaderNavigation'
import type { Employee } from '../data/mock'
import { GlobalNumericKeypad } from './GlobalNumericKeypad'
import { GlobalVirtualKeyboard } from './GlobalVirtualKeyboard'
import { ToastViewport } from './Toast'
import { useNativeViewportShift, useOverlayShift } from '../lib/inputOverlay'

/** Header across the top, workspace fills the rest. Never scrolls as a page. */
export function TabletAppShell({
  menu,
  active,
  employee,
  onNavigate,
  children,
}: {
  menu: string
  active: NavId
  employee?: Employee
  onNavigate?: (id: NavId) => void
  children: React.ReactNode
}) {
  const { target, shiftY } = useOverlayShift()
  const paused = React.useContext(QualityVisit) && active === 'production'
  useNativeViewportShift()

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden industrial-background">
      <Header menu={menu} active={active} employee={employee} onNavigate={onNavigate} />
      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div
          className="flex min-h-0 min-w-0 flex-1 flex-col transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
          style={target === 'main' && shiftY !== 0 ? { transform: `translateY(${shiftY}px)` } : undefined}
        >
          {children}
        </div>
      </main>
      {!paused && <>
        <ToastViewport />
        <GlobalVirtualKeyboard />
        <GlobalNumericKeypad />
      </>}
    </div>
  )
}




