import React, { useEffect, useState } from 'react'

import { VirtualKeyboard } from './VirtualKeyboard'
import { useSettings } from '../lib/settings'

type ActiveField = {
  el: HTMLInputElement | HTMLTextAreaElement
  label: string
  value: string
  maxLength: number
  cursor: number
  phrases: string[]
  isPassword: boolean
}

const REMARK_PHRASES = ['Tool change', 'Machine breakdown', 'Material issue', 'Power cut', 'Setting change', 'Waiting for material']

function isTextEditable(node: EventTarget | null): node is HTMLInputElement | HTMLTextAreaElement {
  if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)) return false
  if (node.disabled || node.readOnly) return false
  if (node instanceof HTMLInputElement) {
    const t = (node.type || 'text').toLowerCase()
    if (!['text', 'password', 'search', 'email', 'url', 'tel'].includes(t)) return false
    if (node.inputMode === 'numeric') return false
  }
  return true
}

function resolveLabel(el: HTMLInputElement | HTMLTextAreaElement): string {
  return el.getAttribute('aria-label') || el.closest('label')?.querySelector('span')?.textContent?.trim() || 'Text Input'
}

/** Connects the floating VirtualKeyboard to any focused text field when enabled in Settings. */
export function GlobalVirtualKeyboard() {
  const { virtualKeyboard } = useSettings()
  const [active, setActive] = useState<ActiveField | null>(null)

  useEffect(() => {
    if (!virtualKeyboard) {
      setActive(null)
      return
    }

    const openFor = (target: EventTarget | null) => {
      if (target instanceof Element && target.closest('[data-virtual-keyboard="true"]')) return
      if (!isTextEditable(target)) {
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
          setActive(null)
        }
        return
      }
      const label = resolveLabel(target)
      const isRemark = /remark|description/i.test(label)
      setActive({
        el: target,
        label,
        value: target.value,
        maxLength: target.maxLength > 0 ? target.maxLength : 250,
        cursor: target.selectionStart ?? target.value.length,
        phrases: isRemark ? REMARK_PHRASES : [],
        isPassword: target instanceof HTMLInputElement && target.type.toLowerCase() === 'password',
      })
    }

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target
      if (target instanceof Element && target.closest('[data-virtual-keyboard="true"]')) return
      if (!isTextEditable(target)) setActive(null)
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
  }, [virtualKeyboard])

  const handleChange = (next: string) => {
    if (!active) return
    const { el } = active
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
    setter?.call(el, next)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    setActive((prev) => (prev ? { ...prev, value: next } : null))
  }

  return (
    <VirtualKeyboard
      open={virtualKeyboard && !!active}
      activeEl={active?.el ?? null}
      isPassword={active?.isPassword ?? false}
      label={active?.label ?? ''}
      value={active?.value ?? ''}
      maxLength={active?.maxLength ?? 250}
      phrases={active?.phrases ?? []}
      initialCursor={active?.cursor}
      onChange={handleChange}
      onClose={() => setActive(null)}
    />
  )
}
