import React from 'react'
import { twMerge } from 'tailwind-merge'

export type InfoItem = { label: string; value: React.ReactNode; sub?: React.ReactNode; grow?: boolean }

/** Compact horizontal strip of read-only context â€” what the operator already chose. */
export function InfoStrip({ items, className }: { items: InfoItem[]; className?: string }) {
  return (
    <div className={twMerge('flex min-w-0 flex-wrap items-stretch overflow-hidden rounded-xl bg-surface', className)}>
      {items.map((it, i) => (
        <div
          key={it.label}
          className={twMerge(
            '-ml-px flex min-w-[110px] flex-col justify-center border-l border-line px-4 py-2.5 short:px-3 short:py-2',
            it.grow ? 'flex-[1.6]' : 'flex-1',
          )}
        >
          <span className="truncate text-[11.5px] font-semibold text-ink-3">{it.label}</span>
          <div className="truncate text-[14.5px] font-bold text-ink short:text-[14px]" title={typeof it.value === 'string' ? it.value : undefined}>
            {it.value}
          </div>
          {it.sub && <span className="truncate text-[12px] font-medium text-ink-2">{it.sub}</span>}
        </div>
      ))}
    </div>
  )
}

