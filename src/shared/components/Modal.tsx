import { motionTokens, useReveal } from '../lib/motion'
import { useOverlayShift } from '../lib/inputOverlay'
import React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { twMerge } from 'tailwind-merge'

/** Centered modal over a dimmed workspace. 200 ms in, 150 ms out. */
export function Modal({
  open,
  onDismiss,
  className,
  children,
}: {
  open: boolean
  onDismiss?: () => void
  className?: string
  children: React.ReactNode
}) {
  const reduce = useReducedMotion()
  const reveal = useReveal(8)
  const { target, shiftY } = useOverlayShift()
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[color:var(--blue-backdrop,rgba(0,0,0,0.45))] p-4 short:p-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: reduce ? 0 : motionTokens.exit } }}
          transition={{ duration: reduce ? 0 : motionTokens.enter }}
          onClick={(e) => e.target === e.currentTarget && onDismiss?.()}
        >
          <div
            className="flex max-h-full w-full justify-center transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
            style={target === 'modal' && shiftY !== 0 ? { transform: `translateY(${shiftY}px)` } : undefined}
            onClick={(e) => e.target === e.currentTarget && onDismiss?.()}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              {...reveal}
              className={twMerge(
                'flex max-h-full w-full flex-col overflow-y-auto rounded-2xl bg-surface shadow-[0_24px_64px_rgba(0,0,0,0.25)]',
                className,
              )}
            >
              {children}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Small label/value pair used inside modal summaries. */
export function ModalFact({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-[12px] font-semibold text-ink-3">{label}</span>
      <span className={`truncate font-bold tabular-nums text-ink ${strong ? 'text-[22px] leading-tight' : 'text-[15px]'}`}>{value}</span>
    </div>
  )
}
