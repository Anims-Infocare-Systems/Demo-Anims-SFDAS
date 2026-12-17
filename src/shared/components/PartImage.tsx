import React from 'react'
import chainSprocketImg from '../assets/chain-sprocket.png'

/**
 * Part preview images and technical vector illustrations for machined/manufactured parts.
 */
export function PartImage({ partNo, className = 'size-10' }: { partNo?: string; className?: string }) {
  switch (partNo) {
    case 'PN-10234': // Chain Sprocket
      return (
        <img
          src={chainSprocketImg}
          alt="Chain sprocket"
          className={`${className} object-contain`}
          draggable={false}
        />
      )
    case 'AX-2207': // Axle Shaft Ø42
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="8" width="64" height="64" rx="10" fill="var(--blue-surface-2,#F4F3F1)" />
          <rect x="12" y="34" width="12" height="12" rx="2" fill="var(--blue-line-strong,#C8C4BF)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="2" />
          <rect x="24" y="28" width="32" height="24" rx="2" fill="var(--blue-line-strong,#E2DFDA)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="2.2" />
          <rect x="56" y="34" width="12" height="12" rx="2" fill="var(--blue-line-strong,#C8C4BF)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="2" />
          <line x1="30" y1="28" x2="30" y2="52" stroke="var(--blue-accent,#DD5309)" strokeWidth="2" />
          <line x1="50" y1="28" x2="50" y2="52" stroke="var(--blue-accent,#DD5309)" strokeWidth="2" />
          <line x1="12" y1="40" x2="68" y2="40" stroke="var(--blue-ink-3,#7E7A75)" strokeWidth="1.2" strokeDasharray="3 2" />
        </svg>
      )
    case 'FL-1180': // Hub Flange
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="8" width="64" height="64" rx="10" fill="var(--blue-surface-2,#F4F3F1)" />
          <circle cx="40" cy="40" r="23" fill="var(--blue-line-strong,#E2DFDA)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="2.2" />
          <circle cx="40" cy="40" r="14" fill="var(--blue-line-strong,#D2CEC8)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="1.6" />
          <circle cx="40" cy="40" r="7" fill="#FFFFFF" stroke="var(--blue-accent,#DD5309)" strokeWidth="2.2" />
          <circle cx="40" cy="21" r="2.3" fill="var(--blue-ink-2,#4F4C48)" />
          <circle cx="40" cy="59" r="2.3" fill="var(--blue-ink-2,#4F4C48)" />
          <circle cx="21" cy="40" r="2.3" fill="var(--blue-ink-2,#4F4C48)" />
          <circle cx="59" cy="40" r="2.3" fill="var(--blue-ink-2,#4F4C48)" />
        </svg>
      )
    case 'BS-0934': // Bearing Sleeve
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="8" width="64" height="64" rx="10" fill="var(--blue-surface-2,#F4F3F1)" />
          <rect x="22" y="20" width="36" height="40" rx="5" fill="var(--blue-line-strong,#E2DFDA)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="2.2" />
          <rect x="30" y="20" width="20" height="40" fill="#FFFFFF" stroke="var(--blue-accent,#DD5309)" strokeWidth="2" />
          <line x1="22" y1="30" x2="58" y2="30" stroke="var(--blue-ink-3,#7E7A75)" strokeWidth="1.5" />
          <line x1="22" y1="50" x2="58" y2="50" stroke="var(--blue-ink-3,#7E7A75)" strokeWidth="1.5" />
        </svg>
      )
    case 'PN-0412': // Pivot Pin
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="8" width="64" height="64" rx="10" fill="var(--blue-surface-2,#F4F3F1)" />
          <rect x="16" y="31" width="10" height="18" rx="2" fill="var(--blue-line-strong,#D2CEC8)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="2" />
          <rect x="26" y="34" width="38" height="12" rx="3" fill="var(--blue-line-strong,#E2DFDA)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="2.2" />
          <line x1="56" y1="34" x2="56" y2="46" stroke="var(--blue-accent,#DD5309)" strokeWidth="2" />
        </svg>
      )
    case 'RM-EN8-42':
    case 'RM-EN8-32': // EN8 Rod
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="8" width="64" height="64" rx="10" fill="var(--blue-surface-2,#F4F3F1)" />
          <rect x="14" y="31" width="52" height="18" rx="4" fill="var(--blue-line-strong,#D8D4CE)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="2.2" />
          <ellipse cx="62" cy="40" rx="4" ry="9" fill="var(--blue-readonly,#ECEBE8)" stroke="var(--blue-accent,#DD5309)" strokeWidth="2" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="8" width="64" height="64" rx="10" fill="var(--blue-surface-2,#F4F3F1)" />
          <circle cx="40" cy="40" r="18" fill="var(--blue-line-strong,#E2DFDA)" stroke="var(--blue-ink-2,#4F4C48)" strokeWidth="2.2" />
          <circle cx="40" cy="40" r="7" fill="#FFFFFF" stroke="var(--blue-accent,#DD5309)" strokeWidth="2.2" />
        </svg>
      )
  }
}
