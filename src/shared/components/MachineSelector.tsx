import { motion, useReducedMotion } from 'framer-motion'
import { motionTokens } from '../lib/motion'
import React from 'react'
import { Check, Wrench } from 'lucide-react'

import type { Machine } from '../data/mock'

/** Large touch tiles for each machine. Selected > plan > available > unavailable. */
export function MachineSelector({
  machines,
  value,
  onChange,
  invalid,
  running,
}: {
  machines: Machine[]
  value: string
  onChange: (id: string) => void
  invalid?: boolean
  running?: Record<string, string>
}) {
  const reduced = useReducedMotion()
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 short:gap-2">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12.5px] font-semibold text-ink-2">
        <Legend swatch="border-2 border-line-strong bg-surface" label="Available" />
        <Legend swatch="border-2 border-line-strong bg-cream" label="Plan available" />
        <Legend swatch="border-2 border-accent bg-accent-soft" label="Selected" />
        <Legend swatch="bg-readonly" label="Unavailable" />
        {invalid && <span className="ml-auto text-rej">Select a machine</span>}
      </div>

      <div className="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(150px,1fr))] content-start gap-3 short:gap-2">
        {machines.map((m, index) => {
          const selected = m.id === value
          const off = m.status === 'unavailable'
          const plan = m.status === 'plan'
          const runningFrom = running?.[m.id]
          return (
            <motion.button
              key={m.id}
              initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 4 }}
              animate={{ opacity: 1, y: 0, transition: { duration: reduced ? 0 : motionTokens.enter, delay: reduced ? 0 : Math.min(index, 5) * motionTokens.stagger } }}
              whileTap={reduced || off ? undefined : { scale: 0.98 }}
              transition={motionTokens.spring}
              disabled={off}
              onClick={() => onChange(m.id)}
              aria-pressed={selected}
              className={`relative flex h-[84px] flex-col justify-between rounded-xl border-2 px-3.5 py-3 text-left transition-[border-color,background-color] duration-150 ease-[var(--ease-out-strong)] short:h-[72px] short:py-2.5 ${
                selected
                  ? 'border-accent bg-accent-soft'
                  : off
                    ? 'cursor-not-allowed border-transparent bg-readonly'
                    : plan
                      ? 'border-line bg-cream hover:border-line-strong'
                      : 'border-line bg-surface hover:border-line-strong'
              }`}
            >
              <span className={`text-[18px] font-extrabold tracking-tight tabular-nums ${off ? 'text-ink-3' : 'text-ink'}`}>{m.id}</span>
              {off ? (
                <span className="flex items-center gap-1 text-[12px] font-semibold text-ink-3">
                  <Wrench className="size-3.5" /> {m.note ?? 'Unavailable'}
                </span>
              ) : runningFrom ? (
                <span className="text-[12.5px] font-semibold text-accent">Running {runningFrom}</span>
              ) : plan ? (
                <span className="w-fit rounded-md bg-accent px-1.5 py-0.5 text-[11.5px] font-bold text-white">Plan Available</span>
              ) : (
                <span className="text-[12px] font-semibold text-ink-3">No plan · Available</span>
              )}
              {selected && (
                <span className="absolute right-2.5 top-2.5 flex size-6 items-center justify-center rounded-full bg-accent text-white">
                  <Check className="size-4" strokeWidth={3} />
                </span>
              )}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-3.5 rounded ${swatch}`} />
      {label}
    </span>
  )
}
