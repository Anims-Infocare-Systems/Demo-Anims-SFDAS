import { useEffect, useState } from 'react'
import { useIsPresent } from 'framer-motion'
import { useSettings } from './settings'

type Field = HTMLInputElement | HTMLTextAreaElement
type Kind = 'numeric' | 'decimal' | 'text'
type Target = { el: Field; kind: Kind; value: string }

function classify(el: Field): Kind | null {
  if (el.disabled || el.readOnly || el.closest('[inert]')) return null
  const mode = el.inputMode
  if (el instanceof HTMLTextAreaElement) return 'text'
  if (mode === 'decimal') return 'decimal'
  if (mode === 'numeric' || el.type === 'number') return 'numeric'
  return ['text', 'password', 'search', 'email', 'url', 'tel'].includes(el.type) ? 'text' : null
}

export function useKeyboardField() {
  const { numericKeypad, virtualKeyboard } = useSettings()
  const present = useIsPresent()
  const enabled = present && (numericKeypad || virtualKeyboard)
  const [active, setActive] = useState<Target | null>(null)

  useEffect(() => {
    if (!enabled) {
      setActive(null)
      return
    }
    let field: Field | null = null
    let mode: string | null = null
    let type: Kind | null = null
    function release() {
      if (!field) return
      if (mode == null) field.removeAttribute('inputmode')
      else field.setAttribute('inputmode', mode)
      type = null
      field = null
    }
    function handle(event: Event) {
      const el = event.target
      if (el instanceof Element && el.closest('[data-numeric-keypad], [data-virtual-keyboard]')) return
      if (el !== field) {
        release()
        setActive(null)
      }
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return
      if (field !== el) {
        type = classify(el)
        if (!type || !(type === 'text' ? virtualKeyboard : numericKeypad)) return
        field = el
        mode = el.getAttribute('inputmode')
        el.inputMode = 'none'
      }
      const kind = type
      if (!kind) return
      // A tap on an already focused field will not fire a second focus event.
      if (event.type === 'focus' || el === document.activeElement) {
        setActive(prev => prev?.el === el ? prev : { el, kind, value: el.value })
      }
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setActive(null)
    }
    const events = ['pointerdown', 'focus']
    for (const name of events) document.addEventListener(name, handle, true)
    document.addEventListener('keydown', escape, true)
    return () => {
      release()
      for (const name of events) document.removeEventListener(name, handle, true)
      document.removeEventListener('keydown', escape, true)
    }
  }, [enabled, numericKeypad, virtualKeyboard])

  function change(value: string) {
    if (!active) return
    const { el } = active
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    setActive(prev => prev && { ...prev, value: el.value })
  }

  return { active: enabled ? active : null, change, close: () => setActive(null) }
}
