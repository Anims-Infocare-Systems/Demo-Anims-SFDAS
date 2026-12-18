import { useCallback, useEffect, useLayoutEffect, useState } from 'react'

export type OverlayKind = 'numeric' | 'text' | 'native'
export type ShiftTarget = 'main' | 'modal' | null

export type OverlayShiftState = {
  target: ShiftTarget
  shiftY: number
  owner: OverlayKind | null
}

let shiftState: OverlayShiftState = { target: null, shiftY: 0, owner: null }
const shiftListeners = new Set<(s: OverlayShiftState) => void>()

export function setOverlayShift(target: ShiftTarget, shiftY: number, owner: OverlayKind) {
  const rounded = Math.round(shiftY)
  const next: OverlayShiftState =
    rounded === 0 ? { target: null, shiftY: 0, owner: null } : { target, shiftY: rounded, owner }
  if (shiftState.target === next.target && shiftState.shiftY === next.shiftY && shiftState.owner === next.owner) return
  shiftState = next
  shiftListeners.forEach((fn) => fn(shiftState))
}

export function clearOverlayShift(owner?: OverlayKind) {
  if (owner && shiftState.owner !== owner) return
  if (shiftState.target === null && shiftState.shiftY === 0) return
  shiftState = { target: null, shiftY: 0, owner: null }
  shiftListeners.forEach((fn) => fn(shiftState))
}

export function useOverlayShift() {
  const [snap, setSnap] = useState<OverlayShiftState>(shiftState)
  useEffect(() => {
    shiftListeners.add(setSnap)
    return () => {
      shiftListeners.delete(setSnap)
    }
  }, [])
  return snap
}

type RectLike = {
  top: number
  bottom: number
  left: number
  right: number
  width: number
  height: number
}

export type PlacementResult = {
  left: number
  top: number
  shiftY: number
}

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min
  return Math.min(Math.max(val, min), max)
}

/**
 * Computes non-overlapping viewport coordinates for the floating keypad/keyboard:
 * 1. Below the active field if sufficient space exists (min 16px gap).
 * 2. Above the active field if below space is insufficient.
 * 3. Temporarily shifts the form/modal (or docks beside compact numeric fields if needed)
 *    so the active field remains fully visible with at least a 16px gap.
 */
