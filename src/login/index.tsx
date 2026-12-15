import { useSubmission } from '../shared/lib/useSubmission'
import { useSettings } from '../shared/lib/settings'
import React, { useState } from 'react'
import { AlertCircle, Delete, Eye, EyeOff, LogIn } from 'lucide-react'

import { Logo } from '../shared/components/Logo'
import { Button } from '../shared/components/Button'
import { Field, TextInput } from '../shared/components/Field'
import { ToastViewport, showToast } from '../shared/components/Toast'

type Props = Partial<typeof args> & { onLogin?: (userId: string) => void | Promise<void> }

const PIN_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'] as const

export default function Login(props: Props) {
  const { state, userId: initialUser, onLogin } = { ...args, ...props }
  const { pinLogin } = useSettings()
  const [userId, setUserId] = useState(initialUser)
  const [password, setPassword] = useState(state === 'default' ? '' : 'password')
  const [pin, setPin] = useState('')
  const [show, setShow] = useState(false)
  const { pending, failure, run } = useSubmission()
  const signingIn = state === 'signing-in' || pending
  const [error, setError] = useState(state === 'error' ? 'Invalid User ID or password. Try again.' : '')

  const pressPinKey = (key: string) => {
    if (signingIn) return
    if (error) setError('')
    if (key === 'clear') {
      setPin('')
      return
    }
    if (key === 'back') {
      setPin((prev) => prev.slice(0, -1))
      return
    }
    setPin((prev) => (prev.length < 4 ? prev + key : prev))
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (signingIn) return
    if (pinLogin) {
      if (!userId.trim() || pin.length < 4) {
        const msg =
          !userId.trim() && pin.length < 4
            ? 'Enter your User ID and 4-digit PIN.'
            : !userId.trim()
              ? 'Enter your User ID.'
              : 'Enter a 4-digit PIN.'
        setError(msg)
        showToast(msg)
        return
      }
    } else if (!userId.trim() || !password) {
      const msg = !userId.trim() && !password ? 'Enter your User ID and password.' : !userId.trim() ? 'Enter your User ID.' : 'Enter your password.'
      setError(msg)
      showToast(msg)
      return
    }
    setError('')
    void run(() => onLogin?.(userId.trim()))
  }

  return (
    <main className="flex h-screen w-full items-center justify-center overflow-hidden industrial-background p-6 short:p-3">
      <div className="flex w-full max-w-[420px] flex-col items-center gap-5 short:gap-3">
        <Logo tone="dark" />

        <form onSubmit={submit} className="w-full rounded-2xl bg-surface p-7 short:p-5 sign-in-shadow">
          <h1 className="text-[22px] font-bold tracking-tight text-ink short:text-[20px]">Operator sign in</h1>
          <p className="mt-1 text-[14px] font-medium text-ink-3">
            {pinLogin ? 'Enter your User ID and any 4-digit PIN.' : 'Use the ID on your employee badge.'}
          </p>

          <div className="mt-5 flex flex-col gap-4 short:mt-3 short:gap-2.5">
            <Field label="User ID">
              <TextInput
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="e.g. EMP-1042"
                autoComplete="username"
                autoCapitalize="characters"
                invalid={!!error && !userId}
              />
            </Field>

            {pinLogin ? (
              <div className="flex flex-col gap-2.5 short:gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-ink-2">4-Digit PIN</span>
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? 'Hide PIN' : 'Show PIN'}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-[12.5px] font-semibold text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    {show ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                    {show ? 'Hide' : 'Show'}
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="4-Digit PIN"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (/^\d$/.test(e.key)) {
                      e.preventDefault()
                      pressPinKey(e.key)
                    } else if (e.key === 'Backspace') {
                      e.preventDefault()
                      pressPinKey('back')
                    }
                  }}
                  className="grid grid-cols-4 gap-2.5 outline-none"
                >
                  {[0, 1, 2, 3].map((idx) => {
                    const digit = pin[idx]
                    const isCurrent = idx === pin.length && pin.length < 4
                    const hasError = !!error && pin.length < 4
                    return (
                      <div
                        key={idx}
                        className={`flex h-12 items-center justify-center rounded-xl border-2 text-[22px] font-extrabold tabular-nums transition-colors duration-150 short:h-10 ${
                          hasError
                            ? 'border-rej bg-rej-soft text-rej'
                            : isCurrent
                              ? 'border-accent bg-surface text-ink'
                              : digit
                                ? 'border-line-strong bg-surface-2 text-ink'
                                : 'border-line bg-surface-2/60 text-ink-3'
                        }`}
                      >
                        {digit ? (show ? digit : '•') : ''}
                      </div>
                    )
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-0.5 short:gap-1.5">
                  {PIN_KEYS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      disabled={signingIn}
                      onClick={() => pressPinKey(k)}
                      aria-label={k === 'back' ? 'Backspace' : k === 'clear' ? 'Clear' : k}
                      className="flex h-11 items-center justify-center rounded-xl bg-surface-2 text-[19px] font-bold tabular-nums text-ink transition-[background-color,color,transform] duration-100 hover:bg-readonly focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.96] active:bg-accent active:text-white disabled:opacity-45 short:h-9 short:text-[17px]"
                    >
                      {k === 'back' ? (
                        <Delete className="size-5" aria-hidden="true" />
                      ) : k === 'clear' ? (
                        <span className="text-[13.5px] font-semibold">Clear</span>
                      ) : (
                        k
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <Field label="Password">
                <div className="relative">
                  <TextInput
                    type={show ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    className="pr-14"
                    invalid={!!error && !password}
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 transition-colors duration-150 hover:text-ink"
                  >
                    {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
              </Field>
            )}
          </div>

          {(error || failure) && (
            <p role="alert" className="mt-3 flex items-center gap-2 rounded-lg bg-rej-soft px-3 py-2 text-[13px] font-semibold text-rej">
              <AlertCircle className="size-4 shrink-0" />
              {error || failure}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" loading={signingIn} icon={<LogIn className="size-5" />} className="mt-5 w-full short:mt-3">
            {signingIn ? 'Signing in…' : 'Login'}
          </Button>
        </form>
      </div>
      <ToastViewport />
    </main>
  )
}

export const args = {
  state: 'default',
  userId: 'EMP-1042',
}

export const argTypes = {
  state: { control: 'select', options: ['default', 'error', 'signing-in'] },
  userId: { control: 'text' },
}
