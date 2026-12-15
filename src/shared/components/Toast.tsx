import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

import { motionTokens } from '../lib/motion'

type ToastItem = { id: number; message: string }
type Listener = (toast: ToastItem | null) => void

let nextId = 1
let current: ToastItem | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<Listener>()

function emit(next: ToastItem | null) {
  current = next
  listeners.forEach((fn) => fn(next))
}

/** Displays a dark pill toast notification and auto-dismisses after 3.5 s. */
export function showToast(message: string) {
  if (timer) clearTimeout(timer)
  const item = { id: nextId++, message }
  emit(item)
  timer = setTimeout(() => {
    if (current?.id === item.id) emit(null)
  }, 3500)
}

export function dismissToast() {
  if (timer) clearTimeout(timer)
  emit(null)
}

/** Renders the active toast pill at the bottom center above workspace content and modals. */
export function ToastViewport() {
  const [item, setItem] = useState<ToastItem | null>(current)
  const reduced = useReducedMotion()

  useEffect(() => {
    listeners.add(setItem)
    return () => {
      listeners.delete(setItem)
    }
  }, [])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[124px] z-[80] flex justify-center px-4 short:bottom-[116px]">
      <AnimatePresence mode="wait">
        {item && (
          <motion.div
            key={item.id}
            role="status"
            aria-live="polite"
            onClick={dismissToast}
            initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 10, scale: reduced ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduced ? 0 : 8, scale: reduced ? 1 : 0.97 }}
            transition={{ duration: reduced ? 0 : motionTokens.enter, ease: motionTokens.ease }}
            className="pointer-events-auto max-w-[min(92vw,525px)] cursor-pointer rounded-[10px] bg-chrome px-[25px] py-[12.5px] text-[14px] font-semibold text-white shadow-[0_14px_34px_-6px_rgba(0,0,0,0.35)] ring-1 ring-white/10"
          >
            <span className="block truncate">{item.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
