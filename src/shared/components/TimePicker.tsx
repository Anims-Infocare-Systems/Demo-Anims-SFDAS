import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Clock } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

const HOURS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'] as const
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))
const POPOVER_WIDTH = 420
const ESTIMATED_POPOVER_HEIGHT = 480
const VIEWPORT_MARGIN = 12

type Period = 'AM' | 'PM'

type TimeParts = {
  hour: string
  minute: string
  period: Period
}

function parse24To12(hhmm?: string): TimeParts | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null
  const [h24, m] = hhmm.split(':').map(Number)
  if (h24 < 0 || h24 > 23 || m < 0 || m > 59) return null
  const period: Period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return {
    hour: String(h12).padStart(2, '0'),
    minute: String(m).padStart(2, '0'),
    period,
  }
}

function format12To24(hour: string, minute: string, period: Period): string {
  const h12 = Number(hour)
  const h24 = period === 'AM' ? (h12 === 12 ? 0 : h12) : h12 === 12 ? 12 : h12 + 12
  return `${String(h24).padStart(2, '0')}:${minute}`
}

function defaultDraft(): TimeParts {
  const now = new Date()
  const h24 = now.getHours()
  const period: Period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return {
    hour: String(h12).padStart(2, '0'),
    minute: String(now.getMinutes()).padStart(2, '0'),
    period,
  }
}

export type TimeInputProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  className?: string
  'aria-label'?: string
}

