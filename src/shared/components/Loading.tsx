import React from 'react'
import { Loader2 } from 'lucide-react'

export function Spinner() {
  return <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
}

/** Pass measured completion when the caller can report it. */
export function LoadingProgress({ label, value }: { label: string; value?: number }) {
  return <progress aria-label={label} max={100} value={value} className="h-1 w-full accent-accent" />
}

export function LoginSkeleton() {
  return (
    <div role="status" aria-label="Loading operator sign in" className="absolute inset-0 flex flex-col items-center justify-center gap-6 industrial-background p-6">
      <div className="h-10 w-40 rounded-lg bg-readonly motion-safe:animate-pulse" />
      <div aria-hidden="true" className="grid w-full max-w-[420px] gap-4 rounded-2xl sign-in-shadow bg-surface p-7">
        <div className="h-7 w-36 rounded bg-readonly" />
        {[0, 1].map(field => <div key={field} className="grid gap-1.5"><div className="h-4 w-16 rounded bg-readonly" /><div className="h-12 rounded-lg bg-readonly motion-safe:animate-pulse" /></div>)}
        <div className="h-12 rounded-lg bg-readonly" />
      </div>
    </div>
  )
}
