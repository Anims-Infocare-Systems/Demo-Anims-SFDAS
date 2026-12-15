import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'

/** Rotating scalloped success seal with a stationary 3D checkmark overlay. */
export function SuccessBadge() {
  const reduced = useReducedMotion()

  return (
    <div className="relative size-[82px] shrink-0 select-none brightness-[1.15] saturate-[1.08] short:size-[74px]">
      <motion.img
        src="/success-badge-bg.png"
        alt=""
        aria-hidden="true"
        draggable={false}
        animate={reduced ? undefined : { rotate: 360 }}
        transition={reduced ? undefined : { duration: 12, ease: 'linear', repeat: Infinity }}
        className="size-full object-contain"
      />
      <img
        src="/success-badge-tick.png"
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-0 size-full object-contain drop-shadow-[0_2px_3px_rgba(90,26,0,0.38)]"
      />
    </div>
  )
}
