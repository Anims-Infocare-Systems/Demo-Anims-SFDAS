import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Minus, Plus, X } from 'lucide-react'
import { motionTokens } from '../shared/lib/motion'

import { TabletAppShell } from '../shared/components/TabletAppShell'
import type { NavId } from '../shared/components/HeaderNavigation'
import { Button } from '../shared/components/Button'
import { Modal } from '../shared/components/Modal'
import { SuccessBadge } from '../shared/components/SuccessBadge'
import { showToast } from '../shared/components/Toast'
import {
  COMPONENTS,
  DEMO_SETUP,
  EMPLOYEE,
  PLANS,
  PROGRAMS,
  ROUTE_CARDS,
  SHIFTS,
  moduleById,
  processForProgram,
  shiftTiming,
  type InspectionResult,
  type JobSetup,
  type ModuleId,
  type ProductionRecord,
  type SetupValues,
} from '../shared/data/mock'
import { formatClock, formatDuration, formatISODate, formatTime12, minutesBetween, todayISO } from '../shared/lib/time'

export type EntryValues = {
  componentNo: string
  componentName: string
  operation: string
  startTime: string
  endTime: string
  qty: number
  remarks: string
}

export type RecordedBatch = {
  id: string
  sessionId: string
  operatorId: string
  date: string
  time: string
  okPcs: number
  matRejPcs: number
  macRejPcs: number
  reworkPcs: number
  totalPcs: number
}

type QtyFields = { ok: string; mat: string; mac: string; rework: string }

type Props = Partial<typeof args> & {
  module?: ModuleId
  setup?: SetupValues
  record?: ProductionRecord
  recorded?: RecordedBatch[]
  onRecord?: (batch: RecordedBatch) => void
  onComplete?: (finalEntry: EntryValues, totalQty: number) => void
  onBack?: () => void
  onSave?: (v: EntryValues) => void | Promise<void>
  onClearLater?: () => void
  onOpenInspection?: () => void
  onCancelInspection?: () => void
  onSaveInspection?: (r: InspectionResult) => void
  onDone?: () => void
  onNavigate?: (id: NavId) => void
}

