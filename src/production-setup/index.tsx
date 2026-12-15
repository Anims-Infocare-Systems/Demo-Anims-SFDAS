import React, { useState } from 'react'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'

import { TabletAppShell } from '../shared/components/TabletAppShell'
import type { NavId } from '../shared/components/HeaderNavigation'
import { DateInput, Field, ReadOnlyValue, SelectInput, TextInput, TimeInput } from '../shared/components/Field'
import { Button } from '../shared/components/Button'
import { MachineSelector } from '../shared/components/MachineSelector'
import { Modal } from '../shared/components/Modal'
import { showToast } from '../shared/components/Toast'
import { COMPONENTS, MACHINES, PLANS, SHIFTS, TEAMS, moduleById, type ModuleId, type SetupValues, type JobSetup } from '../shared/data/mock'
import { formatISODate, todayISO } from '../shared/lib/time'

type Props = Partial<typeof args> & {
  details?: JobSetup
  module?: ModuleId
  onBack?: () => void
  onContinue?: (v: SetupValues) => void
  onNavigate?: (id: NavId) => void
}

const ROUTE_CARDS = [
  { id: 'R25260132547415', qty: '30000000' },
  { id: 'R25260132547416', qty: '15000000' },
  { id: 'R25260132547417', qty: '8500000' },
] as const
const PROGRAMS = [
  { id: 'CNC-OP10-0045121212254', process: 'CNC Precision Turning and Threading' },
  { id: 'CNC-OP20-0045121212255', process: 'OP-20 Facing & Boring' },
  { id: 'PRG-1020-A', process: 'Bar Cutting & Deburring' },
] as const
const UOMS = ['KGS', 'NOS', 'PCS', 'MTR', 'SET'] as const

function initialDetails(machine: string): JobSetup {
  const plan = PLANS[machine]
  return {
    componentNo: plan?.componentNo ?? '',
    planQty: plan ? String(plan.planQty) : '',
    planUom: 'KGS',
    routeCard: '',
    routeQty: '',
    program: '',
    runningFrom: '',
    runningTo: '',
    settingFrom: '',
    settingTo: '',
    batch: '',
    workOrder: '',
    drawingRev: '',
    customer: '',
    remarks: '',
  }
}

