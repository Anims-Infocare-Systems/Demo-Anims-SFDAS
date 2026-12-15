import { useReducedMotion, type Variants } from 'framer-motion'

export const motionTokens = {
  ease: [0.23, 1, 0.32, 1] as [number, number, number, number],
  enter: 0.2,
  exit: 0.14,
  stagger: 0.018,
  spring: { type: 'spring', stiffness: 490, damping: 35, mass: 0.55 } as const,
}

export const screenVariants: Variants = {
  enter: ({ dir, reduce }) => ({ opacity: reduce ? 1 : 0, x: reduce ? 0 : dir * 14 }),
  center: ({ reduce }) => ({ opacity: 1, x: 0, transition: { duration: reduce ? 0 : motionTokens.enter, ease: motionTokens.ease } }),
  exit: ({ dir, reduce }) => ({
    opacity: 0, x: reduce ? 0 : -dir * 8, pointerEvents: 'none',
    transition: { duration: reduce ? 0 : motionTokens.exit, ease: motionTokens.ease },
  }),
}

export function useReveal(distance = 5) {
  const reduced = useReducedMotion()
  return {
    initial: { opacity: reduced ? 1 : 0, y: reduced ? 0 : distance },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: reduced ? 0 : distance / 2, transition: { duration: reduced ? 0 : motionTokens.exit } },
    transition: { duration: reduced ? 0 : motionTokens.enter, ease: motionTokens.ease },
  }
}