export default function ProductionSummary(props: Props) {
  const p = { ...args, ...props }
  const setup: SetupValues = p.setup ?? {
    date: p.date,
    team: p.team,
    shift: p.shift,
    machine: p.machine,
  }
  const mod = moduleById((p.module ?? DEMO_SETUP.module) as ModuleId)
  const plan = setup.machine ? PLANS[setup.machine] : undefined

  const details: JobSetup = setup.details ?? {
    componentNo: plan?.componentNo ?? COMPONENTS[mod.id][0]?.componentNo ?? '',
    planQty: plan ? String(plan.planQty) : '3000',
    planUom: 'NOS',
    routeCard: ROUTE_CARDS[0].id,
    routeQty: ROUTE_CARDS[0].qty,
    program: PROGRAMS[0].id,
    runningFrom: SHIFTS.find((s) => s.id === setup.shift)?.start ?? '14:00',
    runningTo: SHIFTS.find((s) => s.id === setup.shift)?.end ?? '12:00',
    settingFrom: '14:00',
    settingTo: '12:00',
    batch: 'BATCH-2026-00125',
    workOrder: '',
    drawingRev: '',
    customer: '',
    remarks: '',
  }

  const [sessionId] = useState(() => `PS-${setup.date.replace(/-/g, '')}-${setup.machine || 'MC'}-${Math.floor(1000 + Math.random() * 9000)}`)
  const [qtys, setQtys] = useState<QtyFields>({ ok: '', mat: '', mac: '', rework: '' })
  const [localRecorded, setLocalRecorded] = useState<RecordedBatch[]>([])
  const [completeOpen, setCompleteOpen] = useState(false)
  const [recordedOpen, setRecordedOpen] = useState(false)
  const [clearedPopoverOpen, setClearedPopoverOpen] = useState(false)
  const reduced = useReducedMotion()
  const [completeQtys, setCompleteQtys] = useState<QtyFields>({ ok: '', mat: '', mac: '', rework: '' })
  const [completed, setCompleted] = useState(false)
  const [recordSuccess, setRecordSuccess] = useState<{ qty: number; sessionTotal: number } | null>(null)
  const [completeSuccess, setCompleteSuccess] = useState<{ entry: EntryValues; total: number } | null>(null)
  const recorded = p.recorded ?? localRecorded

  const component = COMPONENTS[mod.id].find((c) => c.componentNo === details.componentNo)
  const itemName = component?.componentName ?? (plan?.componentNo === details.componentNo ? plan.componentName : '')
  const shiftObj = SHIFTS.find((s) => s.id === setup.shift)
  const processName = processForProgram(details.program)
  const duration = formatDuration(minutesBetween(details.runningFrom, details.runningTo))

  const n = (v: string) => (v === '' ? 0 : Number(v))
  const okPcs = n(qtys.ok)
  const matRejPcs = n(qtys.mat)
  const macRejPcs = n(qtys.mac)
  const reworkPcs = n(qtys.rework)
  const totalEntered = okPcs + matRejPcs + macRejPcs + reworkPcs

  const cumulative = useMemo(
    () =>
      recorded.reduce(
        (acc, r) => ({
          ok: acc.ok + r.okPcs,
          mat: acc.mat + r.matRejPcs,
          mac: acc.mac + r.macRejPcs,
          rework: acc.rework + r.reworkPcs,
          total: acc.total + r.totalPcs,
        }),
        { ok: 0, mat: 0, mac: 0, rework: 0, total: 0 },
      ),
    [recorded],
  )

  const setField = (key: keyof QtyFields, raw: string) => {
    const clean = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    setQtys((prev) => ({ ...prev, [key]: clean }))
  }

  const handleRecord = () => {
    if (totalEntered <= 0) {
      showToast('Enter at least one quantity to record.')
      return
    }
    const now = new Date()
    const batch: RecordedBatch = {
      id: `${Date.now()}-${recorded.length + 1}`,
      sessionId,
      operatorId: EMPLOYEE.id,
      date: todayISO(),
      time: formatClock(now),
      okPcs,
      matRejPcs,
      macRejPcs,
      reworkPcs,
      totalPcs: totalEntered,
    }
    const nextTotal = cumulative.total + totalEntered
    if (p.onRecord) p.onRecord(batch)
    else setLocalRecorded((prev) => [...prev, batch])
    setQtys({ ok: '', mat: '', mac: '', rework: '' })
    setRecordSuccess({ qty: totalEntered, sessionTotal: nextTotal })
  }

  const targetNum = details.planQty ? Number(details.planQty) : 0
  const balanceQty = Math.max(0, targetNum - cumulative.total)
  const completeTotal = n(completeQtys.ok) + n(completeQtys.mat) + n(completeQtys.mac) + n(completeQtys.rework)

  const openCompleteModal = () => {
    setCompleteQtys({
      ok: balanceQty > 0 ? String(balanceQty) : '',
      mat: '',
      mac: '',
      rework: '',
    })
    setCompleteOpen(true)
  }

  const confirmComplete = () => {
    const finalTotal = cumulative.total + completeTotal
    if (finalTotal <= 0) {
      showToast('Enter at least one quantity to complete production.')
      return
    }
    if (completeTotal > 0) {
      const now = new Date()
      const finalBatch: RecordedBatch = {
        id: `${Date.now()}-${recorded.length + 1}`,
        sessionId,
        operatorId: EMPLOYEE.id,
        date: todayISO(),
        time: formatClock(now),
        okPcs: n(completeQtys.ok),
        matRejPcs: n(completeQtys.mat),
        macRejPcs: n(completeQtys.mac),
        reworkPcs: n(completeQtys.rework),
        totalPcs: completeTotal,
      }
      if (p.onRecord) p.onRecord(finalBatch)
      else setLocalRecorded((prev) => [...prev, finalBatch])
    }
    setCompleteOpen(false)
    setCompleted(true)
    const entryPayload: EntryValues = {
      componentNo: details.componentNo,
      componentName: itemName || details.componentNo,
      operation: processName || 'Production',
      startTime: details.runningFrom,
      endTime: details.runningTo,
      qty: finalTotal,
      remarks: details.remarks ?? '',
    }
    setCompleteSuccess({ entry: entryPayload, total: finalTotal })
  }

  const runningRange =
    details.runningFrom || details.runningTo
      ? `${formatTime12(details.runningFrom)} → ${formatTime12(details.runningTo)}`
      : '—'
  const settingRange =
    details.settingFrom || details.settingTo
      ? `${formatTime12(details.settingFrom)} → ${formatTime12(details.settingTo)}`
      : '—'

  return (
    <TabletAppShell menu={`${mod.name} · Production Summary`} active="production" onNavigate={p.onNavigate}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-8 py-4 short:px-5 short:py-2.5">
        <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-8 short:gap-2.5">
          {/* Top bar */}
          <div className="flex shrink-0 items-center justify-between gap-4">
            <button
              type="button"
              onClick={p.onBack}
              aria-label="Back"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent/25 active:scale-95"
            >
              <ArrowLeft className="size-5" aria-hidden="true" />
            </button>
          </div>

          {/* Upper summary container (matching reference layout) */}
          <div className="mt-[50px] rounded-2xl border border-line bg-surface shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:mt-2">
            {/* Top summary strip: 3 centered quantity columns */}
            <div className="grid grid-cols-1 border-b border-line sm:grid-cols-3">
              <div className="flex flex-col items-center justify-center border-b border-line px-6 py-4 text-center sm:border-b-0 sm:border-r short:px-4 short:py-2.5">
                <span className="text-[14px] font-bold text-ink-2">Target Quantity</span>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-[28px] font-extrabold leading-none tabular-nums text-ink short:text-[23px]">
                    {details.planQty ? Number(details.planQty).toLocaleString() : '0'}
                  </span>
                  <span className="text-[15px] font-bold text-ink-3">{details.planUom || 'Nos'}</span>
                </div>
              </div>

              <div
                tabIndex={0}
                onMouseEnter={() => setClearedPopoverOpen(true)}
                onMouseLeave={() => setClearedPopoverOpen(false)}
                onFocus={() => setClearedPopoverOpen(true)}
                onBlur={() => setClearedPopoverOpen(false)}
                onClick={() => setClearedPopoverOpen((v) => !v)}
                aria-label={`Cleared Quantity breakdown: OK ${cumulative.ok}, Mat Rej ${cumulative.mat}, Mac Rej ${cumulative.mac}, Rework ${cumulative.rework}`}
                className="relative flex cursor-pointer flex-col items-center justify-center border-b border-line px-6 py-4 text-center transition-colors duration-150 hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent sm:border-b-0 sm:border-r short:px-4 short:py-2.5"
              >
                <span className="text-[14px] font-bold text-ink-2">Cleared Quantity</span>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-[28px] font-extrabold leading-none tabular-nums text-accent-hover short:text-[23px]">
                    {cumulative.total.toLocaleString()}
                  </span>
                  <span className="text-[15px] font-bold text-ink-3">{details.planUom || 'Nos'}</span>
                </div>

                {/* Animated hover / tap / focus breakdown popover */}
                <AnimatePresence>
                  {clearedPopoverOpen && (
                    <motion.div
                      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        reduced
                          ? { opacity: 0 }
                          : { opacity: 0, y: 6, scale: 0.96, transition: { duration: motionTokens.exit, ease: motionTokens.ease } }
                      }
                      transition={reduced ? { duration: 0 } : motionTokens.spring}
                      style={{ transformOrigin: 'bottom center' }}
                      className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-4 -translate-x-1/2"
                    >
                      <div className="flex items-center gap-5 whitespace-nowrap rounded-2xl border border-line bg-surface px-6 py-3 shadow-[0_14px_36px_rgba(22,22,22,0.14)]">
                        <div className="flex flex-col items-center">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-ok">OK QTY</span>
                          <span className="mt-0.5 text-[20px] font-extrabold leading-tight tabular-nums text-ok">
                            {cumulative.ok.toLocaleString()}
                          </span>
                        </div>
                        <span className="h-[1.5px] w-3.5 rounded-full bg-ink-3/60" aria-hidden="true" />
                        <div className="flex flex-col items-center">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-rej">MAT REJ</span>
                          <span className="mt-0.5 text-[20px] font-extrabold leading-tight tabular-nums text-rej">
                            {cumulative.mat.toLocaleString()}
                          </span>
                        </div>
                        <span className="h-[1.5px] w-3.5 rounded-full bg-ink-3/60" aria-hidden="true" />
                        <div className="flex flex-col items-center">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-amber">MAC REJ</span>
                          <span className="mt-0.5 text-[20px] font-extrabold leading-tight tabular-nums text-amber">
                            {cumulative.mac.toLocaleString()}
                          </span>
                        </div>
                        <span className="h-[1.5px] w-3.5 rounded-full bg-ink-3/60" aria-hidden="true" />
                        <div className="flex flex-col items-center">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-ink">REWORK</span>
                          <span className="mt-0.5 text-[20px] font-extrabold leading-tight tabular-nums text-ink">
                            {cumulative.rework.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex flex-col items-center justify-center px-6 py-4 text-center short:px-4 short:py-2.5">
                <span className="text-[14px] font-bold text-ink-2">Pending quantity</span>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-[28px] font-extrabold leading-none tabular-nums text-ink short:text-[23px]">
                    {balanceQty.toLocaleString()}
                  </span>
                  <span className="text-[15px] font-bold text-ink-3">{details.planUom || 'Nos'}</span>
                </div>
              </div>
            </div>

            {/* 3-column grouped details */}
            <div className="grid grid-cols-1 gap-x-8 gap-y-3 px-7 py-4 sm:grid-cols-3 short:gap-x-5 short:px-5 short:py-2.5">
              <div>
                <h2 className="mb-2.5 text-[17px] font-extrabold tracking-tight text-accent-hover">Machine &amp; shift</h2>
                <SummaryRow label="Production" value={mod.name} />
                <SummaryRow label="Machine No." value={setup.machine || '—'} />
                <SummaryRow label="Date" value={formatISODate(setup.date)} />
                <SummaryRow
                  label="Shift"
                  value={`${shiftObj?.name ?? (setup.shift || '—')} · ${shiftTiming(setup.shift) || '—'}`}
                />
                <SummaryRow label="Process" value={processName || '—'} />
              </div>

              <div>
                <h2 className="mb-2.5 text-[17px] font-extrabold tracking-tight text-accent-hover">Item &amp; order</h2>
                <SummaryRow label="Item Name" value={details.componentNo || '—'} />
                <SummaryRow label="Description" value={itemName || '—'} />
                <SummaryRow label="Batch / Lot No." value={details.batch || '—'} />
                <SummaryRow label="Job Order / WO" value={details.workOrder || '—'} />
                <SummaryRow label="Drawing Rev." value={details.drawingRev || '—'} />
              </div>

              <div>
                <h2 className="mb-2.5 text-[17px] font-extrabold tracking-tight text-accent-hover">Route card &amp; program</h2>
                <SummaryRow label="Routecard No." value={details.routeCard || '—'} />
                <SummaryRow
                  label="Routecard Qty"
                  value={details.routeQty ? Number(details.routeQty).toLocaleString() : '—'}
                />
                <SummaryRow label="Program No." value={details.program || '—'} />
                <SummaryRow label="Setting time" value={settingRange} />
                <SummaryRow
                  label="Running time"
                  value={duration && duration !== '—' ? `${runningRange} (${duration})` : runningRange}
                />
              </div>
            </div>
          </div>

          {/* Lower white container: 4 horizontal stepper inputs + total */}
          <div className="rounded-2xl border border-line bg-surface px-7 py-5 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:px-5 short:py-3.5">
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4 short:gap-3">
              <QtyField label="OK Pieces" value={qtys.ok} onChange={(v) => setField('ok', v)} />
              <QtyField label="Material Rejection pieces" value={qtys.mat} onChange={(v) => setField('mat', v)} />
              <QtyField label="Machine Rejection pieces" value={qtys.mac} onChange={(v) => setField('mac', v)} />
              <QtyField label="Rework Pieces" value={qtys.rework} onChange={(v) => setField('rework', v)} />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[14.5px] short:mt-2.5">
              <span className="font-semibold text-ink-3">
                {targetNum > 0 && totalEntered > balanceQty
                  ? `${(totalEntered - balanceQty).toLocaleString()} pcs over the balance of ${balanceQty.toLocaleString()}`
                  : `Session ${sessionId} · Operator ${EMPLOYEE.id} · ${recorded.length} ${recorded.length === 1 ? 'entry' : 'entries'} saved`}
              </span>
              <span className="font-bold text-ink">
                Total entered : <strong className="font-extrabold tabular-nums">{totalEntered.toLocaleString()} pcs</strong>
              </span>
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="flex shrink-0 items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => setRecordedOpen(true)} className="px-5">
              View Recorded
            </Button>
            <div className="flex items-center gap-3">
              <Button variant="dark" onClick={openCompleteModal} disabled={completed} className="px-6">
                Clear Production
              </Button>
              <Button variant="primary" onClick={handleRecord} disabled={completed} className="px-7">
                Record
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Modal open={recordedOpen} onDismiss={() => setRecordedOpen(false)} className="max-w-[760px]">
        <div className="flex items-center justify-between border-b border-line bg-surface-2 px-6 py-4">
          <h2 className="text-[18px] font-extrabold tracking-tight text-ink">Recorded Entries ({recorded.length})</h2>
          <button
            type="button"
            onClick={() => setRecordedOpen(false)}
            aria-label="Close recorded entries"
            className="flex size-9 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-surface hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="max-h-[380px] overflow-y-auto p-6">
          {recorded.length === 0 ? (
            <p className="py-8 text-center text-[14.5px] font-medium text-ink-3">No quantities recorded in this session yet.</p>
          ) : (
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-line text-[12px] font-bold text-ink-3">
                  <th className="pb-2">Date</th>
                  <th className="pb-2">Time</th>
                  <th className="pb-2 text-right">OK</th>
                  <th className="pb-2 text-right">Mat Rej</th>
                  <th className="pb-2 text-right">Mac Rej</th>
                  <th className="pb-2 text-right">Rework</th>
                  <th className="pb-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {recorded.map((b) => (
                  <tr key={b.id} className="border-b border-line/60 font-semibold tabular-nums last:border-b-0">
                    <td className="whitespace-nowrap py-2.5 pr-4 text-ink-2">{formatISODate(b.date)}</td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-ink-2">{formatTime12(b.time)}</td>
                    <td className="py-2.5 text-right text-ok">{b.okPcs.toLocaleString()}</td>
                    <td className="py-2.5 text-right text-rej">{b.matRejPcs.toLocaleString()}</td>
                    <td className="py-2.5 text-right text-amber">{b.macRejPcs.toLocaleString()}</td>
                    <td className="py-2.5 text-right text-accent">{b.reworkPcs.toLocaleString()}</td>
                    <td className="py-2.5 text-right font-extrabold text-ink">{b.totalPcs.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Modal>

      <Modal open={completeOpen} onDismiss={() => setCompleteOpen(false)} className="max-w-[860px]">
        <div className="flex items-center justify-between border-b border-line bg-surface-2 px-6 py-4">
          <h2 className="text-[18px] font-extrabold tracking-tight text-ink">Complete Production</h2>
          <button
            type="button"
            onClick={() => setCompleteOpen(false)}
            aria-label="Close"
            className="flex size-9 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-surface hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4 p-6">
          <div className="grid grid-cols-3 gap-4 rounded-xl bg-surface-2 px-4 py-3 text-[13px]">
            <div>
              <div className="font-medium text-ink-3">Target Quantity</div>
              <div className="font-extrabold tabular-nums text-ink">{targetNum.toLocaleString()} {details.planUom || 'NOS'}</div>
            </div>
            <div>
              <div className="font-medium text-ink-3">Already Recorded</div>
              <div className="font-extrabold tabular-nums text-ink">{cumulative.total.toLocaleString()} pcs</div>
            </div>
            <div>
              <div className="font-medium text-ink-3">Balance Quantity</div>
              <div className="font-extrabold tabular-nums text-accent-hover">{balanceQty.toLocaleString()} pcs</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <QtyField
              label="OK Pcs"
              value={completeQtys.ok}
              onChange={(v) => setCompleteQtys((prev) => ({ ...prev, ok: v.replace(/\D/g, '').replace(/^0+(?=\d)/, '') }))}
            />
            <QtyField
              label="Material Rejection Pcs"
              value={completeQtys.mat}
              onChange={(v) => setCompleteQtys((prev) => ({ ...prev, mat: v.replace(/\D/g, '').replace(/^0+(?=\d)/, '') }))}
            />
            <QtyField
              label="Machine Rejection Pcs"
              value={completeQtys.mac}
              onChange={(v) => setCompleteQtys((prev) => ({ ...prev, mac: v.replace(/\D/g, '').replace(/^0+(?=\d)/, '') }))}
            />
            <QtyField
              label="Rework Pcs"
              value={completeQtys.rework}
              onChange={(v) => setCompleteQtys((prev) => ({ ...prev, rework: v.replace(/\D/g, '').replace(/^0+(?=\d)/, '') }))}
            />
          </div>

          <div className="flex items-center justify-between text-[13.5px] font-semibold text-ink-2">
            <span>
              Final Total: <strong className="ml-1 font-extrabold tabular-nums text-ink">{(cumulative.total + completeTotal).toLocaleString()} pcs</strong>
            </span>
            {balanceQty > 0 && (
              <button
                type="button"
                onClick={() => setCompleteQtys((prev) => ({ ...prev, ok: String(balanceQty) }))}
                className="text-[13px] font-bold text-accent hover:underline"
              >
                Fill balance ({balanceQty.toLocaleString()}) as OK
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <Button onClick={() => setCompleteOpen(false)} className="px-6">
              Cancel
            </Button>
            <Button variant="primary" onClick={confirmComplete} className="px-6">
              Confirm &amp; Complete
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!recordSuccess} onDismiss={() => setRecordSuccess(null)} className="max-w-[460px]">
        <div className="flex flex-col items-center px-7 pb-6 pt-8 text-center short:px-6 short:pb-5 short:pt-6">
          <SuccessBadge />
          <h2 className="mt-3 text-[21px] font-bold tracking-tight text-ink short:text-[19px]">
            Production quantity recorded successfully.
          </h2>
          <p className="mt-1.5 text-[14.5px] font-medium tabular-nums text-ink-2">
            {recordSuccess ? `${recordSuccess.qty.toLocaleString()} pcs recorded · Session total: ${recordSuccess.sessionTotal.toLocaleString()} pcs` : ''}
          </p>
          <Button
            variant="primary"
            onClick={() => {
              setRecordSuccess(null)
              p.onBack?.()
            }}
            className="mt-6 w-full px-6"
          >
            Done
          </Button>
        </div>
      </Modal>

      <Modal open={!!completeSuccess} className="max-w-[460px]">
        <div className="flex flex-col items-center px-7 pb-6 pt-8 text-center short:px-6 short:pb-5 short:pt-6">
          <SuccessBadge />
          <h2 className="mt-3 text-[21px] font-bold tracking-tight text-ink short:text-[19px]">
            Production completed successfully.
          </h2>
          <p className="mt-1.5 text-[14.5px] font-medium tabular-nums text-ink-2">
            {completeSuccess ? `${mod.name} · Machine ${setup.machine} · ${completeSuccess.total.toLocaleString()} pcs` : ''}
          </p>
          <Button
            variant="primary"
            onClick={() => {
              if (!completeSuccess) return
              const next = completeSuccess
              setCompleteSuccess(null)
              p.onComplete?.(next.entry, next.total)
            }}
            className="mt-6 w-full px-6"
          >
            Done
            <ArrowRight className="size-5" />
          </Button>
        </div>
      </Modal>
    </TabletAppShell>
  )
}

function StatChip({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`flex min-w-[68px] flex-col items-center justify-center rounded-lg px-2.5 py-1.5 ${tone}`}>
      <span className="text-[11px] font-bold uppercase tracking-wide opacity-85">{label}</span>
      <span className="text-[17px] font-extrabold leading-tight tabular-nums">{value.toLocaleString()}</span>
    </div>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line/70 py-2.5 last:border-b-0 short:py-1.5">
      <span className="shrink-0 text-[14px] font-semibold text-ink-3">{label}</span>
      <span className="min-w-0 truncate text-right text-[15.5px] font-extrabold tabular-nums text-ink" title={value}>
        {value}
      </span>
    </div>
  )
}

function QtyField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const num = value === '' ? 0 : Number(value)
  const active = num > 0
  const valRef = useRef(num)
  const onChangeRef = useRef(onChange)
  valRef.current = num
  onChangeRef.current = onChange

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const repeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current)
      holdTimerRef.current = null
    }
    if (repeatTimerRef.current) {
      clearInterval(repeatTimerRef.current)
      repeatTimerRef.current = null
    }
  }

  useEffect(() => stopHold, [])

  const applyStep = (delta: number) => {
    const next = Math.max(0, valRef.current + delta)
    valRef.current = next
    onChangeRef.current(next === 0 ? '' : String(next))
  }

  const startHold = (delta: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    stopHold()
    applyStep(delta)
    holdTimerRef.current = setTimeout(() => {
      repeatTimerRef.current = setInterval(() => applyStep(delta), 60)
    }, 320)
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5 short:gap-1">
      <span className="truncate text-[13.5px] font-bold text-ink">{label}</span>
      <div
        className={`flex h-12 w-full min-w-0 items-center overflow-hidden rounded-lg border transition-[border-color,background-color,box-shadow] duration-150 focus-within:border-accent focus-within:bg-surface focus-within:ring-3 focus-within:ring-accent/15 short:h-11 ${
          active ? 'border-accent bg-surface' : 'border-transparent bg-[#f7ebe3]'
        }`}
      >
        <button
          type="button"
          onPointerDown={startHold(-1)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              applyStep(-1)
            }
          }}
          aria-label={`Decrease ${label}`}
          className={`flex h-full w-11 shrink-0 select-none items-center justify-center border-r transition-colors hover:bg-accent-soft/60 active:scale-95 ${
            active ? 'border-line text-accent' : 'border-[#ead6c8] text-ink-3/60'
          }`}
        >
          <Minus className="size-4.5" strokeWidth={2.25} aria-hidden="true" />
        </button>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label={label}
          placeholder="0000"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-full w-full min-w-0 bg-transparent px-2 text-center text-[17px] font-extrabold tabular-nums text-ink outline-none placeholder:font-semibold placeholder:text-ink-3/45"
        />
        <button
          type="button"
          onPointerDown={startHold(1)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              applyStep(1)
            }
          }}
          aria-label={`Increase ${label}`}
          className={`flex h-full w-11 shrink-0 select-none items-center justify-center border-l transition-colors hover:bg-accent-soft/60 active:scale-95 ${
            active ? 'border-line text-accent' : 'border-[#ead6c8] text-ink-3/60'
          }`}
        >
          <Plus className="size-4.5" strokeWidth={2.25} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export const args = {
  state: 'default',
  module: DEMO_SETUP.module,
  date: DEMO_SETUP.date,
  team: DEMO_SETUP.team,
  shift: DEMO_SETUP.shift,
  machine: DEMO_SETUP.machine,
  startTime: '14:00',
  endTime: '12:00',
  qty: '',
  remarks: '',
}

export const argTypes = {
  module: { control: 'select', options: ['cnc', 'conventional', 'rod-cutting'] },
  state: { control: 'select', options: ['default', 'validation', 'saved', 'inspection', 'inspected'] },
}
