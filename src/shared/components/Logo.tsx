import React from 'react'

/** ANIMS SFDAS wordmark. `tone` picks the text colour for dark or light surfaces. */
export function Logo({ tone = 'light', subtitle = true, subtitleClassName = 'sm:block' }: { tone?: 'light' | 'dark'; subtitle?: boolean | string; subtitleClassName?: string }) {
  const text = tone === 'light' ? 'text-white' : 'text-ink'
  const sub = tone === 'light' ? 'text-white/60' : 'text-ink-3'
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <img
        src="/anims-logo.jpg"
        alt="ANIMS SFDAS logo"
        className="size-10 shrink-0 rounded-[9px] bg-white object-contain p-0.5"
      />
      <div className="min-w-0 leading-tight">
        <div className={`whitespace-nowrap text-[16px] font-extrabold tracking-tight ${text}`}>ANIMS SFDAS</div>
        {subtitle && <div className={`hidden truncate text-[11.5px] font-medium ${subtitleClassName} ${sub}`}>
          {typeof subtitle === 'string' ? subtitle : 'Shop Floor Digital Automation Systems'}
        </div>}
      </div>
    </div>
  )
}
 