import React from 'react'
import { useKeyboardField } from '../lib/useKeyboardField'
import { NumericKeypad } from './NumericKeypad'
import { VirtualKeyboard } from './VirtualKeyboard'

const REMARK_PHRASES = ['Tool change', 'Machine breakdown', 'Material issue', 'Power cut', 'Setting change', 'Waiting for material']

// One active field owns exactly one floating input panel.
export function FieldKeyboard() {
  const { active, change, close } = useKeyboardField()
  const el = active?.el
  const label = el?.getAttribute('aria-label') || el?.closest('label')?.querySelector('span')?.textContent?.trim()
  if (active && active.kind !== 'text' && el instanceof HTMLInputElement) {
    const max = Number(el.max)
    return (
      <NumericKeypad
        activeEl={el}
        label={label || 'Production Qty'}
        value={active.value}
        decimal={active.kind === 'decimal'}
        max={Number.isFinite(max) && max > 0 ? max : 99999999}
        onChange={change}
        onClose={close}
      />
    )
  }

  return (
    <VirtualKeyboard
      open={!!active}
      activeEl={el ?? null}
      isPassword={el instanceof HTMLInputElement && el.type === 'password'}
      label={label || 'Text Input'}
      value={active?.value ?? ''}
      maxLength={el && el.maxLength > 0 ? el.maxLength : 250}
      phrases={label && /remark|description/i.test(label) ? REMARK_PHRASES : []}
      initialCursor={el?.selectionStart ?? el?.value.length}
      onChange={change}
      onClose={close}
    />
  )
}
