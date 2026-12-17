import React, { useEffect, useState } from 'react'

import { NumericKeypad } from './NumericKeypad'
import { useSettings } from '../lib/settings'

type ActiveNumericField = {
  el: HTMLInputElement
  label: string
  value: string
  max: number
}

function isNumericQuantityInput(node: EventTarget | null): node is HTMLInputElement {
  if (!(node instanceof HTMLInputElement)) return false
  if (node.disabled || node.readOnly) return false
  return node.inputMode === 'numeric' || node.type.toLowerCase() === 'number'
}

function resolveLabel(el: HTMLInputElement): string {
  const aria = el.getAttribute('aria-label')?.trim()
  if (aria) return aria
  const labelSpan = el.closest('label')?.querySelector('span')?.textContent?.trim()
  if (labelSpan) return labelSpan
  return 'Production Qty'
}

/** Connects the floating NumericKeypad to any focused quantity input when enabled in Settings. */
export function GlobalNumericKeypad() {
  const { numericKeypad } = useSettings()
  const [active, setActive] = useState<ActiveNumericField | null>(null)

  useEffect(() => {
    if (!numericKeypad) {
      setActive(null)
      return
    }

    const openFor = (target: EventTarget | null) => {
      if (target instanceof Element && target.closest('[data-numeric-keypad="true"]')) return
      if (!isNumericQuantityInput(target)) {
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
          setActive(null)
        }
        return
      }
      const maxAttr = Number(target.max)
      setActive({
        el: target,
        label: resolveLabel(target),
        value: target.value,
        max: Number.isFinite(maxAttr) && maxAttr > 0 ? maxAttr : 99999999,
      })
    }

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target
      if (target instanceof Element && target.closest('[data-numeric-keypad="true"]')) return
      if (!isNumericQuantityInput(target)) setActive(null)
    }
    const onPointerUp = (e: PointerEvent) => openFor(e.target)
    const onFocusIn = (e: FocusEvent) => openFor(e.target)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null)
    }

    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('pointerup', onPointerUp, true)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('pointerup', onPointerUp, true)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [numericKeypad])

  const handleChange = (next: string) => {
    if (!active) return
    const { el } = active
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(el, next)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    setActive((prev) => (prev ? { ...prev, value: next } : null))
  }

  return (
    <NumericKeypad
      open={numericKeypad && !!active}
      activeEl={active?.el ?? null}
      label={active?.label ?? 'Production Qty'}
      value={active?.value ?? ''}
      max={active?.max ?? 99999999}
      onChange={handleChange}
      onClose={() => setActive(null)}
    />
  )
}
