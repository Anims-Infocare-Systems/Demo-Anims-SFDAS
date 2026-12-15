import React from 'react'
import { twMerge } from 'tailwind-merge'

/** White form section with a tinted, icon-led heading bar. */
export function Section({
  title,
  icon: Icon,
  aside,
  className,
  titleClassName,
  bodyClassName,
  children,
}: {
  title: string
  icon?: React.ElementType
  aside?: React.ReactNode
  className?: string
  titleClassName?: string
  bodyClassName?: string
  children: React.ReactNode
}) {
  return (
    <section className={twMerge('flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-surface', className)}>
      <header className="flex h-11 shrink-0 items-center gap-2.5 border-b border-line bg-surface-2 px-4 short:h-10">
        {Icon && <Icon className="size-[18px] text-accent" strokeWidth={2} />}
        <h2 className={twMerge('text-[16px] font-bold tracking-tight text-ink', titleClassName)}>{title}</h2>
        {aside && <div className="ml-auto flex items-center gap-2">{aside}</div>}
      </header>
      <div className={twMerge('min-h-0 flex-1 p-4 short:p-3', bodyClassName)}>{children}</div>
    </section>
  )
}
