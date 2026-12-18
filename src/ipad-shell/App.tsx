import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { motionTokens } from '../shared/lib/motion'
import { LoginSkeleton } from '../shared/components/Loading'
import React, { useEffect, useRef, useState } from 'react'
import { Maximize2, RotateCcw, Tablet } from 'lucide-react'

const IPAD_WIDTH = 1024
const IPAD_HEIGHT = 838

// Measured inner bounds of the grey screen region in public/ipad-frame.png.
const SCREEN_X = 107
const SCREEN_Y = 104.5
const SCREEN_W = 832
const SCREEN_H = 620.5
const SCREEN_RADIUS = 6.5

// Logical tablet viewport matching the prototype's landscape layout.
const APP_W = 1280
const APP_H = 954

export default function IpadShell() {
  const reduced = useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const [stageSize, setStageSize] = useState({ width: IPAD_WIDTH, height: IPAD_HEIGHT })
  const [loadedKey, setLoadedKey] = useState(-1)
  const [reloadKey, setReloadKey] = useState(0)
  const [hideTablet, setHideTablet] = useState(false)

  useEffect(() => {
    const el = stageRef.current
    if (!el) return

    const update = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height })
      }
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const ipadScale = Math.min(stageSize.width / IPAD_WIDTH, stageSize.height / IPAD_HEIGHT)
  const frameW = IPAD_WIDTH * ipadScale
  const frameH = IPAD_HEIGHT * ipadScale

  const slotLeft = SCREEN_X * ipadScale
  const slotTop = SCREEN_Y * ipadScale
  const slotW = SCREEN_W * ipadScale
  const slotH = SCREEN_H * ipadScale
  const slotRadius = SCREEN_RADIUS * ipadScale

  const appScaleX = slotW / APP_W
  const appScaleY = slotH / APP_H

  const previewScale = Math.min(stageSize.width / APP_W, stageSize.height / APP_H)
  const previewW = APP_W * previewScale
  const previewH = APP_H * previewScale

  const screenScaleX = hideTablet ? previewScale : appScaleX
  const screenScaleY = hideTablet ? previewScale : appScaleY

  return (
    <div className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden industrial-background p-3 sm:p-5">
      <div ref={stageRef} className="relative flex h-full w-full items-center justify-center">
        <div
          className="relative shrink-0 select-none"
          style={hideTablet ? { width: previewW, height: previewH } : { width: frameW, height: frameH }}
        >
          {!hideTablet && (
            <img
              src="/ipad-frame.png"
              alt="iPad mockup"
              draggable={false}
              className="pointer-events-none block h-full w-full select-none"
            />
          )}

          <div
            className="absolute z-10 overflow-hidden bg-canvas"
            style={
              hideTablet
                ? {
                    left: 0,
                    top: 0,
                    width: previewW,
                    height: previewH,
                    borderRadius: 12,
                    boxShadow: '0 12px 36px rgba(22, 22, 22, 0.14), 0 0 0 1px rgba(22, 22, 22, 0.08)',
                  }
                : {
                    left: slotLeft,
                    top: slotTop,
                    width: slotW,
                    height: slotH,
                    borderRadius: slotRadius,
                    boxShadow: 'inset 0 0 0 1px rgba(9, 9, 9, 0.9)',
                  }
            }
          >
            <iframe
              onLoad={() => setLoadedKey(reloadKey)}
              key={reloadKey}
              src="/pages/anims-bms/"
              title="ANIMS SFDAS Production Inspection"
              className="block border-0 bg-canvas"
              style={{
                width: APP_W,
                height: APP_H,
                transform: `scale(${screenScaleX}, ${screenScaleY})`,
                transformOrigin: 'top left',
              }}
            />
            <AnimatePresence initial={false}>
              {loadedKey !== reloadKey && (
                <motion.div
                  key={reloadKey}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduced ? 0 : motionTokens.exit }}
                  className="pointer-events-none absolute inset-0 origin-top-left"
                  style={{ width: APP_W, height: APP_H, scaleX: screenScaleX, scaleY: screenScaleY }}
                >
                  <LoginSkeleton />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="fixed bottom-3 right-3 z-20 flex items-center gap-1.5 rounded-full border border-line bg-surface/90 p-1 shadow-sm backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <RotateCcw className="size-3.5" />
          Restart Flow
        </button>
        <button
          type="button"
          aria-pressed={hideTablet}
          onClick={() => setHideTablet((v) => !v)}
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold transition-colors ${
            hideTablet ? 'bg-accent text-white hover:bg-accent-hover' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
          }`}
        >
          <Tablet className="size-3.5" />
          {hideTablet ? 'Show Tablet' : 'Hide Tablet'}
        </button>
        <a
          href="/pages/anims-bms/"
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-chrome px-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-rail-hover"
        >
          <Maximize2 className="size-3.5" />
          Fullscreen
        </a>
      </div>
    </div>
  )
}


