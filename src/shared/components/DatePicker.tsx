import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  subDays,
} from 'date-fns'
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

import { formatISODate } from '../lib/time'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const
const POPOVER_WIDTH = 296
const ESTIMATED_POPOVER_HEIGHT = 328
const VIEWPORT_MARGIN = 12

function parseValidDate(iso?: string): Date | null {
  if (!iso) return null
  const parsed = parseISO(iso)
  return isValid(parsed) ? parsed : null
}

export type DateInputProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  defaultMonth?: string
  disabled?: boolean
  invalid?: boolean
  pastOnly?: boolean
  clearable?: boolean
  className?: string
  'aria-label'?: string
}

/** Custom date selector with calendar icon trigger and clean monthly calendar popover. */
export function DateInput({
  value,
  onChange,
  placeholder = 'Select date',
  defaultMonth,
  disabled,
  invalid,
  pastOnly = false,
  clearable,
  className,
  'aria-label': ariaLabel,
}: DateInputProps) {
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState<'Month' | 'Year' | null>(null)
  const menuTrigger = useRef<HTMLButtonElement | null>(null)
  const optionsRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!menu) return
    const current = optionsRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    current?.focus({ preventScroll: true })
    current?.scrollIntoView({ block: 'nearest' })
  }, [menu])
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const dialogId = useId()

  const selectedDate = useMemo(() => parseValidDate(value), [value])
  const [viewMonth, setViewMonth] = useState<Date>(() => selectedDate ?? parseValidDate(defaultMonth) ?? new Date())
  const [pos, setPos] = useState<{ top: number; left: number; openAbove: boolean }>({
    top: 0,
    left: 0,
    openAbove: false,
  })

  const openPopover = () => {
    if (disabled) return
    setMenu(null)
    setOpen((prev) => {
      const next = !prev
      if (next) {
        setViewMonth(selectedDate ?? parseValidDate(defaultMonth) ?? new Date())
      }
      return next
    })
  }

  const updatePos = () => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const popoverHeight = popoverRef.current?.offsetHeight || ESTIMATED_POPOVER_HEIGHT
    const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_MARGIN
    const spaceAbove = rect.top - VIEWPORT_MARGIN
    const openAbove = spaceBelow < popoverHeight && spaceAbove > spaceBelow

    const top = openAbove
      ? Math.max(VIEWPORT_MARGIN, rect.top - popoverHeight - 8)
      : Math.min(window.innerHeight - popoverHeight - VIEWPORT_MARGIN, rect.bottom + 8)

    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - POPOVER_WIDTH - VIEWPORT_MARGIN)
    const preferredLeft = rect.left + POPOVER_WIDTH <= window.innerWidth - VIEWPORT_MARGIN ? rect.left : rect.right - POPOVER_WIDTH
    const left = Math.max(VIEWPORT_MARGIN, Math.min(maxLeft, preferredLeft))

    setPos({ top, left, openAbove })
  }

  useLayoutEffect(() => {
    if (!open) return
    updatePos()
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    return () => {
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
    }
  }, [open, viewMonth])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (rootRef.current?.contains(target) || popoverRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menu) {
          setMenu(null)
          menuTrigger.current?.focus()
          return
        }
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, menu])

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [viewMonth])

  const latest = subDays(new Date(), 1)
  const latestMonth = startOfMonth(latest)
  const viewYear = viewMonth.getFullYear()
  const firstYear = Math.min(viewYear - 100, latest.getFullYear() - 100)
  const changeMonth = (year: number, month: number) => {
    const target = new Date(year, month, 1)
    setViewMonth(target > latestMonth ? latestMonth : target)
  }

  const handleSelectDay = (day: Date) => {
    if (pastOnly && day > subDays(new Date(), 1)) return
    onChange(format(day, 'yyyy-MM-dd'))
    setOpen(false)
    triggerRef.current?.focus()
  }

  const handleClear = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    onChange('')
    setOpen(false)
  }

  const displayText = selectedDate ? (pastOnly ? format(selectedDate, 'dd / MM / yyyy') : formatISODate(value)) : placeholder

  return (
    <div ref={rootRef} className={twMerge('relative min-w-0', className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        onClick={openPopover}
        className={twMerge(
          'flex h-12 short:h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg border bg-surface px-3.5 text-left text-[15px] outline-none transition-[border-color,box-shadow,background-color] duration-150',
          disabled ? 'cursor-not-allowed bg-readonly text-ink-3' : 'cursor-pointer hover:border-ink-3',
          invalid
            ? 'border-rej'
            : open
              ? 'border-[var(--blue-accent,#e38652)] shadow-[0_0_0_2px_var(--focus-tint,rgba(221,83,9,0.14))]'
              : 'border-line-strong',
        )}
      >
        {pastOnly && <Calendar aria-hidden className={twMerge('size-5', open ? 'text-accent' : 'text-ink-2')} />}
        <span
          className={twMerge(
            'min-w-0 flex-1 truncate',
            selectedDate ? 'font-semibold text-ink tabular-nums' : 'font-medium text-ink-3',
          )}
        >
          {displayText}
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {clearable && selectedDate && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear date"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClear}
              className="flex size-5 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <X className="size-3.5" />
            </span>
          )}
          {pastOnly ? <ChevronDown aria-hidden className={twMerge('size-4 text-ink-3', open && 'rotate-180')} /> : <Calendar className="size-4 text-ink-2" />}
        </span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={popoverRef}
                id={dialogId}
                role="dialog"
                aria-label="Choose date"
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: pos.openAbove ? 4 : -4, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: pos.openAbove ? 4 : -4, scale: 0.99, transition: { duration: 0.12 } }}
                transition={{ duration: reduced ? 0 : 0.16, ease: [0.23, 1, 0.32, 1] }}
                style={{
                  position: 'fixed',
                  top: pos.top,
                  left: pos.left,
                  width: POPOVER_WIDTH,
                }}
                className="z-50 select-none rounded-[20px] border border-black/[0.06] bg-surface p-4 shadow-[0_12px_32px_rgba(0,0,0,0.10)]"
              >
                {/* Month / Year header */}
                <div className="mb-3.5 flex items-center justify-between">
                  {pastOnly && (
                    <div className="mr-auto flex gap-2 text-sm font-semibold">
                      {(['Month', 'Year'] as const).map(kind => (
                        <button
                          key={kind}
                          type="button"
                          aria-label={kind}
                          aria-expanded={menu === kind}
                          onClick={event => {
                            menuTrigger.current = event.currentTarget
                            setMenu(menu === kind ? null : kind)
                          }}
                          className={twMerge(
                            'flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-sm font-semibold hover:border-accent focus-visible:outline-accent',
                            menu === kind && 'border-accent bg-accent-soft text-accent',
                          )}
                        >
                          {kind === 'Month' ? format(viewMonth, 'MMM') : viewYear}
                          <ChevronDown className={twMerge('size-3.5', menu === kind && 'rotate-180')} />
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => { setMenu(null); setViewMonth(m => subMonths(m, 1)) }}
                    className="disabled:opacity-30 flex size-9 items-center justify-center rounded-[10px] border border-black/[0.06] bg-surface text-ink shadow-[0_2px_6px_rgba(0,0,0,0.06)] transition-[background-color,transform] duration-150 hover:bg-surface-2 active:scale-95"
                  >
                    <ChevronLeft className="size-4 stroke-[2.2]" />
                  </button>

                  {!pastOnly && <span className="text-[15.5px] font-semibold tracking-[-0.01em] text-ink">
                    {format(viewMonth, 'MMMM yyyy')}
                  </span>}

                  <button
                    type="button"
                    aria-label="Next month"
                    disabled={pastOnly && startOfMonth(viewMonth) >= latestMonth}
                    onClick={() => { setMenu(null); setViewMonth(m => addMonths(m, 1)) }}
                    className="disabled:opacity-30 flex size-9 items-center justify-center rounded-[10px] border border-black/[0.06] bg-surface text-ink shadow-[0_2px_6px_rgba(0,0,0,0.06)] transition-[background-color,transform] duration-150 hover:bg-surface-2 active:scale-95"
                  >
                    <ChevronRight className="size-4 stroke-[2.2]" />
                  </button>
                </div>

                <div className="relative">
                {menu && (
                  <div ref={optionsRef} role="group" aria-label={menu} className="absolute inset-0 z-10 overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface p-2 shadow-sm [scrollbar-color:var(--color-accent)_transparent]">
                    <div className="grid grid-cols-3 gap-1.5">
                      {Array.from({ length: menu === 'Month' ? 12 : latest.getFullYear() - firstYear + 1 }, (_, index) => {
                        const year = menu === 'Year' ? latest.getFullYear() - index : viewYear
                        const month = menu === 'Month' ? index : viewMonth.getMonth()
                        const active = year === viewYear && month === viewMonth.getMonth()
                        return (
                          <button key={index} type="button" aria-pressed={active}
                            disabled={menu === 'Month' && new Date(year, month, 1) > latestMonth}
                            onClick={() => {
                              changeMonth(year, month)
                              setMenu(null)
                              menuTrigger.current?.focus()
                            }}
                            className={twMerge('h-10 rounded-lg text-sm font-semibold enabled:hover:bg-accent-soft focus-visible:outline-accent disabled:opacity-30',
                              active && 'bg-accent text-white enabled:hover:bg-accent')}
                          >
                            {menu === 'Month' ? format(new Date(year, month, 1), 'MMM') : year}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
                <div className={menu ? 'invisible' : undefined}>
                {/* Weekday header */}
                <div className="mb-1.5 grid grid-cols-7 text-center">
                  {WEEKDAYS.map((day) => (
                    <div key={day} className="py-1 text-[13px] font-medium text-[color:var(--blue-ink-3,#8e8e93)]">
                      {day}
                    </div>
                  ))}
                </div>

                {/* Day grid */}
                <div className="grid grid-cols-7 gap-y-1">
                  {days.map((day) => {
                    const inMonth = isSameMonth(day, viewMonth)
                    const isSelected = selectedDate ? isSameDay(day, selectedDate) : false
                    const today = isToday(day)

                    return (
                      <button
                        key={day.toISOString()}
                        type="button"
                        aria-label={format(day, 'd MMMM yyyy')}
                        disabled={pastOnly && day > latest}
                        aria-pressed={isSelected}
                        onClick={() => handleSelectDay(day)}
                        className={twMerge(
                          'mx-auto flex size-9 items-center justify-center rounded-[10px] text-[14.5px] tabular-nums transition-[background-color,color,border-color,box-shadow,transform] duration-120',
                          pastOnly && 'rounded-full focus-visible:outline-accent enabled:hover:ring-1 enabled:hover:ring-accent disabled:opacity-30',
                          pastOnly && isSelected ? 'bg-accent font-semibold text-white' : isSelected
                            ? 'border-[1.5px] border-[var(--blue-line-strong,#9fd3fb)] bg-surface font-semibold text-[color:var(--blue-accent-hover,#1d9bf0)] shadow-[0_0_0_1px_rgba(29,155,240,0.08),0_2px_6px_rgba(29,155,240,0.12)]'
                            : !inMonth
                              ? 'font-medium text-[color:var(--blue-ink-3,#9ca3af)] hover:bg-surface-2/80 hover:text-ink-2 active:scale-95'
                              : today
                                ? 'bg-surface-2/80 font-semibold text-ink hover:bg-surface-2 active:scale-95'
                                : 'font-medium text-ink hover:bg-surface-2 active:scale-95',
                        )}
                      >
                        {format(day, 'd')}
                      </button>
                    )
                  })}
                </div>
                </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  )
}