/** Custom time selector with clock icon trigger and 12-hour grid popover. */
export function TimeInput({
  value,
  onChange,
  placeholder = '--:-- --',
  disabled,
  invalid,
  className,
  'aria-label': ariaLabel,
}: TimeInputProps) {
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const dialogId = useId()

  const parsed = useMemo(() => parse24To12(value), [value])
  const [draft, setDraft] = useState<TimeParts>(() => parsed ?? defaultDraft())
  const [pos, setPos] = useState<{ top: number; left: number; openAbove: boolean }>({
    top: 0,
    left: 0,
    openAbove: false,
  })

  const togglePopover = () => {
    if (disabled) return
    setOpen((prev) => {
      const next = !prev
      if (next) {
        setDraft(parsed ?? defaultDraft())
      }
      return next
    })
  }

  const updatePos = () => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const popoverWidth = Math.min(POPOVER_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2)
    const popoverHeight = popoverRef.current?.offsetHeight || ESTIMATED_POPOVER_HEIGHT
    const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_MARGIN
    const spaceAbove = rect.top - VIEWPORT_MARGIN
    const openAbove = spaceBelow < popoverHeight && spaceAbove > spaceBelow

    const rawTop = openAbove ? rect.top - popoverHeight - 8 : rect.bottom + 8
    const maxTop = Math.max(VIEWPORT_MARGIN, window.innerHeight - popoverHeight - VIEWPORT_MARGIN)
    const top = Math.max(VIEWPORT_MARGIN, Math.min(maxTop, rawTop))

    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - popoverWidth - VIEWPORT_MARGIN)
    const preferredLeft = rect.left + popoverWidth <= window.innerWidth - VIEWPORT_MARGIN ? rect.left : rect.right - popoverWidth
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
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (rootRef.current?.contains(target) || popoverRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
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
  }, [open])

  const handleSet = () => {
    onChange(format12To24(draft.hour, draft.minute, draft.period))
    setOpen(false)
    triggerRef.current?.focus()
  }

  const handleCancel = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  const displayText = parsed ? `${parsed.hour}:${parsed.minute} ${parsed.period}` : placeholder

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
        onClick={togglePopover}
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
        <span
          className={twMerge(
            'min-w-0 flex-1 truncate tabular-nums',
            parsed ? 'font-semibold text-ink' : 'font-medium text-ink-3',
          )}
        >
          {displayText}
        </span>

        <Clock className={twMerge('size-4 shrink-0 transition-colors', disabled ? 'text-ink-3' : 'text-ink-2')} />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={popoverRef}
                id={dialogId}
                role="dialog"
                aria-label="Choose time"
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: pos.openAbove ? 4 : -4, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: pos.openAbove ? 4 : -4, scale: 0.99, transition: { duration: 0.12 } }}
                transition={{ duration: reduced ? 0 : 0.16, ease: [0.23, 1, 0.32, 1] }}
                style={{
                  position: 'fixed',
                  top: pos.top,
                  left: pos.left,
                  width: Math.min(POPOVER_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2),
                }}
                className="z-50 max-h-[calc(100vh-24px)] select-none overflow-y-auto rounded-[20px] border border-black/[0.06] bg-surface shadow-[0_16px_44px_rgba(0,0,0,0.14)]"
              >
                {/* Top live time & AM/PM toggle */}
                <div className="flex items-center justify-between border-b border-line px-5 py-3.5 short:px-4 short:py-2.5">
                  <div className="flex items-baseline gap-1 text-[28px] font-extrabold leading-none tracking-tight tabular-nums text-ink short:text-[24px]">
                    <span>{draft.hour}</span>
                    <span className="text-ink-3">:</span>
                    <span>{draft.minute}</span>
                  </div>

                  <div className="flex rounded-xl bg-surface-2 p-1">
                    {(['AM', 'PM'] as const).map((p) => {
                      const active = draft.period === p
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, period: p }))}
                          aria-pressed={active}
                          className={twMerge(
                            'rounded-lg px-3.5 py-1.5 text-[14px] font-bold transition-[background-color,color,box-shadow] duration-150 short:px-3 short:py-1',
                            active ? 'bg-surface font-extrabold text-ink shadow-sm' : 'text-ink-3 hover:text-ink-2',
                          )}
                        >
                          {p}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Hour & Minute grids */}
                <div className="space-y-3.5 px-5 py-3.5 short:space-y-2.5 short:px-4 short:py-2.5">
                  <div>
                    <div className="mb-2 text-[13px] font-semibold text-ink-3 short:mb-1.5">Hour</div>
                    <div className="grid grid-cols-6 gap-2 short:gap-1.5">
                      {HOURS.map((h) => {
                        const selected = draft.hour === h
                        return (
                          <button
                            key={h}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setDraft((d) => ({ ...d, hour: h }))}
                            className={twMerge(
                              'flex h-10 items-center justify-center rounded-lg text-[14.5px] font-bold tabular-nums transition-[background-color,color,transform] duration-120 active:scale-95 short:h-8 short:text-[13.5px]',
                              selected ? 'bg-accent text-white' : 'bg-surface-2 text-ink hover:bg-readonly',
                            )}
                          >
                            {h}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-[13px] font-semibold text-ink-3 short:mb-1.5">Minute</div>
                    <div className="grid grid-cols-10 gap-1.5 short:gap-1">
                      {MINUTES.map((m) => {
                        const selected = draft.minute === m
                        return (
                          <button
                            key={m}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setDraft((d) => ({ ...d, minute: m }))}
                            className={twMerge(
                              'flex h-9 items-center justify-center rounded-lg text-[13.5px] font-bold tabular-nums transition-[background-color,color,transform] duration-120 active:scale-95 short:h-7 short:text-[12.5px]',
                              selected ? 'bg-accent text-white' : 'bg-surface-2 text-ink hover:bg-readonly',
                            )}
                          >
                            {m}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 border-t border-line px-5 py-3.5 short:px-4 short:py-2.5">
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="h-10 rounded-lg px-4 text-[14.5px] font-semibold text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink short:h-9"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSet}
                    className="h-10 rounded-xl bg-accent px-5 text-[14.5px] font-bold tabular-nums text-white shadow-sm transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[0.98] short:h-9"
                  >
                    Set {draft.hour} : {draft.minute} {draft.period}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  )
}
