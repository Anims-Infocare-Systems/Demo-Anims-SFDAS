import { useSubmission } from '../shared/lib/useSubmission'
import { useSettings } from '../shared/lib/settings'
import { motionTokens } from '../shared/lib/motion'
import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Delete, Eye, EyeOff, LogIn } from 'lucide-react'

import { Logo } from '../shared/components/Logo'
import { Button } from '../shared/components/Button'
import { Field, SelectInput, TextInput } from '../shared/components/Field'
import { GlobalNumericKeypad } from '../shared/components/GlobalNumericKeypad'
import { GlobalVirtualKeyboard } from '../shared/components/GlobalVirtualKeyboard'
import { ToastViewport, showToast } from '../shared/components/Toast'
import { EMPLOYEES, QUALITY_EMPLOYEES, employeeById, hasProductionAccess, hasQualityAccess, type Employee } from '../shared/data/mock'
import { useNativeViewportShift, useOverlayShift } from '../shared/lib/inputOverlay'

type Props = Partial<typeof args> & {
  onLogin?: (userId: string) => void | Promise<void>
  access?: 'Production' | 'Quality'
  lockEmployee?: boolean
  onCancel?: () => void
}

function employeeLabel(emp: Employee) {
  const roles = [hasProductionAccess(emp) && 'Operator', hasQualityAccess(emp) && 'Quality']
  return `${emp.id} · ${emp.name} (${roles.filter(Boolean).join(', ')})`
}

const DEMO_CODE = '0000'
const PIN_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'] as const

type PinStatus = 'idle' | 'success' | 'error'

