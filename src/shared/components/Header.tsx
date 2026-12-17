import React from 'react'
import { HeaderNavigation, type NavId } from './HeaderNavigation'
import { User } from 'lucide-react'

import { Logo } from './Logo'
import { COMPANY, EMPLOYEE, type Employee } from '../data/mock'
import { useNow, formatLongDate, formatClock } from '../lib/time'

export function Header({ menu, employee = EMPLOYEE, onSignOut, active, onNavigate }: { menu: string; employee?: Employee; onSignOut?: () => void; active?: NavId; onNavigate?: (id: NavId) => void }) {
  const now = useNow()
  return (
    <header className="relative z-20 grid h-16 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 bg-chrome px-5 text-white short:h-14 short:px-4">
      <Logo tone="light" />

      <div className="hidden min-w-0 max-w-[460px] justify-self-center truncate text-center text-[17px] font-bold tracking-tight sm:block short:text-[16px]">{COMPANY}</div>

      <div className="flex min-w-0 items-center justify-end gap-4">
        <div className="hidden text-right leading-tight sm:block">
          <div className="text-[15px] font-bold tabular-nums">{formatClock(now)}</div>
          <div className="whitespace-nowrap text-[12px] font-medium text-white/60">{formatLongDate(now)}</div>
        </div>
        <div className="hidden h-8 w-px bg-white/15 sm:block" />
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10">
            <User className="size-[18px]" />
          </div>
          <div className="hidden min-w-0 leading-tight md:block">
            <div className="truncate text-[14px] font-semibold">{employee.name}</div>
            <div className="truncate text-[12px] font-medium text-white/60">{employee.designation}</div>
          </div>
        </div>
        {onNavigate && <HeaderNavigation active={active} employee={employee} onNavigate={onNavigate} />}
        {onSignOut && <button type="button" className="px-2 text-sm text-white" onClick={onSignOut}>Sign out</button>}
      </div>
    </header>
  )
}



