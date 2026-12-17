import React from 'react'
import { Calculator, KeyRound, Keyboard, Palette, X } from 'lucide-react'

import { Modal } from './Modal'
import {
  closeSettingsModal,
  setTheme,
  setNumericKeypadEnabled,
  setPinLoginEnabled,
  setVirtualKeyboardEnabled,
  useSettings,
} from '../lib/settings'

/** Application settings modal accessed from the top-right navigation menu. */
export function SettingsModal() {
  const { modalOpen, virtualKeyboard, numericKeypad, pinLogin, theme } = useSettings()

  return (
    <Modal open={modalOpen} onDismiss={closeSettingsModal} className="max-w-[460px]">
      <div className="flex items-center justify-between border-b border-line bg-surface-2 px-6 py-4">
        <h2 className="text-[18px] font-extrabold tracking-tight text-ink">Settings</h2>
        <button
          type="button"
          onClick={closeSettingsModal}
          aria-label="Close settings"
          className="flex size-9 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-surface hover:text-ink"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex flex-col gap-3 overflow-y-auto p-6">
        <SettingToggle
          icon={<Keyboard className="size-7" aria-hidden="true" />}
          title="Virtual Keyboard"
          description="Show the on-screen touch keyboard when tapping text fields."
          checked={virtualKeyboard}
          ariaLabel="Enable Virtual Keyboard"
          onToggle={() => setVirtualKeyboardEnabled(!virtualKeyboard)}
        />

        <SettingToggle
          icon={<Calculator className="size-7" aria-hidden="true" />}
          title="Numeric Keypad"
          description="Show the on-screen numeric keypad when tapping quantity fields."
          checked={numericKeypad}
          ariaLabel="Enable Numeric Keypad"
          onToggle={() => setNumericKeypadEnabled(!numericKeypad)}
        />

        <SettingToggle
          icon={<KeyRound className="size-7" aria-hidden="true" />}
          title="PIN Login"
          description="Use a 4-digit touch PIN keypad on the sign-in screen instead of a password."
          checked={pinLogin}
          ariaLabel="Enable PIN Login"
          onToggle={() => setPinLoginEnabled(!pinLogin)}
        />

        <SettingToggle
          icon={<Palette className="size-7" aria-hidden="true" />}
          title="Blue Theme"
          description="Use navy headers, royal blue actions and light surfaces."
          checked={theme === 'blue'}
          ariaLabel="Enable Blue Theme"
          onToggle={() => setTheme(theme === 'blue' ? 'default' : 'blue')}
        />
      </div>
    </Modal>
  )
}

function SettingToggle({
  icon,
  title,
  description,
  checked,
  ariaLabel,
  onToggle,
}: {
  icon: React.ReactNode
  title: string
  description: string
  checked: boolean
  ariaLabel: string
  onToggle: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface-2/60 p-4">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center text-accent">{icon}</div>
        <div className="min-w-0">
          <div className="text-[15px] font-bold text-ink">{title}</div>
          <p className="mt-0.5 text-[13px] font-medium text-ink-3">{description}</p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        onClick={onToggle}
        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          checked ? 'bg-accent' : 'bg-line-strong'
        }`}
      >
        <span
          className={`size-6 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  )
}