export function computeOverlayPlacement({
  fieldRect,
  overlayWidth,
  overlayHeight,
  viewportWidth,
  viewportHeight,
  viewportOffsetLeft = 0,
  viewportOffsetTop = 0,
  kind,
  inModal,
  appliedShiftY,
}: {
  fieldRect: RectLike
  overlayWidth: number
  overlayHeight: number
  viewportWidth: number
  viewportHeight: number
  viewportOffsetLeft?: number
  viewportOffsetTop?: number
  kind: 'numeric' | 'text'
  inModal: boolean
  appliedShiftY: number
}): PlacementResult {
  const isShort = viewportHeight <= 700
  const margin = isShort ? 10 : 14
  const gap = 18 // Strictly >= 16px gap between active field and keypad/keyboard

  // Recover the unshifted field rect so repeated measurements never oscillate.
  const unshifted: RectLike = {
    top: fieldRect.top - appliedShiftY,
    bottom: fieldRect.bottom - appliedShiftY,
    left: fieldRect.left,
    right: fieldRect.right,
    width: fieldRect.width,
    height: fieldRect.height,
  }

  const vvLeft = viewportOffsetLeft + margin
  const vvTop = viewportOffsetTop + margin
  const vvRight = viewportOffsetLeft + viewportWidth - margin
  const vvBottom = viewportOffsetTop + viewportHeight - margin

  const maxLeft = Math.max(vvLeft, vvRight - overlayWidth)
  const maxTop = Math.max(vvTop, vvBottom - overlayHeight)

  const preferredX =
    kind === 'numeric'
      ? clamp(unshifted.left + unshifted.width / 2 - overlayWidth / 2, vvLeft, maxLeft)
      : clamp(viewportOffsetLeft + (viewportWidth - overlayWidth) / 2, vvLeft, maxLeft)

  // 1. Display below the field if sufficient space is available.
  const belowTop = unshifted.bottom + gap
  if (belowTop + overlayHeight <= vvBottom) {
    return {
      left: Math.round(preferredX),
      top: Math.round(belowTop),
      shiftY: 0,
    }
  }

  // 2. Display above the field if sufficient space is available.
  const aboveTop = unshifted.top - gap - overlayHeight
  if (aboveTop >= vvTop) {
    return {
      left: Math.round(preferredX),
      top: Math.round(aboveTop),
      shiftY: 0,
    }
  }

  // 3. Neither below nor above has enough space: temporarily shift the form/modal
  //    upward so the active field sits >= 16px above the bottom-positioned overlay.
  const bottomTop = maxTop
  const neededShift = bottomTop - gap - unshifted.bottom // negative value
  const minSafeTop = inModal ? vvTop : vvTop + (isShort ? 56 : 64)
  const maxUpwardShift = -(unshifted.top - minSafeTop)

  if (neededShift >= maxUpwardShift) {
    return {
      left: Math.round(preferredX),
      top: Math.round(bottomTop),
      shiftY: Math.round(neededShift),
    }
  }

  // If shifting up would push the field past the top/header on very compact screens:
  // For compact numeric keypad, dock cleanly to the right or left side if clear.
  if (kind === 'numeric') {
    const rightX = maxLeft
    const leftX = vvLeft
    const rightClear = unshifted.right + gap <= rightX
    const leftClear = leftX + overlayWidth + gap <= unshifted.left
    if (rightClear || leftClear) {
      const sideX = rightClear ? rightX : leftX
      const sideTop = clamp(unshifted.top + unshifted.height / 2 - overlayHeight / 2, vvTop, maxTop)
      return { left: Math.round(sideX), top: Math.round(sideTop), shiftY: 0 }
    }
  }

  // Otherwise dock at top and shift down slightly if needed so field stays below overlay.
  const downShift = Math.max(0, vvTop + overlayHeight + gap - unshifted.top)
  if (unshifted.bottom + downShift <= vvBottom) {
    return {
      left: Math.round(preferredX),
      top: Math.round(vvTop),
      shiftY: Math.round(downShift),
    }
  }

  // Ultimate fallback: clamp upward shift to viewport top so field top is always visible.
  return {
    left: Math.round(preferredX),
    top: Math.round(bottomTop),
    shiftY: Math.round(Math.min(0, -(unshifted.top - vvTop))),
  }
}

function getFieldAnchorRect(el: HTMLElement): DOMRect {
  const compound = el.closest('.focus-within\\:border-accent')
  return (compound instanceof HTMLElement ? compound : el).getBoundingClientRect()
}

function readVisualViewport() {
  const vv = typeof window !== 'undefined' ? window.visualViewport : null
  return {
    width: vv ? vv.width : window.innerWidth,
    height: vv ? vv.height : window.innerHeight,
    offsetLeft: vv ? vv.offsetLeft : 0,
    offsetTop: vv ? vv.offsetTop : 0,
  }
}

/**
 * Tracks the active input element, VisualViewport, and overlay dimensions,
 * returning non-overlapping fixed coordinates and applying temporary form/modal shift.
 */
