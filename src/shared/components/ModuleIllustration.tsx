import React, { useId } from 'react'
import type { ModuleId } from '../data/mock'

/** Filled machine illustrations with CSS-animated working parts on card hover. */
export function ModuleIllustration({ module, className }: { module: ModuleId; className?: string }) {
  const clipId = useId()
  if (module === 'cnc') {
    return (
      <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
        <rect x="14" y="80" width="92" height="8" rx="2" fill="var(--blue-rail,#262626)" />
        <rect x="10" y="8" width="100" height="74" rx="7" fill="var(--blue-line-strong,#c8c4bf)" />
        <rect x="10" y="8" width="100" height="8" rx="4" fill="var(--blue-line,#dedbd7)" />
        <rect x="18" y="20" width="60" height="48" rx="4" fill="var(--blue-rail,#262626)" />
        <rect x="22" y="24" width="52" height="40" rx="2" fill="var(--blue-ink-3,#7e7a75)" opacity=".35" />
        <g className="machine plunge">
          <rect x="42" y="24" width="12" height="14" rx="2" fill="var(--blue-line-strong,#c8c4bf)" />
          <rect x="45" y="38" width="6" height="6" fill="var(--blue-accent,#df5207)" />
          <path d="M46.5 44h3L48 50z" fill="var(--blue-accent,#df5207)" />
        </g>
        <g className="machine slide">
          <rect x="26" y="56" width="44" height="6" rx="1.5" fill="var(--blue-line-strong,#c8c4bf)" />
          <rect x="36" y="50" width="24" height="6" rx="1" fill="var(--blue-peach,#f7b08a)" />
        </g>
        <rect x="84" y="20" width="20" height="48" rx="3" fill="var(--blue-rail,#262626)" />
        <rect className="machine blink" x="87" y="23" width="14" height="10" rx="1.5" fill="var(--blue-accent,#df5207)" />
        <g fill="var(--blue-ink-3,#7e7a75)">
          <circle cx="90" cy="41" r="2.2" />
          <circle cx="98" cy="41" r="2.2" />
          <circle cx="90" cy="48" r="2.2" />
          <circle cx="98" cy="48" r="2.2" />
        </g>
        <circle cx="94" cy="59" r="4" fill="var(--blue-accent,#df5207)" />
        <rect x="18" y="72" width="60" height="3" rx="1.5" fill="var(--blue-line,#dedbd7)" />
      </svg>
    )
  }

  if (module === 'conventional') {
    return (
      <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
        <defs>
          <clipPath id={`${clipId}-headstock`}>
            <rect x="10" y="18" width="28" height="37" rx="4" />
          </clipPath>
          <clipPath id={`${clipId}-workpiece`}>
            <rect x="47" y="35" width="36" height="8" rx="1.5" />
          </clipPath>
          <clipPath id={`${clipId}-tailstock`}>
            <rect x="89" y="28" width="17" height="27" rx="3" />
          </clipPath>
        </defs>
        <rect x="14" y="62" width="20" height="26" rx="2" fill="var(--blue-line-strong,#c8c4bf)" />
        <rect x="18" y="68" width="12" height="3" rx="1.5" fill="var(--blue-line,#dedbd7)" />
        <rect x="86" y="62" width="20" height="26" rx="2" fill="var(--blue-line-strong,#c8c4bf)" />
        <rect x="90" y="68" width="12" height="3" rx="1.5" fill="var(--blue-line,#dedbd7)" />
        <rect x="8" y="54" width="104" height="9" rx="2" fill="var(--blue-rail,#262626)" />
        <g clipPath={`url(#${clipId}-headstock)`}>
          <rect x="10" y="18" width="28" height="37" fill="var(--blue-line-strong,#c8c4bf)" />
          <rect x="10" y="18" width="28" height="6.5" fill="var(--blue-line,#dedbd7)" />
        </g>
        <circle cx="20" cy="36" r="4" fill="var(--blue-rail,#262626)" />
        <circle className="machine blink" cx="20" cy="36" r="1.6" fill="var(--blue-accent,#df5207)" />
        <rect x="27" y="32" width="6" height="2.5" rx="1.25" fill="var(--blue-ink-3,#7e7a75)" />
        <rect x="27" y="38" width="6" height="2.5" rx="1.25" fill="var(--blue-ink-3,#7e7a75)" />
        <rect x="38" y="27" width="9" height="24" rx="2" fill="var(--blue-rail,#262626)" />
        <rect className="machine jaw-top" x="40" y="29" width="5" height="4" rx="1" fill="var(--blue-accent,#df5207)" />
        <rect className="machine jaw-bottom" x="40" y="45" width="5" height="4" rx="1" fill="var(--blue-accent,#df5207)" />
        <g clipPath={`url(#${clipId}-workpiece)`}>
          <rect x="47" y="35" width="36" height="8" fill="var(--blue-peach,#f7b08a)" />
          <rect x="47" y="35" width="36" height="2.5" fill="#fff" fillOpacity=".5" />
        </g>
        <g className="machine feed">
          <path d="M61 45l4-2.5 4 2.5z" fill="var(--blue-accent,#df5207)" />
          <rect x="59" y="45" width="12" height="3" rx="1.5" fill="var(--blue-ink-3,#7e7a75)" />
          <rect x="54" y="47" width="24" height="8" rx="1.5" fill="var(--blue-line-strong,#c8c4bf)" />
        </g>
        <rect x="83" y="37" width="6" height="4" fill="var(--blue-ink-3,#7e7a75)" />
        <g clipPath={`url(#${clipId}-tailstock)`}>
          <rect x="89" y="28" width="17" height="27" fill="var(--blue-line-strong,#c8c4bf)" />
          <rect x="89" y="28" width="17" height="5.5" fill="var(--blue-line,#dedbd7)" />
        </g>
        <rect x="106" y="38" width="4" height="2.5" fill="var(--blue-ink-3,#7e7a75)" />
        <g className="machine spin">
          <circle cx="113" cy="39" r="4" fill="var(--blue-accent,#df5207)" />
          <rect x="112.4" y="35" width="1.2" height="8" fill="#fff" />
        </g>
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
      <defs>
        <clipPath id={`${clipId}-rod-left`}>
          <rect x="4" y="49" width="66" height="10" rx="2" />
        </clipPath>
        <clipPath id={`${clipId}-rod-right`}>
          <rect x="80" y="49" width="16" height="10" rx="2" />
        </clipPath>
      </defs>
      <rect x="14" y="66" width="6" height="22" rx="1.5" fill="var(--blue-line-strong,#c8c4bf)" />
      <rect x="100" y="66" width="6" height="22" rx="1.5" fill="var(--blue-line-strong,#c8c4bf)" />
      <rect x="14" y="78" width="92" height="4" rx="2" fill="var(--blue-line-strong,#c8c4bf)" />
      <rect x="8" y="59" width="104" height="8" rx="2" fill="var(--blue-rail,#262626)" />
      <g clipPath={`url(#${clipId}-rod-left)`}>
        <rect x="4" y="49" width="66" height="10" fill="var(--blue-peach,#f7b08a)" />
        <rect x="4" y="49" width="62" height="3" fill="#fff" fillOpacity=".5" />
        <rect x="66" y="49" width="4" height="10" fill="var(--blue-accent,#df5207)" />
      </g>
      <g clipPath={`url(#${clipId}-rod-right)`}>
        <rect x="80" y="49" width="16" height="10" fill="var(--blue-peach,#f7b08a)" />
        <rect x="84" y="49" width="12" height="3" fill="#fff" fillOpacity=".5" />
        <rect x="80" y="49" width="4" height="10" fill="var(--blue-accent,#df5207)" />
      </g>
      <rect x="34" y="40" width="14" height="9" rx="1.5" fill="var(--blue-line-strong,#c8c4bf)" />
      <rect x="40" y="31" width="2.5" height="9" fill="var(--blue-ink-3,#7e7a75)" />
      <rect x="35.25" y="29" width="12" height="2.75" rx="1.375" fill="var(--blue-rail,#262626)" />
      <g className="machine spin">
        <circle cx="75" cy="33" r="17" fill="var(--blue-accent,#df5207)" />
        <circle cx="75" cy="33" r="15.5" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="1.5" strokeDasharray="3 4" />
        <path d="M75 20v26M62 33h26" stroke="#fff" strokeOpacity=".9" strokeWidth="1.4" strokeLinecap="round" />
      </g>
      <g className="machine chips" opacity="0">
        <circle cx="72" cy="47" r="1" fill="var(--blue-accent,#df5207)" />
        <circle cx="76" cy="45" r=".8" fill="var(--blue-peach,#f7b08a)" />
        <circle cx="79" cy="47" r=".9" fill="var(--blue-accent,#df5207)" />
      </g>
      <path d="M58 33a17 17 0 0 1 34 0h-4a13 13 0 0 0-26 0z" fill="var(--blue-line-strong,#c8c4bf)" />
      <line x1="78.5" y1="31.2" x2="103" y2="18" stroke="var(--blue-line-strong,#c8c4bf)" strokeWidth="5.4" strokeLinecap="round" />
      <circle cx="75" cy="33" r="4" fill="var(--blue-rail,#262626)" />
      <circle cx="75" cy="33" r="1.5" fill="#fff" />
      <circle cx="103" cy="18" r="4" fill="var(--blue-rail,#262626)" />
      <rect x="92" y="3" width="24" height="11" rx="3" fill="var(--blue-rail,#262626)" />
      <rect x="95" y="6" width="2.8" height="5" rx="1" fill="var(--blue-ink-3,#7e7a75)" />
      <rect x="99.8" y="6" width="2.8" height="5" rx="1" fill="var(--blue-ink-3,#7e7a75)" />
    </svg>
  )
}
