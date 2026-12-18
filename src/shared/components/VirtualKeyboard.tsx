import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useDragControls, useMotionValue } from 'framer-motion'
import { ArrowBigUp, ArrowBigUpDash, ChevronLeft, ChevronRight, CornerDownLeft, Delete, GripHorizontal, X } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

import { useOverlayPlacement } from '../lib/inputOverlay'

type Layer = 'letters' | 'numbers' | 'symbols'
type Shift = 'off' | 'once' | 'lock'

/**
 * Full on-screen keyboard for free-text fields on the touch terminal.
 * Docks along the bottom of the workspace with a live preview of the text, so the
 * field it edits can sit underneath it. Letters, numbers and symbols layers;
 * Shift (tap) and Caps Lock (double-tap); cursor keys; hold-to-repeat backspace;
 * Return for a new line; quick-phrase chips; character limit.
 */
export function VirtualKeyboard({
  open,
  activeEl = null,
  isPassword = false,
  label,
  value,
  maxLength = 250,
  phrases = [],
  initialCursor,
  onChange,
  onClose,
  className,
}: {
  open: boolean
  activeEl?: HTMLElement | null
  isPassword?: boolean
  label: string
  value: string
  maxLength?: number
  phrases?: string[]
  initialCursor?: number
  onChange: (v: string) => void
  onClose: () => void
  className?: string
}) {
  const [layer, setLayer] = useState<Layer>('letters')
  const [shift, setShift] = useState<Shift>('once')
  const [cursor, setCursor] = useState(value.length)
  const lastShiftTap = useRef(0)
  const area = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const drag = useDragControls()
  const dragX = useMotionValue(0)
  const dragY = useMotionValue(0)
  const overlayPos = useOverlayPlacement({
    open,
    kind: 'text',
    activeEl,
    overlayRef: panelRef,
    dragX,
    dragY,
    fallbackSize: { width: 760, height: 340 },
  })

  useEffect(() => {
    if (!open) return
    const c = initialCursor ?? value.length
    setCursor(c)
    setLayer('letters')
    setShift(startsSentence(value, c) ? 'once' : 'off')
    dragX.set(0)
    dragY.set(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeEl])

  const pos = Math.min(cursor, value.length)

  const insert = (text: string) => {
    const room = maxLength - value.length
    if (room <= 0) return
    const t = text.slice(0, room)
    const next = value.slice(0, pos) + t + value.slice(pos)
    onChange(next)
    setCursor(pos + t.length)
    if (shift === 'once') setShift('off')
    if ((t === ' ' && /[.!?]$/.test(value.slice(0, pos))) || t === '\n') setShift((s) => (s === 'lock' ? s : 'once'))
  }

  const backspace = () => {
    if (pos === 0) return
    onChange(value.slice(0, pos - 1) + value.slice(pos))
    setCursor(pos - 1)
  }

  const tapShift = () => {
    const now = Date.now()
    if (shift === 'lock') setShift('off')
    else if (now - lastShiftTap.current < 350) setShift('lock')
    else setShift(shift === 'off' ? 'once' : 'off')
    lastShiftTap.current = now
  }

  const addPhrase = (p: string) => {
    const before = value.slice(0, pos)
    const sep = before && !/[\s]$/.test(before) ? (/[.!?]$/.test(before) ? ' ' : ', ') : ''
    const text = sep + (before && sep === ', ' ? p.toLowerCase() : p)
    insert(text)
  }

  const clearAll = () => {
    onChange('')
    setCursor(0)
    setShift('once')
  }

  const upper = shift !== 'off'
  const rows = layer === 'letters' ? LETTERS : layer === 'numbers' ? NUMBERS : SYMBOLS
  const count = value.length
  const displayValue = isPassword ? '•'.repeat(value.length) : value

  const overlay = (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={area}
          initial={{ opacity: 1 }}
          exit={{ opacity: 1, transition: { duration: 0.16 } }}
          className="pointer-events-none fixed inset-2 z-[60] sm:inset-4"
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-label={`${label} keyboard`}
            data-virtual-keyboard="true"
            drag
            dragControls={drag}
            dragListener={false}
            dragMomentum={false}
            dragConstraints={area}
            dragElastic={0.05}
            style={{
              x: dragX,
              y: dragY,
              left: overlayPos?.left ?? 0,
              top: overlayPos?.top ?? 0,
              visibility: overlayPos ? 'visible' : 'hidden',
            }}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97, transition: { duration: 0.16 } }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className={twMerge(
              'pointer-events-auto fixed w-[min(760px,calc(100vw-24px))] select-none rounded-2xl bg-chrome px-2 pb-2 pt-1 text-white shadow-[0_24px_60px_-8px_rgba(0,0,0,0.45),0_0_0_1px_rgba(255,255,255,0.06)] transition-[left,top] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] sm:px-3 sm:pb-3',
              className,
            )}
          >
            <div
              onPointerDown={(e) => drag.start(e)}
              className="-mx-2 mb-1 flex h-6 cursor-grab touch-none items-center justify-center text-white/35 active:cursor-grabbing sm:-mx-3"
              aria-label="Drag to move keyboard"
            >
              <GripHorizontal className="size-5" />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 sm:gap-2 short:gap-1.5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between text-[12.5px] font-semibold text-white/60">
                    <span>{label}</span>
                    <span className={`tabular-nums ${count >= maxLength ? 'text-peach' : ''}`}>
                      {count}/{maxLength}
                    </span>
                  </div>
                  <div
                    onClick={() => setCursor(value.length)}
                    className="max-h-[64px] min-h-[44px] overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-white/8 px-3 py-2.5 text-[16px] font-medium leading-snug short:max-h-[48px] short:min-h-[40px] short:py-2"
                  >
                    {displayValue ? (
                      <>
                        {displayValue.slice(0, pos)}
                        <Caret />
                        {displayValue.slice(pos)}
                      </>
                    ) : (
                      <>
                        <Caret />
                        <span className="text-white/35">Type here…</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={clearAll}
                  className="mt-5 flex h-11 shrink-0 items-center rounded-lg px-2.5 text-[13px] font-semibold text-white/70 transition-colors duration-150 hover:bg-white/10 hover:text-white sm:hidden"
                >
                  Clear
                </button>
                <button
                  onClick={onClose}
                  aria-label="Close keyboard"
                  className="mt-5 flex size-11 shrink-0 items-center justify-center rounded-lg text-white/70 transition-colors duration-150 hover:bg-white/10 hover:text-white"
                >
                  <X className="size-5" />
                </button>
              </div>

              {phrases.length > 0 && (
                <div className="flex min-w-0 max-w-full flex-nowrap gap-1.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
                  {phrases.map((p) => (
                    <button
                      key={p}
                      onClick={() => addPhrase(p)}
                      className="h-9 shrink-0 rounded-full bg-white/10 px-3.5 text-[13.5px] font-semibold text-white/85 transition-colors duration-100 active:bg-white/20"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}

              {rows.map((row, i) => (
                <div key={i} className="flex min-w-0 justify-center gap-[var(--g)] [--g:4px] sm:[--g:6px]">
                  {i === 2 && layer === 'letters' && (
                    <Key wide fill onClick={tapShift} active={shift !== 'off'} aria-label={shift === 'lock' ? 'Caps lock on' : 'Shift'}>
                      {shift === 'lock' ? <ArrowBigUpDash className="size-5.5" /> : <ArrowBigUp className={`size-5.5 ${shift === 'once' ? 'fill-current' : ''}`} />}
                    </Key>
                  )}
                  {i === 2 && layer !== 'letters' && (
                    <Key wide fill onClick={() => setLayer(layer === 'numbers' ? 'symbols' : 'numbers')}>
                      <span className="text-[12px] font-semibold sm:text-[14px]">{layer === 'numbers' ? '#+=' : '123'}</span>
                    </Key>
                  )}
                  {row.map((k) => {
                    const ch = layer === 'letters' && upper ? k.toUpperCase() : k
                    return (
                      <Key key={k} onClick={() => insert(ch)}>
                        {ch}
                      </Key>
                    )
                  })}
                  {i === 2 && (
                    <RepeatKey wide fill onPress={backspace} aria-label="Backspace">
                      <Delete className="size-5.5" />
                    </RepeatKey>
                  )}
                </div>
              ))}

              <div className="flex min-w-0 justify-center gap-[var(--g)] [--g:4px] sm:[--g:6px]">
                <Key wide onClick={() => setLayer(layer === 'letters' ? 'numbers' : 'letters')}>
                  <span className="text-[12px] font-semibold sm:text-[14px]">{layer === 'letters' ? '?123' : 'ABC'}</span>
                </Key>
                <Key onClick={() => insert(',')}>,</Key>
                <RepeatKey onPress={() => setCursor(Math.max(0, pos - 1))} aria-label="Move cursor left">
                  <ChevronLeft className="size-5" />
                </RepeatKey>
                <Key grow onClick={() => insert(' ')} aria-label="Space">
                  <span className="text-[13px] font-semibold text-white/50">space</span>
                </Key>
                <RepeatKey onPress={() => setCursor(Math.min(value.length, pos + 1))} aria-label="Move cursor right">
                  <ChevronRight className="size-5" />
                </RepeatKey>
                <Key onClick={() => insert('.')}>.</Key>
                <Key wide onClick={() => insert('\n')} aria-label="New line">
                  <CornerDownLeft className="size-5" />
                </Key>
                <span className="hidden sm:contents">
                  <Key wide onClick={clearAll}>
                    <span className="text-[14px] font-semibold">Clear</span>
                  </Key>
                </span>
                <button
                  onClick={onClose}
                  className="h-12 min-w-0 flex-[1.8] rounded-lg bg-accent text-[13px] font-bold transition-[background-color,transform] duration-100 hover:bg-accent-hover active:scale-[0.97] sm:w-[104px] sm:flex-none sm:text-[15px] short:h-10 sm:short:w-[88px]"
                >
                  Done
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )

  if (typeof document === 'undefined') return overlay
  return createPortal(overlay, document.body)
}

function Key({
  children,
  onClick,
  wide,
  fill,
  grow,
  active,
  ...rest
}: {
  children: React.ReactNode
  onClick: () => void
  wide?: boolean
  fill?: boolean
  grow?: boolean
  active?: boolean
  'aria-label'?: string
}) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault()
        onClick()
      }}
      aria-label={rest['aria-label']}
      className={twMerge(
        'flex h-12 min-w-0 items-center justify-center overflow-hidden whitespace-nowrap rounded-lg text-[17px] font-semibold transition-[background-color,transform] duration-100 active:scale-[0.95] sm:text-[19px] short:h-10 short:text-[17px]',
        grow
          ? 'flex-[3] sm:flex-[5]'
          : fill
            ? 'flex-1 basis-0'
            : wide
              ? 'flex-[1.3] sm:w-[76px] sm:flex-none sm:shrink-0 sm:short:w-[60px]'
              : 'shrink-0 grow-0 basis-[calc((100%-9*var(--g))/10)]',
        active ? 'bg-white text-chrome' : wide ? 'bg-white/18 active:bg-white/28' : 'bg-white/10 active:bg-white/22',
      )}
    >
      {children}
    </button>
  )
}

function RepeatKey({ onPress, ...props }: { onPress: () => void; children: React.ReactNode; wide?: boolean; fill?: boolean; 'aria-label'?: string }) {
  const timer = useRef<number | undefined>(undefined)
  const latest = useRef(onPress)
  latest.current = onPress
  const stop = () => {
    window.clearTimeout(timer.current)
    window.clearInterval(timer.current)
  }
  useEffect(() => stop, [])
  return (
    <span
      className="contents"
      onPointerDown={() => {
        stop()
        timer.current = window.setTimeout(() => {
          timer.current = window.setInterval(() => latest.current(), 60)
        }, 400)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
    >
      <Key {...props} onClick={onPress} />
    </span>
  )
}

function Caret() {
  return <span className="-mx-px inline-block h-[1.15em] w-[2px] translate-y-[3px] animate-pulse bg-accent align-baseline" aria-hidden />
}

const startsSentence = (v: string, at: number) => {
  const before = v.slice(0, at).trimEnd()
  return before === '' || /[.!?\n]$/.test(v.slice(0, at)) || /[.!?]$/.test(before)
}

const LETTERS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
]

const NUMBERS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['@', '#', '/', ':', ';', '(', ')', '&', '"'],
  ['-', "'", '!', '?', '%', '+', '='],
]

const SYMBOLS = [
  ['[', ']', '{', '}', '<', '>', '^', '~', '|', '\\'],
  ['₹', '$', '°', '±', '×', '÷', '·', '…', '•'],
  ['*', '_', '€', '£', '§', '©', '™'],
]