export function useOverlayPlacement({
  open,
  kind,
  activeEl,
  overlayRef,
  fallbackSize,
  dragX,
  dragY,
}: {
  open: boolean
  kind: 'numeric' | 'text'
  activeEl: HTMLElement | null
  overlayRef: React.RefObject<HTMLDivElement | null>
  fallbackSize: { width: number; height: number }
  dragX: { set: (value: number) => void }
  dragY: { set: (value: number) => void }
}) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  const recalc = useCallback(() => {
    if (!open || !activeEl || !activeEl.isConnected) return
    const vv = readVisualViewport()
    const box = overlayRef.current
    const overlayWidth = box && box.offsetWidth > 40 ? box.offsetWidth : fallbackSize.width
    const overlayHeight = box && box.offsetHeight > 40 ? box.offsetHeight : fallbackSize.height
    const inModal = !!activeEl.closest('[role="dialog"]')
    const target: ShiftTarget = inModal ? 'modal' : 'main'
    const appliedShiftY = shiftState.target === target ? shiftState.shiftY : 0

    const result = computeOverlayPlacement({
      fieldRect: getFieldAnchorRect(activeEl),
      overlayWidth,
      overlayHeight,
      viewportWidth: vv.width,
      viewportHeight: vv.height,
      viewportOffsetLeft: vv.offsetLeft,
      viewportOffsetTop: vv.offsetTop,
      kind,
      inModal,
      appliedShiftY,
    })

    setPos((prev) => (prev && prev.left === result.left && prev.top === result.top ? prev : { left: result.left, top: result.top }))
    setOverlayShift(target, result.shiftY, kind)
  }, [open, kind, activeEl, overlayRef, fallbackSize.width, fallbackSize.height])

  useLayoutEffect(() => {
    if (!open || !activeEl) {
      setPos(null)
      clearOverlayShift(kind)
      return
    }
    recalc()
    const raf = window.requestAnimationFrame(() => recalc())
    return () => window.cancelAnimationFrame(raf)
  }, [open, activeEl, kind, recalc])

  useEffect(() => {
    if (!open || !activeEl) return
    // Drag constraints rebase their offsets on resize. Re-anchor to the field
    // after that pass, using the new viewport instead of the old drag offset.
    let frame = 0
    const onViewportChange = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        dragX.set(0)
        dragY.set(0)
        recalc()
      })
    }
    window.addEventListener('resize', onViewportChange)
    const vv = window.visualViewport
    vv?.addEventListener('resize', onViewportChange)
    vv?.addEventListener('scroll', onViewportChange)

    const node = overlayRef.current
    const ro = node && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => recalc()) : null
    if (ro && node) ro.observe(node)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onViewportChange)
      vv?.removeEventListener('resize', onViewportChange)
      vv?.removeEventListener('scroll', onViewportChange)
      ro?.disconnect()
    }
  }, [open, activeEl, overlayRef, recalc, dragX, dragY])

  useEffect(() => {
    return () => clearOverlayShift(kind)
  }, [kind])

  return pos
}

/**
 * When a native OS keyboard shrinks VisualViewport (and no custom keypad owns the shift),
 * temporarily shift the form or modal so the focused input stays visible with >= 16px gap.
 */
export function useNativeViewportShift() {
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    if (!vv) return

    const update = () => {
      if (shiftState.owner && shiftState.owner !== 'native') return
      const active = document.activeElement
      const isEditable = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement
      const keyboardLikelyOpen = window.innerHeight - vv.height > 80

      // Android's resizes-content mode shrinks both viewports together.
      // Scroll the existing pane when the keyboard reduces the available height.
      if (isEditable && !keyboardLikelyOpen && window.innerHeight < 600) {
        active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }

      if (!isEditable || !keyboardLikelyOpen) {
        clearOverlayShift('native')
        return
      }

      const inModal = !!active.closest('[role="dialog"]')
      const target: ShiftTarget = inModal ? 'modal' : 'main'
      const applied = shiftState.target === target && shiftState.owner === 'native' ? shiftState.shiftY : 0
      const rect = getFieldAnchorRect(active)
      const unshiftedBottom = rect.bottom - applied
      const safeBottom = vv.offsetTop + vv.height - 18

      if (unshiftedBottom > safeBottom) {
        setOverlayShift(target, safeBottom - unshiftedBottom, 'native')
      } else {
        clearOverlayShift('native')
      }
    }

    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    document.addEventListener('focusin', update, true)
    document.addEventListener('focusout', update, true)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      document.removeEventListener('focusin', update, true)
      document.removeEventListener('focusout', update, true)
      clearOverlayShift('native')
    }
  }, [])
}
