import React from 'react'
import { HeaderNavigation, type NavId } from './HeaderNavigation'

import { COMPANY, EMPLOYEE, type Employee } from '../data/mock'
import { useNow, formatClock } from '../lib/time'

export function Header({ menu, employee = EMPLOYEE, onSignOut, active, onNavigate }: { menu: string; employee?: Employee; onSignOut?: () => void; active?: NavId; onNavigate?: (id: NavId) => void }) {
  const now = useNow()
  const date = now.toLocaleDateString('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  })
  return (
    <header className="relative z-20 grid h-14 shrink-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 bg-chrome pl-3 pr-1 text-white sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:px-4 lg:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <img src="/anims-logo.jpg" alt="ANIMS BMS" className="size-8 shrink-0 rounded-lg bg-white object-contain p-0.5" />
        <div className="min-w-0 leading-tight">
          <div className="text-balance text-[13px] font-bold sm:max-[820px]:text-[12px] min-[900px]:text-[15px] lg:text-[16px]">
            <span className="hidden sm:inline">{COMPANY}</span>
            <span className="sm:hidden">ANIMS BMS</span>
          </div>
          <div className="mt-0.5 hidden text-[10px] font-medium sm:block">ANIMS BMS - Manufacturing Management</div>
        </div>
      </div>

      {onNavigate && (active === 'production' || active === 'quality') && (
        <div role="group" aria-label="Switch module" className="flex h-10 items-center rounded-xl bg-white/10 px-1">
          {(['production', 'quality'] as const).map(id => (
            <button
              key={id}
              type="button"
              aria-pressed={active === id}
              onClick={() => { if (active !== id) onNavigate(id) }}
              className="flex h-11 items-center rounded-lg focus-visible:outline-white"
            >
              <span className={`flex h-8 items-center justify-center rounded-lg px-2.5 text-[13px] font-bold lg:px-4 lg:text-[15px] ${
                active === id ? 'bg-accent' : 'hover:bg-white/10'
              }`}>
                {id === 'production' ? 'Production' : 'Quality'}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="col-start-3 flex min-w-0 items-center justify-end gap-2 min-[820px]:gap-3 lg:gap-4">
        <div className="hidden shrink-0 text-right leading-tight tabular-nums md:block">
          <div className="text-[13px] font-bold">{formatClock(now)}</div>
          <div className="text-[11px]">{date}</div>
        </div>
        <div className="hidden min-w-0 leading-tight min-[520px]:block md:border-l md:border-white/65 md:pl-2 min-[820px]:pl-3 lg:pl-4">
          <div className="truncate text-[12px] font-semibold">{employee.name}</div>
          <div className="truncate text-[11px]">{employee.designation}</div>
        </div>
        {onNavigate && <HeaderNavigation active={active} onNavigate={onNavigate} />}
        {onSignOut && <button type="button" className="px-2 text-sm text-white" onClick={onSignOut}>Sign out</button>}
      </div>
    </header>
  )
}