export default function ProductionSetup(props: Props) {
  const { module, date: d0, team: t0, shift: s0, machine: m0, allowDateSelection, onBack, onContinue, onNavigate } = { ...args, ...props }
  const mod = moduleById(module as ModuleId)
  const [date, setDate] = useState(d0 || todayISO())
  const [team] = useState(t0 || TEAMS[0])
  const [shift, setShift] = useState(s0)
  const [machine, setMachine] = useState(m0)
  const [touched, setTouched] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [choosing, setChoosing] = useState(!m0)
  const [leaveAction, setLeaveAction] = useState<(() => void) | null>(null)
  const [drafts, setDrafts] = useState<Record<string, JobSetup>>(() => ({ [m0]: props.details ?? initialDetails(m0) }))
  const details = drafts[machine] ?? initialDetails(machine)

  const update = (key: keyof JobSetup, value: string) => {
    setDirty(true)
    setDrafts((previous) => ({ ...previous, [machine]: { ...(previous[machine] ?? initialDetails(machine)), [key]: value } }))
  }

  const selectRouteCard = (routeCard: string) => {
    setDirty(true)
    const match = ROUTE_CARDS.find((rc) => rc.id === routeCard)
    setDrafts((previous) => ({
      ...previous,
      [machine]: { ...(previous[machine] ?? initialDetails(machine)), routeCard, routeQty: match?.qty ?? '' },
    }))
  }

  const requestLeave = (action?: () => void) => {
    if (!action) return
    if (!dirty) {
      action()
      return
    }
    setLeaveAction(() => action)
  }

  const machines = MACHINES.filter((m) => m.module === mod.id)
  const components = COMPONENTS[mod.id]
  const selectedComponent = components.find((c) => c.componentNo === details.componentNo)
  const processName = PROGRAMS.find((prg) => prg.id === details.program)?.process ?? ''

  const handleContinue = () => {
    setTouched(true)
    if (!shift) {
      showToast('Please select a shift to continue.')
      return
    }
    if (!machine) {
      showToast('Please select a machine to continue.')
      setChoosing(true)
      return
    }
    const required: [string, string][] = [
      [details.componentNo, 'Item Name'],
      [details.routeCard.trim(), 'Routecard Number'],
      [details.settingFrom, 'Setting Time'],
      [details.settingTo, 'Setting Time'],
      [details.runningFrom, 'Running Time'],
      [details.runningTo, 'Running Time'],
    ]
    const missing = required.find(([value]) => !value)
    if (missing) {
      showToast(`Enter ${missing[1]} to continue.`)
      return
    }
    onContinue?.({ date, team, shift, machine, details })
  }

  return (
    <TabletAppShell menu={`${mod.name} · Setup`} active="production" onNavigate={(id) => requestLeave(() => onNavigate?.(id))}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-8 py-5 short:px-5 short:py-3">
        <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-5 short:gap-3">
        {/* Top bar: circular back + title on left, Machine pill on right */}
        <div className="flex shrink-0 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <button
              type="button"
              onClick={() => requestLeave(onBack)}
              aria-label="Back"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-95 short:size-9"
            >
              <ArrowLeft className="size-5" />
            </button>
            <h1 className="truncate text-[22px] font-bold tracking-tight text-ink short:text-[19px]">{mod.name}</h1>
          </div>

          <button
            type="button"
            aria-expanded={choosing}
            onClick={() => setChoosing((v) => !v)}
            className="shrink-0 rounded-[10px] bg-accent px-5 py-2 text-[15px] font-bold text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[0.98] short:px-3.5 short:py-1.5 short:text-[14px]"
          >
            Machine : {machine || 'Select'}
          </button>
        </div>

        <Modal open={choosing} onDismiss={() => setChoosing(false)} className="max-w-[780px]">
          <div className="flex items-center justify-between border-b border-line bg-surface-2 px-6 py-4">
            <h2 className="text-[18px] font-extrabold tracking-tight text-ink">Select Machine</h2>
            <button
              type="button"
              onClick={() => setChoosing(false)}
              aria-label="Close machine selector"
              className="flex size-9 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-surface hover:text-ink"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="p-6">
            <MachineSelector
              machines={machines}
              value={machine}
              invalid={touched && !machine}
              onChange={(id) => {
                if (id !== machine) setDirty(true)
                setMachine(id)
                setChoosing(false)
              }}
            />
          </div>
        </Modal>

        <Modal open={!!leaveAction} onDismiss={() => setLeaveAction(null)} className="max-w-[440px]">
          <div className="flex flex-col items-center px-7 pb-6 pt-8 text-center short:px-6 short:pb-5 short:pt-6">
            <svg
              viewBox="0 0 64 58"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="size-14 drop-shadow-[0_8px_16px_rgba(221,83,9,0.26)]"
              aria-hidden="true"
            >
              <path
                d="M25.67 4.71C28.48 -0.15 35.52 -0.15 38.33 4.71L62.04 45.77C64.85 50.64 61.34 56.72 55.71 56.72H8.29C2.66 56.72 -0.85 50.64 1.96 45.77L25.67 4.71Z"
                fill="#DD5309"
              />
              <rect x="29.5" y="18.5" width="5" height="18" rx="2.5" fill="#FFFFFF" />
              <circle cx="32" cy="43.5" r="2.75" fill="#FFFFFF" />
            </svg>
            <h2 className="mt-4 text-[21px] font-extrabold tracking-tight text-ink short:text-[19px]">
              Unsaved production details
            </h2>
            <p className="mt-1.5 text-[14.5px] font-medium leading-relaxed text-ink-2">
              You have entered details that haven&rsquo;t been started yet. Discard them or continue editing?
            </p>
            <div className="mt-6 grid w-full grid-cols-2 gap-3">
              <Button
                variant="secondary"
                onClick={() => {
                  const next = leaveAction
                  setLeaveAction(null)
                  setDirty(false)
                  next?.()
                }}
                className="w-full border-rej/35 text-rej hover:bg-rej-soft"
              >
                Discard
              </Button>
              <Button variant="primary" onClick={() => setLeaveAction(null)} className="w-full">
                Continue
              </Button>
            </div>
          </div>
        </Modal>

        {/* Row 1: Shift & team + Component & order */}
        <div className="grid shrink-0 grid-cols-1 gap-6 lg:grid-cols-[265px_minmax(0,1fr)] short:gap-4">
          <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:gap-3 short:p-4">
            <h2 className="text-[15.5px] font-extrabold tracking-tight text-accent-hover">Shift &amp; team</h2>
            <Field label="Date" required>
              {allowDateSelection ? (
                <DateInput
                  value={date}
                  onChange={(v) => {
                    setDirty(true)
                    setDate(v)
                  }}
                  aria-label="Date"
                />
              ) : (
                <ReadOnlyValue value={formatISODate(date)} />
              )}
            </Field>
            <Field label="Shift" required>
              <SelectInput
                aria-label="Shift"
                value={shift}
                onChange={(e) => {
                  setDirty(true)
                  setShift(e.target.value)
                }}
                invalid={touched && !shift}
                className="[&_button]:gap-1.5 [&_button]:px-3 [&_button]:text-[14px]"
              >
                <option value="">Select shift</option>
                {SHIFTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {`${s.name} - ${s.start}–${s.end}`}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </section>

          <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:gap-3 short:p-4">
            <h2 className="text-[15.5px] font-extrabold tracking-tight text-accent-hover">Component &amp; order</h2>
            <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-4 short:gap-3">
              <Field label="Item Name" required className="sm:col-span-2">
                <SelectInput
                  aria-label="Item Name"
                  value={details.componentNo}
                  invalid={touched && !details.componentNo}
                  onChange={(e) => update('componentNo', e.target.value)}
                >
                  <option value="">Select item</option>
                  {components.map((c) => (
                    <option key={c.componentNo} value={c.componentNo}>
                      {`${c.componentNo} · ${c.componentName}`}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Item Description" className="sm:col-span-2">
                <div className="flex h-12 items-center rounded-lg border border-line bg-readonly px-3.5 text-[15px] font-medium text-ink short:h-11">
                  <span className="truncate">{selectedComponent?.componentName || '—'}</span>
                </div>
              </Field>

              <Field label="Target Quantity">
                <div className="flex h-12 items-center rounded-lg border border-line-strong bg-surface pl-3.5 pr-1.5 transition-[border-color,box-shadow] duration-150 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15 short:h-11">
                  <input
                    aria-label="Target Quantity"
                    inputMode="numeric"
                    placeholder="0"
                    value={details.planQty}
                    onChange={(e) => {
                      if (/^\d*$/.test(e.target.value)) update('planQty', e.target.value)
                    }}
                    className="w-full min-w-0 bg-transparent text-[15.5px] font-medium text-ink outline-none placeholder:text-ink-3"
                  />
                  <div className="ml-1 shrink-0">
                    <SelectInput
                      aria-label="Target Quantity UOM"
                      value={details.planUom || 'KGS'}
                      onChange={(e) => update('planUom', e.target.value)}
                      className="[&_button]:h-9 [&_button]:gap-1 [&_button]:rounded-md [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-2 [&_button]:text-[13.5px] [&_button]:font-bold [&_button]:shadow-none hover:[&_button]:bg-accent-soft/60 [&_button_span]:text-accent [&_button_svg]:size-3.5 [&_button_svg]:text-accent"
                    >
                      {UOMS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </SelectInput>
                  </div>
                </div>
              </Field>
              <Field label="Job Order / WO No.">
                <TextInput
                  aria-label="Job Order / WO No."
                  placeholder="WO-26-0000"
                  value={details.workOrder}
                  onChange={(e) => update('workOrder', e.target.value)}
                />
              </Field>
              <Field label="Drawing Rev. Number" className="sm:col-span-2">
                <TextInput
                  aria-label="Drawing Rev. Number"
                  placeholder="DWG-HYD-CYL-2026-000145"
                  value={details.drawingRev}
                  onChange={(e) => update('drawingRev', e.target.value)}
                />
              </Field>
            </div>
          </section>
        </div>

        {/* Row 2: Route card & program */}
        <section className="flex shrink-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:gap-3 short:p-4">
          <h2 className="text-[15.5px] font-extrabold tracking-tight text-accent-hover">Route card &amp; program</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-[1.25fr_1.15fr_1fr_0.9fr] short:gap-3">
            <Field label="Routecard Number" required>
              <div
                className={`flex h-12 items-stretch overflow-hidden rounded-lg border bg-surface transition-[border-color,box-shadow] duration-150 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15 short:h-11 ${
                  touched && !details.routeCard.trim() ? 'border-rej' : 'border-line-strong'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <SelectInput
                    aria-label="Routecard Number"
                    value={details.routeCard}
                    onChange={(e) => selectRouteCard(e.target.value)}
                    className="h-full [&_button]:h-full [&_button]:rounded-none [&_button]:border-0 [&_button]:shadow-none"
                  >
                    <option value="">Select route card</option>
                    {ROUTE_CARDS.map((rc) => (
                      <option key={rc.id} value={rc.id}>
                        {rc.id}
                      </option>
                    ))}
                  </SelectInput>
                </div>
                <div
                  aria-label="Route Card Available Quantity"
                  className="flex w-[40%] min-w-0 items-center justify-end border-l border-line bg-surface-2 px-3 text-[15px] font-bold tabular-nums text-accent"
                >
                  <span className="truncate">{details.routeQty || '—'}</span>
                </div>
              </div>
            </Field>

            <Field label="Program Number">
              <SelectInput aria-label="Program Number" value={details.program} onChange={(e) => update('program', e.target.value)}>
                <option value="">Select program</option>
                {PROGRAMS.map((prg) => (
                  <option key={prg.id} value={prg.id}>
                    {prg.id}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <Field label="Process">
              <div className="flex h-12 items-center rounded-lg bg-readonly px-3.5 text-[15px] font-medium text-ink short:h-11">
                <span className="truncate">{processName || '—'}</span>
              </div>
            </Field>

            <Field label="Batch / Lot Number">
              <TextInput
                aria-label="Batch / Lot Number"
                placeholder="BATCH-2026-00125"
                value={details.batch}
                onChange={(e) => update('batch', e.target.value)}
              />
            </Field>
          </div>
        </section>

        {/* Row 3: Setting & running time + Remarks */}
        <div className="grid shrink-0 grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)] short:gap-4">
          <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:gap-3 short:p-4">
            <h2 className="text-[15.5px] font-extrabold tracking-tight text-accent-hover">Setting &amp; running time</h2>
            <Field label="Setting Time" required>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                <TimeInput
                  aria-label="Setting From"
                  value={details.settingFrom}
                  invalid={touched && !details.settingFrom}
                  onChange={(v) => update('settingFrom', v)}
                />
                <span className="text-[13px] font-semibold text-ink-3">to</span>
                <TimeInput
                  aria-label="Setting To"
                  value={details.settingTo}
                  invalid={touched && !details.settingTo}
                  onChange={(v) => update('settingTo', v)}
                />
              </div>
            </Field>
            <Field label="Running Time" required>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                <TimeInput
                  aria-label="Running From"
                  value={details.runningFrom}
                  invalid={touched && !details.runningFrom}
                  onChange={(v) => update('runningFrom', v)}
                />
                <span className="text-[13px] font-semibold text-ink-3">to</span>
                <TimeInput
                  aria-label="Running To"
                  value={details.runningTo}
                  invalid={touched && !details.runningTo}
                  onChange={(v) => update('runningTo', v)}
                />
              </div>
            </Field>
          </section>

          <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:gap-3 short:p-4">
            <h2 className="text-[15.5px] font-extrabold tracking-tight text-accent-hover">Remarks</h2>
            <textarea
              aria-label="Remarks"
              value={details.remarks ?? ''}
              onChange={(e) => update('remarks', e.target.value)}
              placeholder="Optional tool change, breakdown, material issue…"
              className="min-h-[96px] w-full flex-1 resize-none rounded-lg border border-line-strong bg-surface p-3.5 text-[15px] font-medium text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-ink-3 focus:border-accent focus:ring-3 focus:ring-accent/15 lg:min-h-0"
            />
          </section>
        </div>

        {/* Bottom right Continue CTA */}
        <div className="flex shrink-0 items-center justify-end pt-0.5">
          <Button variant="primary" onClick={handleContinue} className="px-7">
            Continue
            <ArrowRight className="size-5" />
          </Button>
        </div>
        </div>
      </div>
    </TabletAppShell>
  )
}

export const args = {
  module: 'cnc',
  date: '',
  team: 'Team 1',
  shift: 'A',
  machine: 'CNC-03',
  allowDateSelection: false,
}

export const argTypes = {
  module: { control: 'select', options: ['cnc', 'conventional', 'rod-cutting'] },
  team: { control: 'select', options: ['', 'Team 1', 'Team 2', 'Team 3'] },
  shift: { control: 'select', options: ['', 'A', 'B', 'C'] },
  machine: { control: 'text' },
  allowDateSelection: { control: 'boolean' },
}
