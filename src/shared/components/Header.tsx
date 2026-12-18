import React, { useEffect, useId, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { HeaderNavigation, type NavId } from './HeaderNavigation'

import { COMPANY, EMPLOYEE, type Employee } from '../data/mock'
import { useNow, formatClock } from '../lib/time'

export function Header({ menu, employee = EMPLOYEE, onSignOut, active, onNavigate }: { menu: string; employee?: Employee; onSignOut?: () => void; active?: NavId; onNavigate?: (id: NavId) => void }) {
  const now = useNow()
  const reduced = useReducedMotion()
  const pillId = useId()
  const [pending, setPending] = useState<NavId | null>(null)
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const current = pending ?? active

  useEffect(() => {
    setPending(null)
  }, [active])

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) clearTimeout(navTimerRef.current)
    }
  }, [])

  const handleSwitch = (id: 'production' | 'quality') => {
    if (current === id || !onNavigate) return
    if (navTimerRef.current !== null) clearTimeout(navTimerRef.current)
    if (reduced) {
      onNavigate(id)
      return
    }
    setPending(id)
    navTimerRef.current = setTimeout(() => {
      navTimerRef.current = null
      onNavigate(id)
      setPending(null)
    }, 150)
  }

  const date = now.toLocaleDateString('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  })
  return (
    <header className="relative z-20 grid min-h-14 shrink-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 bg-chrome pt-[env(safe-area-inset-top)] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))] text-white sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1rem,env(safe-area-inset-right))] lg:pl-[max(1.25rem,env(safe-area-inset-left))] lg:pr-[max(1.25rem,env(safe-area-inset-right))]">
      <div className="flex min-w-0 items-center gap-2.5">
        <img src="/anims-logo.jpg" alt="ANIMS SFDAS" className="size-8 shrink-0 rounded-lg bg-white object-contain p-0.5" />
        <div className="min-w-0 leading-tight">
          <div className="text-balance text-[13px] font-bold sm:max-[820px]:text-[12px] min-[900px]:text-[15px] lg:text-[16px]">
            <span className="hidden sm:inline">{COMPANY}</span>
            <span className="sm:hidden">ANIMS SFDAS</span>
          </div>
          <div className="mt-0.5 hidden text-[10px] font-medium sm:block">ANIMS SFDAS - Shop Floor Digital Automation Systems</div>
        </div>
      </div>

      {onNavigate && (active === 'production' || active === 'quality') && (
        <div
          role="group"
          aria-label="Switch module"
          className="relative flex h-10 items-center rounded-full border border-white/15 bg-white/10 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.28)] backdrop-blur-md"
        >
          {(['production', 'quality'] as const).map(id => {
            const selected = current === id
            return (
              <motion.button
                key={id}
                type="button"
                aria-pressed={selected}
                whileTap={reduced ? undefined : { scale: 0.96 }}
                onClick={() => handleSwitch(id)}
                className={`relative isolate flex h-8 items-center justify-center rounded-full px-3.5 text-[13px] font-bold transition-colors duration-200 focus-visible:outline-white lg:px-4.5 lg:text-[14.5px] ${
                  selected ? 'text-white' : 'text-white/70 hover:text-white'
                }`}
              >
                {selected && (
                  <motion.span
                    layoutId={pillId}
                    aria-hidden="true"
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }
                    }
                    className="absolute inset-0 -z-10 rounded-full bg-accent shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_2px_8px_rgba(221,83,9,0.45)]"
                  />
                )}
                {id === 'production' ? 'Production' : 'Quality'}
              </motion.button>
            )
          })}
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
