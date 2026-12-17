import '../shared/lib/settings'
import React, { useState } from 'react'
import { format, subDays } from 'date-fns'
import { ArrowRight, CalendarDays, Clock } from 'lucide-react'

import { DateInput, Field, TimeInput } from '../shared/components/Field'
import { COMPANY, EMPLOYEE } from '../shared/data/mock'
import { useNow, todayISO } from '../shared/lib/time'

type Props = Partial<typeof args> & {
  employee?: typeof EMPLOYEE
  onContinue?: (date: string,time:string) => void
  onSignOut?: () => void
}

const valueStyle = 'flex h-12 items-center justify-between rounded-lg border border-line-strong px-4 text-base font-semibold tabular-nums'

export default function SessionConfirmation(props: Props) {
  const { employee=EMPLOYEE, allowDateSelection, onContinue, onSignOut } = { ...args, ...props }
  const now = useNow()
  const [date, setDate] = useState(() => allowDateSelection ? format(subDays(now, 1), 'yyyy-MM-dd') : todayISO())
  const clock = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })

  return (
    <main className="industrial-background flex min-h-screen items-center justify-center p-4 text-ink">
      <section aria-labelledby="session-title" className="w-full max-w-[536px] rounded-2xl bg-white shadow-[0_1px_3px_rgba(0,0,0,0.06),0_8px_24px_rgba(0,0,0,0.06)]">
        <header className="border-b border-line px-5 py-5 text-center">
          <h1 id="session-title" className="text-[23px] font-bold tracking-tight">Welcome, {employee.name.split(' ')[0]}</h1>
          <p className="mt-1 text-sm font-medium text-ink-3">Confirm these details before you start recording production.</p>
        </header>

        <div className="px-5 py-6 sm:px-7">
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-[14px]">
            <span className="font-semibold text-ink-2">Company</span>
            <span className="text-[13px] font-medium text-ink-3">Signed in with User ID {employee.id}</span>
          </div>
          <div className="overflow-hidden rounded-lg bg-readonly font-semibold">
            <p className="border-b border-line px-3.5 py-3">{COMPANY}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2 px-3.5 py-3 text-[15px]">
              <span>{employee.name}</span>
              <span className="rounded-md bg-white px-2.5 py-0.5 text-[13px] text-ink-2">{employee.id}</span>
              <span className="text-[16px] font-bold text-accent sm:ml-4 sm:border-l sm:border-line-strong sm:pl-6">{employee.designation}</span>
            </div>
          </div>

          <div className="mt-4 grid gap-4 min-[430px]:grid-cols-2">
            <Field label="Date">
              {allowDateSelection ? <DateInput pastOnly value={date} onChange={setDate} aria-label="Date" /> : (
                <span className={valueStyle}>{date.split('-').reverse().join(' / ')}<CalendarDays aria-hidden className="size-4 text-ink-3" /></span>
              )}
            </Field>
            <Field label="Time">
              <span className={valueStyle}>{clock.replace(':', ' : ')}<Clock aria-hidden className="size-4 text-ink-3" /></span>
            </Field>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-5 sm:px-7">
          <button onClick={onSignOut} className="min-h-11 rounded-lg px-2 text-sm font-semibold text-ink-2 hover:text-ink">Not you? Sign out</button>
          <button onClick={() => onContinue?.(date,clock)} className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-7 text-[15px] font-semibold text-white hover:brightness-95">Continue <ArrowRight aria-hidden className="size-5" /></button>
        </footer>
      </section>
    </main>
  )
}

export const args = { allowDateSelection: true }

export const argTypes = { allowDateSelection: { control: 'boolean' } }



