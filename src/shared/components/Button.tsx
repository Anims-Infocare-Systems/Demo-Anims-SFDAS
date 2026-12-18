import React from 'react'
import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import { motionTokens } from '../lib/motion'
import { Spinner } from './Loading'
import { twMerge } from 'tailwind-merge'

type Variant = 'primary' | 'secondary' | 'ghost' | 'dark'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-hover disabled:bg-line-strong disabled:text-white',
  dark: 'bg-chrome text-white hover:bg-rail-hover disabled:bg-line-strong',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-surface-2 disabled:text-ink-3',
  ghost: 'bg-transparent text-ink-2 hover:bg-surface-2 disabled:text-ink-3',
}

type Props = HTMLMotionProps<'button'> & {
  variant?: Variant
  loading?: boolean
  icon?: React.ReactNode
  size?: 'md' | 'lg'
}

export function Button({ variant = 'secondary', loading, icon, size = 'md', className, children, disabled, ...rest }: Props) {
  const reduced = useReducedMotion()
  return (
    <motion.button
      {...rest}
      whileTap={disabled || loading || reduced ? undefined : { scale: 0.977 }}
      transition={motionTokens.spring}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={twMerge(
        'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] px-5 text-[15px] font-semibold',
        'transition-[background-color,color] duration-150 ease-[var(--ease-out-strong)] disabled:cursor-not-allowed disabled:active:scale-100',
        size === 'lg' ? 'h-[52px] short:h-12' : 'h-12 short:h-11',
        VARIANTS[variant],
        className,
      )}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </motion.button>
  )
}