export default function Login(props: Props) {
  const { state, userId: initialUser, onLogin, access, onCancel } = { ...args, ...props }
  const settings = useSettings()
  const pinLogin = !!access || settings.pinLogin
  const employees = access === 'Quality' ? QUALITY_EMPLOYEES
    : access === 'Production' ? EMPLOYEES.filter(hasProductionAccess) : EMPLOYEES
  const { target: shiftTarget, shiftY } = useOverlayShift()
  useNativeViewportShift()
  const reduced = useReducedMotion()
  const [userId, setUserId] = useState(() => initialUser || (access ? (employees[0]?.id ?? '') : ''))
  const [password, setPassword] = useState(state === 'default' ? '' : 'password')
  const [pin, setPin] = useState('')
  const [pinStatus, setPinStatus] = useState<PinStatus>('idle')
  const [show, setShow] = useState(false)
  const { pending, failure, run } = useSubmission()
  const signingIn = state === 'signing-in' || pending
  const [error, setError] = useState(state === 'error' ? 'Invalid User ID or password. Try again.' : '')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelPinTimer = () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = null
  }

  useEffect(() => {
    setPin('')
    setPinStatus('idle')
    return cancelPinTimer
  }, [pinLogin])

  const verifyPin = (candidate: string) => {
    cancelPinTimer()
    if (!userId.trim()) {
      setError('Select your Employee ID.')
      showToast('Select your Employee ID.')
      return
    }
    const employee = employeeById(userId)
    if (employee && employees.includes(employee) && candidate === DEMO_CODE) {
      setError('')
      setPinStatus('success')
      timerRef.current = setTimeout(async () => {
        await run(() => onLogin?.(userId.trim()))
        // A rejected sign-in leaves this screen mounted. Allow another attempt.
        setPin('')
        setPinStatus('idle')
      }, reduced ? 80 : 450)
    } else {
      setPinStatus('error')
      setError('Incorrect PIN. Try again.')
      showToast('Incorrect PIN. Try again.')
      timerRef.current = setTimeout(() => {
        setPin('')
        setPinStatus('idle')
      }, 600)
    }
  }

  const pressPinKey = (key: string) => {
    if (signingIn || pinStatus === 'success') return
    if (access && !userId) {
      setError(`Select your ${access} Employee ID first.`)
      return
    }
    if (pin.length === 4 && pinStatus === 'idle' && key !== 'clear' && key !== 'back') return
    cancelPinTimer()
    if (pinStatus === 'error') {
      setPinStatus('idle')
      if (pin.length === 4) setPin('')
    }
    if (error) setError('')
    if (key === 'clear') {
      setPin('')
      return
    }
    if (key === 'back') {
      setPin((prev) => prev.slice(0, -1))
      return
    }
    const base = pinStatus === 'error' && pin.length === 4 ? '' : pin
    const next = base + key
    setPin(next)
    if (next.length === 4) {
      timerRef.current = setTimeout(() => verifyPin(next), 140)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (signingIn || pinStatus === 'success') return
    if (pinLogin) {
      if (!userId.trim() || pin.length < 4) {
        const msg =
          !userId.trim() && pin.length < 4
            ? 'Enter your User ID and 4-digit PIN.'
            : !userId.trim()
              ? 'Enter your User ID.'
              : 'Enter a 4-digit PIN.'
        setError(msg)
        setPinStatus('error')
        showToast(msg)
        cancelPinTimer()
        timerRef.current = setTimeout(() => setPinStatus('idle'), 500)
        return
      }
      verifyPin(pin)
      return
    }
    if (!userId.trim() || !password) {
      const msg = !userId.trim() && !password ? 'Enter your User ID and password.' : !userId.trim() ? 'Enter your User ID.' : 'Enter your password.'
      setError(msg)
      showToast(msg)
      return
    }
    if (!employeeById(userId) || password !== DEMO_CODE) {
      const msg = 'Invalid User ID or password. Try again.'
      setError(msg)
      showToast(msg)
      return
    }
    setError('')
    void run(() => onLogin?.(userId.trim()))
  }

  return (
    <main className="flex h-screen w-full items-center justify-center overflow-hidden industrial-background p-6 short:p-3">
      <div
        className="flex w-full max-w-[420px] flex-col items-center gap-5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] short:gap-3"
        style={shiftTarget === 'main' && shiftY !== 0 ? { transform: `translateY(${shiftY}px)` } : undefined}
      >
        <Logo tone="dark" />

        <form onSubmit={submit} className="w-full rounded-2xl bg-surface p-7 short:p-5 sign-in-shadow">
          <h1 className="text-[22px] font-bold tracking-tight text-ink short:text-[20px]">{access ? `${access} sign in` : 'Sign in'}</h1>
          <p className="mt-1 text-[14px] font-medium text-ink-3">
            {props.lockEmployee
              ? 'Enter your 4-digit PIN to resume production.'
              : access
              ? `Select your ${access} Employee ID and enter your 4-digit PIN.`
              : pinLogin
              ? 'Select your Employee ID and enter your 4-digit PIN.'
              : 'Select your Employee ID and enter your password.'}
          </p>

          <div className="mt-5 flex flex-col gap-4 short:mt-3 short:gap-2.5">
            {access || employees.length > 1 ? (
              <Field label="Employee ID">
                <SelectInput
                  aria-label="Employee ID"
                  value={userId}
                  disabled={signingIn || props.lockEmployee}
                  onChange={(e) => {
                    cancelPinTimer()
                    setUserId(e.target.value)
                    setPin('')
                    setPinStatus('idle')
                    setError('')
                  }}
                  invalid={!!error && !userId}
                >
                  {access && <option value="" disabled>Select {access} Employee ID</option>}
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {employeeLabel(emp)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            ) : (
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
            )}

            {pinLogin ? (
              <div className="flex flex-col gap-3 short:gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold text-ink-2">Enter PIN</span>
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? 'Hide PIN' : 'Show PIN'}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-[13.5px] font-semibold text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    {show ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                    {show ? 'Hide' : 'Show'}
                  </button>
                </div>

                {/* Animated PIN indicator rail */}
                <motion.div
                  role="group"
                  aria-label="4-Digit PIN"
                  tabIndex={0}
                  animate={
                    pinStatus === 'error' && !reduced
                      ? { x: [0, -10, 10, -8, 8, -4, 4, 0] }
                      : pinStatus === 'success' && !reduced
                        ? { scale: [1, 1.03, 1] }
                        : { x: 0, scale: 1 }
                  }
                  transition={pinStatus === 'error' ? { duration: 0.42, ease: 'easeInOut' } : { duration: 0.2, ease: motionTokens.ease }}
                  onKeyDown={(e) => {
                    if (/^\d$/.test(e.key)) {
                      e.preventDefault()
                      pressPinKey(e.key)
                    } else if (e.key === 'Backspace') {
                      e.preventDefault()
                      pressPinKey('back')
                    }
                  }}
                  className={`flex h-13 items-center justify-center gap-5 rounded-xl border-2 px-5 outline-none transition-colors duration-200 short:h-11 ${
                    pinStatus === 'error'
                      ? 'border-rej bg-rej-soft'
                      : pinStatus === 'success'
                        ? 'border-ok bg-ok-soft'
                        : 'border-line bg-surface-2/70 focus-within:border-accent'
                  }`}
                >
                  {[0, 1, 2, 3].map((idx) => {
                    const digit = pin[idx]
                    const filled = digit !== undefined
                    const isCurrent = idx === pin.length && pin.length < 4 && pinStatus === 'idle'
                    return (
                      <motion.div
                        key={idx}
                        animate={
                          filled && !reduced
                            ? { scale: [0.75, 1.15, 1] }
                            : { scale: 1 }
                        }
                        transition={{ duration: 0.16, ease: motionTokens.ease }}
                        className="flex size-7 items-center justify-center"
                      >
                        {show && filled ? (
                          <span
                            className={`text-[20px] font-extrabold tabular-nums ${
                              pinStatus === 'error' ? 'text-rej' : pinStatus === 'success' ? 'text-ok' : 'text-ink'
                            }`}
                          >
                            {digit}
                          </span>
                        ) : (
                          <span
                            className={`block rounded-full transition-all duration-150 ${
                              filled
                                ? pinStatus === 'error'
                                  ? 'size-3.5 bg-rej'
                                  : pinStatus === 'success'
                                    ? 'size-3.5 bg-ok'
                                    : 'size-3.5 bg-accent'
                                : isCurrent
                                  ? 'size-3 border-2 border-accent bg-surface'
                                  : 'size-2.5 bg-line-strong'
                            }`}
                          />
                        )}
                      </motion.div>
                    )
                  })}
                </motion.div>

                {/* Status feedback banner */}
                <AnimatePresence mode="wait">
                  {pinStatus === 'success' && (
                    <motion.div
                      key="pin-ok"
                      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center justify-center gap-1.5 text-[13px] font-bold text-ok"
                    >
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      PIN verified — signing in…
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Tactile Keypad */}
                <div className="grid grid-cols-3 gap-2.5 short:gap-1.5">
                  {PIN_KEYS.map((k) => (
                    <motion.button
                      key={k}
                      type="button"
                      disabled={signingIn || pinStatus === 'success'}
                      whileTap={reduced || signingIn || pinStatus === 'success' ? undefined : { scale: 0.94 }}
                      transition={motionTokens.spring}
                      onClick={() => pressPinKey(k)}
                      aria-label={k === 'back' ? 'Backspace' : k === 'clear' ? 'Clear' : k}
                      className="flex h-11 items-center justify-center rounded-xl pin-key border-line bg-surface text-[19px] font-extrabold tabular-nums text-ink shadow-[0_1px_2px_rgba(22,22,22,0.04)] transition-colors duration-100 hover:border-line-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:border-accent active:bg-accent active:text-white disabled:opacity-45 short:h-9 short:text-[17px]"
                    >
                      {k === 'back' ? (
                        <Delete className="size-5" aria-hidden="true" />
                      ) : k === 'clear' ? (
                        <span className="text-[13px] font-bold text-ink-2">Clear</span>
                      ) : (
                        k
                      )}
                    </motion.button>
                  ))}
                </div>
              </div>
            ) : (
              <Field label="Password">
                <div className="relative">
                  <TextInput
                    type={show ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      setError('')
                    }}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    className="pr-14"
                    invalid={!!error && !!userId}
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

          {onCancel ? (
            <Button type="button" onClick={() => { cancelPinTimer(); onCancel() }} className="mt-5 w-full short:mt-3">Cancel</Button>
          ) : (
            <Button type="submit" variant="primary" size="lg" loading={signingIn} icon={<LogIn className="size-5" />} className="mt-5 w-full short:mt-3">
              {signingIn ? 'Signing in…' : 'Login'}
            </Button>
          )}
        </form>
      </div>
      <ToastViewport />
      <GlobalVirtualKeyboard />
      <GlobalNumericKeypad />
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
