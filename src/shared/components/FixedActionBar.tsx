import React from 'react'

/** Anchored to the bottom of the workspace: secondary actions left, primary right. Wraps on narrow screens so nothing is cut off. */
export function FixedActionBar({ left, right, note }: { left?: React.ReactNode; right?: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="flex min-h-[72px] shrink-0 flex-wrap items-center gap-3 border-t border-line bg-surface px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] short:min-h-16 short:px-4 short:pt-2.5 short:pb-[max(0.625rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3">{left}</div>
      <div className="hidden min-w-0 flex-1 truncate text-center text-[13px] font-medium text-ink-3 sm:block">{note}</div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-3">{right}</div>
    </div>
  )
}
