import React from 'react'

import { Header } from './Header'
import type { NavId } from './HeaderNavigation'
import { GlobalNumericKeypad } from './GlobalNumericKeypad'
import { GlobalVirtualKeyboard } from './GlobalVirtualKeyboard'
import { ToastViewport } from './Toast'

/** Header across the top, workspace fills the rest. Never scrolls as a page. */
export function TabletAppShell({
  menu,
  active,
  onNavigate,
  children,
}: {
  menu: string
  active: NavId
  onNavigate?: (id: NavId) => void
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden industrial-background">
      <Header menu={menu} active={active} onNavigate={onNavigate} />
      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col">{children}</main>
      <ToastViewport />
      <GlobalVirtualKeyboard />
      <GlobalNumericKeypad />
    </div>
  )
}




