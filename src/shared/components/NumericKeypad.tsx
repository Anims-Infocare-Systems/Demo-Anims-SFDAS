import { useReveal } from '../lib/motion'
import { useOverlayPlacement } from '../lib/inputOverlay'
import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useDragControls, useMotionValue } from 'framer-motion'
import { Delete, GripHorizontal, X } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

/**
 * On-demand or inline numeric keypad. Can float over the workspace (`inline={false}`)
 * or sit docked inside a layout column (`inline={true}`).
 */
export function NumericKeypad({
  open = true,
  inline = false,
  decimal = false,
  disabled = false,
  activeEl = null,
  label,
  value,
  max = 99999,
  onChange,
  onClose,
  className,
}: {
  className?: string
  open?: boolean
  inline?: boolean
  decimal?: boolean
  disabled?: boolean
  activeEl?: HTMLElement | null
  label: string
  value: string
  max?: number
  onChange: (v: string) => void
  onClose?: () => void
}) {
  const reveal = useReveal(8)
  const boundsRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const dragControls = useDragControls()
  const dragX = useMotionValue(0)
  const dragY = useMotionValue(0)
  const pos = useOverlayPlacement({
    open: !inline && open,
    kind: 'numeric',
    activeEl,
    overlayRef: panelRef,
    dragX,
    dragY,
    fallbackSize: { width: 316, height: 396 },
  })

  useEffect(() => {
    dragX.set(0)
    dragY.set(0)
  }, [activeEl, open, dragX, dragY])
  const press = (k: string) => {
    if (disabled) return
    if (k === '.') return onChange((value || '0') + '.')
    if (k === 'back') return onChange(value.slice(0, -1))
    if (k === 'clear') return onChange('')
    const next = (value === '0' ? '' : value) + k
    if (Number(next) <= max) onChange(next)
  }

  const keys = (
    <div className={twMerge('grid grid-cols-3 gap-2.5 short:gap-2', inline && 'min-h-0 flex-1')}>
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'].map((k) => (
        <button
          key={k}
          type="button"
          disabled={disabled}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => press(k)}
          className={twMerge(
            'flex items-center justify-center rounded-xl bg-white/10 font-bold tabular-nums transition-[background-color,transform] duration-100 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 active:scale-[0.95] active:bg-white/25 disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100',
            inline
              ? 'min-h-[48px] text-[32px] short:min-h-[40px] short:text-[26px]'
              : 'h-[52px] text-[22px] short:h-11 short:text-[20px]',
          )}
          aria-label={k === 'back' ? 'Backspace' : k === 'clear' ? 'Clear' : k}
        >
          {k === 'back' ? (
            <Delete className={inline ? 'size-7 short:size-6' : 'size-6'} aria-hidden="true" />
          ) : k === 'clear' ? (
            <span className="text-[15px] font-semibold short:text-[14px]">Clear</span>
          ) : (
            k
          )}
        </button>
      ))}
    </div>
  )

  if (inline) {
    return (
      <div
        className={twMerge(
          'flex min-h-0 w-full flex-1 flex-col rounded-xl bg-chrome p-3.5 text-white shadow-[0_8px_24px_rgba(0,0,0,0.12)] short:p-2.5',
          className,
        )}
      >
        <div className="mb-2.5 flex items-center justify-between px-1 short:mb-2">
          <span className="text-[13px] font-semibold text-white/70">{label}</span>
          <span className="text-[12px] font-medium text-white/45">Tap to enter</span>
        </div>
        {keys}
      </div>
    )
  }

  const floating = (
    <AnimatePresence>
      {open && (
        <div ref={boundsRef} className="pointer-events-none fixed inset-3 z-[70]">
          <motion.div
            ref={panelRef}
            {...reveal}
            drag
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={boundsRef}
            dragMomentum={false}
            dragElastic={0}
            style={{
              x: dragX,
              y: dragY,
              left: pos?.left ?? 0,
              top: pos?.top ?? 0,
              visibility: pos ? 'visible' : 'hidden',
            }}
            onPointerDown={(e) => {
              if (e.target instanceof Element && e.target.closest('button')) return
              dragControls.start(e)
            }}
            data-numeric-keypad="true"
            className={twMerge(
              'pointer-events-auto fixed w-[316px] touch-none select-none rounded-[20px] bg-chrome p-5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.45)] transition-[left,top] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] short:w-[288px] short:p-4',
              className,
            )}
          >
            <div className="mb-3 flex cursor-grab items-center justify-between gap-2 px-0.5 active:cursor-grabbing short:mb-2">
              <div className="flex min-w-0 items-center gap-2">
                <GripHorizontal className="size-4 shrink-0 text-white/45" aria-hidden="true" />
                <span className="truncate text-[15px] font-semibold text-white/90">{label}</span>
              </div>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close keypad"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  <X className="size-4.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="mb-3 flex h-14 cursor-grab items-center justify-end rounded-xl bg-white/10 px-4 text-[30px] font-bold tabular-nums active:cursor-grabbing short:mb-2.5 short:h-12 short:text-[26px]">
              {value || <span className="text-white/30">0</span>}
            </div>
            {keys}
            <div className="flex gap-2">
              {decimal && (
                <button
                  type="button"
                  aria-label="Decimal point"
                  disabled={value.includes('.')}
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => press('.')}
                  className="mt-3 flex h-12 w-1/3 shrink-0 short:mt-2.5 short:h-11 items-center justify-center rounded-xl bg-white/10 text-[22px] font-bold text-white disabled:opacity-45"
                >
                  .
                </button>
              )}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-3 flex h-12 w-full items-center justify-center rounded-xl bg-accent text-[16px] font-bold transition-[background-color,transform] duration-100 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 active:scale-[0.98] short:mt-2.5 short:h-11"
                >
                  Done
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )

  if (typeof document === 'undefined') return floating
  return createPortal(floating, document.body)
}
