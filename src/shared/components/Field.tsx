import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Lock } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

/** Label + control + optional error. Every form field on the shop floor goes through this. */
export function Field({
  label,
  required,
  error,
  hint,
  className,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  hint?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <label className={twMerge('flex min-w-0 flex-col gap-1.5 short:gap-1', className)}>
      <span className="flex items-center gap-1 text-[14px] font-semibold text-ink-2 short:text-[13px]">
        {label}
        {required && <span className="text-accent">*</span>}
        {hint && <span className="ml-auto text-[13px] font-medium text-ink-3">{hint}</span>}
      </span>
      {children}
      {error && <span role="alert" className="text-[13px] font-semibold text-rej">{error}</span>}
    </label>
  )
}

const CONTROL =
  'h-12 short:h-11 w-full min-w-0 rounded-lg border bg-surface px-3.5 text-[16px] font-medium text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-ink-3 focus:border-accent focus:ring-3 focus:ring-accent/15'

export function TextInput({ invalid, className, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input {...rest} className={twMerge(CONTROL, invalid ? 'border-rej' : 'border-line-strong', className)} />
}

type SelectOption = {
  value: string
  label: string
  disabled?: boolean
  accentText?: string
}

type SelectInputProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'children' | 'onChange'> & {
  invalid?: boolean
  children?: React.ReactNode
  onChange?: (e: { target: { value: string } }) => void
}

export function SelectInput({
  invalid,
  className,
  children,
  value = '',
  disabled,
  onChange,
  'aria-label': ariaLabel,
}: SelectInputProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{
    top?: number
    bottom?: number
    left: number
    minWidth: number
    maxHeight: number
    placement: 'below' | 'above'
  }>({
    top: 0,
    left: 0,
    minWidth: 160,
    maxHeight: 220,
    placement: 'below',
  })
  const listId = useId()

  const options = useMemo<SelectOption[]>(() => {
    const items: SelectOption[] = []
    React.Children.forEach(children, (child) => {
      if (!React.isValidElement(child) || child.type !== 'option') return
      const props = child.props as { value?: string | number; disabled?: boolean; children?: React.ReactNode; 'data-accent-text'?: string }
      const text = React.Children.toArray(props.children)
        .map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : ''))
        .join('')
      items.push({
        value: props.value !== undefined ? String(props.value) : text,
        label: text,
        disabled: props.disabled,
        accentText: props['data-accent-text'],
      })
    })
    return items
  }, [children])

  const currentValue = String(value ?? '')
  const selected = options.find((o) => o.value === currentValue) ?? options[0]
  const isPlaceholder = !currentValue

  const updatePos = () => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const gap = 6
    const edgePad = 12
    const spaceBelow = window.innerHeight - rect.bottom - gap - edgePad
    const spaceAbove = rect.top - gap - edgePad
    const estimatedHeight = Math.min(240, Math.max(48, options.length * 42 + 12))
    const openAbove = spaceBelow < estimatedHeight && spaceAbove > spaceBelow
    const maxHeight = Math.max(100, Math.min(240, openAbove ? spaceAbove : spaceBelow))
    const left = Math.max(edgePad, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 200) - edgePad))
    setPos({
      top: openAbove ? undefined : rect.bottom + gap,
      bottom: openAbove ? window.innerHeight - rect.top + gap : undefined,
      left,
      minWidth: rect.width,
      maxHeight,
      placement: openAbove ? 'above' : 'below',
    })
  }

  useLayoutEffect(() => {
    if (!open) return
    updatePos()
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    return () => {
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const selectOption = (opt: SelectOption) => {
    if (opt.disabled) return
    onChange?.({ target: { value: opt.value } })
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={twMerge('relative min-w-0', className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={twMerge(
          'flex h-12 short:h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg border bg-surface px-3.5 text-left text-[15px] outline-none transition-[border-color,box-shadow,background-color] duration-150',
          disabled ? 'cursor-not-allowed bg-readonly text-ink-3' : 'cursor-pointer hover:border-ink-3',
          invalid
            ? 'border-rej'
            : open
              ? 'border-[var(--blue-accent,#e38652)] shadow-[0_0_0_2px_var(--focus-tint,rgba(221,83,9,0.14))]'
              : 'border-line-strong',
        )}
      >
        <span className={twMerge('min-w-0 flex-1 truncate', isPlaceholder ? 'font-medium text-ink-3' : 'font-semibold text-ink')}>
          {selected?.label ?? ''}
          {selected?.accentText && (
            <span className="font-bold tabular-nums text-accent-hover"> - {selected.accentText}</span>
          )}
        </span>
        <ChevronDown
          className={twMerge(
            'size-4 shrink-0 text-ink transition-transform duration-150',
            disabled && 'text-ink-3',
            open && 'rotate-180',
          )}
        />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={menuRef}
                id={listId}
                role="listbox"
                initial={{ opacity: 0, y: pos.placement === 'above' ? 4 : -4, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: pos.placement === 'above' ? 4 : -4, scale: 0.99, transition: { duration: 0.12 } }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                style={{
                  position: 'fixed',
                  top: pos.top,
                  bottom: pos.bottom,
                  left: pos.left,
                  minWidth: pos.minWidth,
                  maxWidth: 340,
                }}
                className="z-50 overflow-hidden rounded-[14px] border border-[rgba(36,30,23,0.08)] bg-surface py-1.5 shadow-[0_8px_24px_rgba(36,30,23,0.10)]"
              >
                <div
                  style={{ maxHeight: pos.maxHeight }}
                  className="overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:my-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--blue-accent,#e68a57)]"
                >
                  {options.map((opt) => {
                    const isSelected = opt.value === currentValue
                    return (
                      <button
                        key={`${opt.value}-${opt.label}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onClick={() => selectOption(opt)}
                        className={twMerge(
                          'flex min-h-[40px] w-full items-center px-3.5 py-2 text-left text-[15px] transition-colors duration-100',
                          isSelected
                            ? 'bg-cream font-medium text-ink'
                            : 'font-medium text-ink hover:bg-accent-soft/60',
                          opt.disabled && 'cursor-not-allowed opacity-50',
                        )}
                      >
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {opt.label}
                          {opt.accentText && (
                            <span className="font-bold tabular-nums text-accent-hover"> - {opt.accentText}</span>
                          )}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  )
}

export { DateInput, type DateInputProps } from './DatePicker'
export { TimeInput, type TimeInputProps } from './TimePicker'

/** Read-only value the operator cannot change — filled #readonly surface with a lock. */
export function ReadOnlyValue({ value, className, mono }: { value: React.ReactNode; className?: string; mono?: boolean }) {
  return (
    <div
      className={twMerge(
        'flex h-12 short:h-11 min-w-0 items-center gap-2 rounded-lg border border-transparent bg-readonly px-3.5 text-[15.5px] font-semibold text-ink',
        mono && 'tabular-nums',
        className,
      )}
    >
      <span className="min-w-0 flex-1 truncate">{value || '—'}</span>
      <Lock className="size-3.5 shrink-0 text-ink-3" />
    </div>
  )
}
