import React, { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Info,
  Minus,
  Plus,
  Settings,
  ShieldCheck,
  Target,
  Users,
  X,
} from 'lucide-react'

import { TabletAppShell } from '../shared/components/TabletAppShell'
import type { NavId } from '../shared/components/HeaderNavigation'
import { Field, SelectInput, TextInput } from '../shared/components/Field'
import { Button } from '../shared/components/Button'
import { Modal } from '../shared/components/Modal'
import { PartImage } from '../shared/components/PartImage'
import { SuccessBadge } from '../shared/components/SuccessBadge'
import { showToast } from '../shared/components/Toast'
import { COMPONENTS, EMPLOYEE, PROGRAMS, ROUTE_CARDS, TEAMS, moduleById, processForProgram, type Employee, type JobSetup, type ModuleId, type SetupValues } from '../shared/data/mock'
import { formatClock, formatISODate, formatTime12, todayISO } from '../shared/lib/time'

export type ClearedEntry = {
  id: string
  date: string
  time: string
  recordedBy?: string
  productionType?: string
  ok: number
  mat: number
  mac: number
  rework: number
  total: number
}

export type EntryValues = {
  componentNo: string
  componentName: string
  operation: string
  startTime: string
  endTime: string
  qty: number
  remarks: string
  okQty?: number
  matRejQty?: number
  macRejQty?: number
  reworkQty?: number
}

type Props = Partial<typeof args> & {
  details?: JobSetup
  module?: ModuleId
  employee?: Employee
  recorded?: ClearedEntry[]
  onBack?: () => void
  onContinue?: (v: SetupValues) => void
  onDelete?: (entryIds: string[]) => void
  onRecord?: (v: SetupValues, batch: ClearedEntry) => void
  onComplete?: (v: SetupValues, finalEntry: EntryValues) => void
  onNavigate?: (id: NavId) => void
}

const DRAWING_BY_PART: Record<string, string> = {
  'PN-10234': 'DWG-HYD-HSG-2026-000103',
  'AX-2207': 'DWG-AXL-SHF-2026-000145',
  'FL-1180': 'DWG-HUB-FLG-2026-000118',
  'BS-0934': 'DWG-BRG-SLV-2026-000093',
  'PN-0412': 'DWG-PVT-PIN-2026-000041',
  'RM-EN8-42': 'DWG-ROD-EN8-2026-000042',
  'RM-EN8-32': 'DWG-ROD-EN8-2026-000032',
}
const REJECTION_REASONS = ['Surface Roughness', 'Dimensional Oversize', 'Tool Breakage', 'Material Defect', 'None'] as const

type EntryState = {
  partNo: string
  partDescription: string
  programNo: string
  process: string
  routeCard: string
  routeQty: string
  batch: string
  drawingNumber: string
  machine: string
  targetQty: string
  producedQty: string
  rejectionQty: string
  reworkQty: string
  rejectionReason: string
  remarks: string
  runningHours: number
  setupHours: number
  downtimeHours: number
}

function currentShiftDetails(now = new Date()): string {
  const hour = now.getHours()
  return hour >= 8 && hour < 20
    ? 'Shift A - 8:00 AM to 8:00 PM'
    : 'Shift B - 8:00 PM to 8:00 AM'
}

function initialEntry(machineId: string): EntryState {
  const defaultPart = 'PN-10234'
  const defaultProgram = PROGRAMS[0].id
  const defaultRoute = ROUTE_CARDS[0]
  return {
    partNo: defaultPart,
    partDescription: 'Housing - Ø32',
    programNo: defaultProgram,
    process: processForProgram(defaultProgram),
    routeCard: defaultRoute.id,
    routeQty: defaultRoute.qty,
    batch: 'B-261101-01',
    drawingNumber: DRAWING_BY_PART[defaultPart] ?? 'DWG-HYD-HSG-2026-000103',
    machine: machineId || 'CNC-03',
    targetQty: '1000',
    producedQty: '620',
    rejectionQty: '8',
    reworkQty: '12',
    rejectionReason: REJECTION_REASONS[0],
    remarks: 'Tool wear – corrected and continued.',
    runningHours: 6.5,
    setupHours: 0.5,
    downtimeHours: 1.0,
  }
}

export default function ProductionSetup(props: Props) {
  const { module, machine: m0, employee, onBack, onContinue, onRecord, onComplete, onNavigate } = { ...args, ...props }
  const mod = moduleById(module as ModuleId)
  const shiftDetails = useMemo(() => currentShiftDetails(), [])
  const [form, setForm] = useState<EntryState>(() => {
    const base = initialEntry(m0 || 'CNC-03')
    if (!props.details) return base
    const d = props.details
    const comp = COMPONENTS.cnc.concat(COMPONENTS.conventional, COMPONENTS['rod-cutting']).find((c) => c.componentNo === d.componentNo)
    return {
      ...base,
      partNo: d.componentNo || base.partNo,
      partDescription: comp?.componentName ?? base.partDescription,
      programNo: d.program || base.programNo,
      process: processForProgram(d.program) || base.process,
      routeCard: d.routeCard || base.routeCard,
      routeQty: d.routeQty || base.routeQty,
      batch: d.batch || base.batch,
      drawingNumber: d.drawingRev || base.drawingNumber,
      targetQty: d.planQty || base.targetQty,
      producedQty: '',
      rejectionQty: '0',
      reworkQty: '0',
      remarks: d.remarks ?? base.remarks,
    }
  })
  const [touched, setTouched] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [isSaved, setIsSaved] = useState(!!props.details)
  const [localRecorded, setLocalRecorded] = useState<ClearedEntry[]>([])
  const [viewClearedOpen, setViewClearedOpen] = useState(false)
  const [completeOpen, setCompleteOpen] = useState(false)
  const [completeQtys, setCompleteQtys] = useState({ ok: '', mat: '', mac: '', rework: '' })
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [recordedPopup, setRecordedPopup] = useState<{ deleted?: boolean; count: number; total: number; message: string } | null>(null)
  const [completedPopup, setCompletedPopup] = useState<{ total: number } | null>(null)
  const [pendingSetupPayload, setPendingSetupPayload] = useState<SetupValues | null>(null)
  const [pendingFinalEntry, setPendingFinalEntry] = useState<EntryValues | null>(null)
  const [leaveAction, setLeaveAction] = useState<(() => void) | null>(null)
  const recordedEntries = props.recorded?.length ? props.recorded : localRecorded

  const moduleComponents = COMPONENTS[mod.id]
  const allComponents = useMemo(
    () => COMPONENTS.cnc.concat(COMPONENTS.conventional, COMPONENTS['rod-cutting']),
    [],
  )

  const update = <K extends keyof EntryState>(key: K, value: EntryState[K]) => {
    setDirty(true)
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handlePartChange = (partNo: string) => {
    setDirty(true)
    const comp = allComponents.find((c) => c.componentNo === partNo)
    setForm((prev) => ({
      ...prev,
      partNo,
      partDescription: comp?.componentName ?? '',
      drawingNumber: DRAWING_BY_PART[partNo] ?? '',
    }))
  }

  const handleProgramChange = (programNo: string) => {
    setDirty(true)
    setForm((prev) => ({
      ...prev,
      programNo,
      process: processForProgram(programNo),
    }))
  }

  const handleRouteCardChange = (routeCardId: string) => {
    setDirty(true)
    const match = ROUTE_CARDS.find((r) => r.id === routeCardId)
    setForm((prev) => ({
      ...prev,
      routeCard: routeCardId,
      routeQty: match?.qty ?? '',
    }))
  }

  const targetNum = Math.max(0, Number(form.targetQty) || 0)
  const producedNum = Math.max(0, Number(form.producedQty) || 0)
  const rejectionNum = Math.max(0, Number(form.rejectionQty) || 0)
  const reworkNum = Math.max(0, Number(form.reworkQty) || 0)
  const goodQty = Math.max(0, producedNum - rejectionNum)

  const availableHours = Math.max(0.25, form.runningHours + form.setupHours + form.downtimeHours)
  const machineEfficiency = ((form.runningHours + form.setupHours) / availableHours) * 100
  const qualityFactor = producedNum > 0 ? (goodQty / producedNum) * 100 : 100
  const vsTargetOutput = targetNum > 0 ? (goodQty / targetNum) * 100 : 0
  const stdRatePerHr = 103.68 // Standard output reference for 6.5h running -> 92.0% at 620 pcs
  const standardTargetForRun = form.runningHours > 0 ? form.runningHours * stdRatePerHr : 0
  const operatorEfficiency = standardTargetForRun > 0 ? Math.min(100, (producedNum / standardTargetForRun) * 100) : 0
  const oee = (machineEfficiency / 100) * (operatorEfficiency / 100) * (qualityFactor / 100) * 100
  const cycleTimeSec = form.runningHours > 0 && producedNum > 0 ? (form.runningHours * 3600) / producedNum : 0

  const adjustHours = (key: 'runningHours' | 'setupHours' | 'downtimeHours', delta: number) => {
    setDirty(true)
    setForm((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.round((prev[key] + delta) * 100) / 100),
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

  const handleClear = () => {
    if (isSaved || recordedEntries.length > 0) return
    setDirty(false)
    setTouched(false)
    setForm({
      partNo: '',
      partDescription: '',
      programNo: '',
      process: '',
      routeCard: '',
      routeQty: '',
      batch: '',
      drawingNumber: '',
      machine: form.machine,
      targetQty: '0',
      producedQty: '',
      rejectionQty: '0',
      reworkQty: '0',
      rejectionReason: REJECTION_REASONS[0],
      remarks: '',
      runningHours: 0,
      setupHours: 0,
      downtimeHours: 0,
    })
    showToast('Form cleared.')
  }

  const handleSaveDraft = () => {
    setDirty(false)
    showToast('Production entry saved as draft.')
  }

  const isRunningSession = isSaved || recordedEntries.length > 0
  const canSubmit = !isRunningSession || (dirty && form.producedQty.trim() !== '' && Number(form.producedQty) > 0)
  const cumulativeTotal = recordedEntries.reduce((sum, e) => sum + e.total, 0)
  const balanceQty = Math.max(0, targetNum - cumulativeTotal)

  const buildSetupPayload = (): SetupValues => ({
    date: todayISO(),
    team: TEAMS[0],
    shift: 'A',
    machine: form.machine,
    details: {
      componentNo: form.partNo,
      planQty: String(targetNum),
      planUom: 'Nos',
      routeCard: form.routeCard,
      routeQty: form.routeQty || String(targetNum),
      program: form.programNo,
      runningFrom: '06:30',
      runningTo: '13:00',
      settingFrom: '06:00',
      settingTo: '06:30',
      batch: form.batch,
      workOrder: '',
      drawingRev: form.drawingNumber,
      customer: '',
      remarks: form.remarks,
    },
  })

  const deleting = recordedEntries.find(entry => entry.id === deleteId)
  const deleteAll = deleteId === 'all'
  const handleDelete = () => {
    const targets = deleteAll ? recordedEntries : deleting ? [deleting] : []
    if (!targets.length) return
    const ids = targets.map(entry => entry.id)
    const count = targets.reduce((sum, entry) => sum + entry.total, 0)
    setLocalRecorded(entries => entries.filter(entry => !ids.includes(entry.id)))
    props.onDelete?.(ids)
    setIsSaved(recordedEntries.length > targets.length)
    setDeleteId(null)
    setRecordedPopup({
      deleted: true,
      count,
      total: cumulativeTotal - count,
      message: deleteAll ? 'All entries deleted successfully.' : 'Entry deleted successfully.',
    })
  }

  const handleSubmit = () => {
    setTouched(true)
    const missing: [string, string][] = [
      [form.partNo.trim(), 'Item Name / Part Number'],
      [form.programNo.trim(), 'Program Number'],
      [form.routeCard.trim(), 'Routecard Number'],
      [form.producedQty.trim(), 'Produced Qty'],
    ]
    const firstMissing = missing.find(([val]) => !val)
    if (firstMissing) {
      showToast(`Enter ${firstMissing[1]} to continue.`)
      return
    }

    const payload = buildSetupPayload()
    const batch: ClearedEntry = {
      id: `CE-${Date.now()}`,
      date: formatISODate(todayISO()),
      time: formatTime12(formatClock(new Date())),
      recordedBy: EMPLOYEE.name,
      productionType: mod.short,
      ok: goodQty,
      mat: rejectionNum,
      mac: 0,
      rework: reworkNum,
      total: producedNum,
    }

    const wasRunning = isRunningSession
    setDirty(false)
    setIsSaved(true)
    setTouched(false)
    setLocalRecorded((prev) => [batch, ...prev])
    setForm((prev) => ({ ...prev, producedQty: '', rejectionQty: '0', reworkQty: '0' }))
    onRecord?.(payload, batch)
    onContinue?.(payload)
    setRecordedPopup({
      count: batch.total,
      total: cumulativeTotal + batch.total,
      message: wasRunning ? 'Production recorded successfully.' : 'Production taken successfully.',
    })
  }

  const openCompleteModal = () => {
    const balance = Math.max(0, targetNum - cumulativeTotal)
    setCompleteQtys({ ok: balance > 0 ? String(balance) : '', mat: '', mac: '', rework: '' })
    setCompleteOpen(true)
  }

  const completeTotal =
    (Number(completeQtys.ok) || 0) +
    (Number(completeQtys.mat) || 0) +
    (Number(completeQtys.mac) || 0) +
    (Number(completeQtys.rework) || 0)

  const handleConfirmComplete = () => {
    const comp = allComponents.find((c) => c.componentNo === form.partNo)
    const totals = recordedEntries.reduce(
      (acc, e) => ({ ok: acc.ok + e.ok, mat: acc.mat + e.mat, mac: acc.mac + e.mac, rework: acc.rework + e.rework }),
      { ok: 0, mat: 0, mac: 0, rework: 0 },
    )
    const finalOk = totals.ok + (Number(completeQtys.ok) || 0)
    const finalMat = totals.mat + (Number(completeQtys.mat) || 0)
    const finalMac = totals.mac + (Number(completeQtys.mac) || 0)
    const finalRework = totals.rework + (Number(completeQtys.rework) || 0)
    const finalQty = finalOk + finalMat + finalMac + finalRework
    if (finalQty <= 0) {
      showToast('Enter at least 1 piece to complete production.')
      return
    }

    const payload = buildSetupPayload()
    const finalEntry: EntryValues = {
      componentNo: form.partNo,
      componentName: comp?.componentName ?? form.partDescription,
      operation: form.process || comp?.operations[0] || '',
      startTime: '06:30',
      endTime: '13:00',
      qty: finalQty,
      remarks: form.remarks,
      okQty: finalOk,
      matRejQty: finalMat,
      macRejQty: finalMac,
      reworkQty: finalRework,
    }

    setCompleteOpen(false)
    setDirty(false)
    setPendingSetupPayload(payload)
    setPendingFinalEntry(finalEntry)
    setCompletedPopup({ total: finalQty })
  }

  return (
    <TabletAppShell menu={`${mod.name} · Entry`} active="production" employee={employee} onNavigate={(id) => requestLeave(() => onNavigate?.(id))}>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-8 py-5 short:px-5 short:py-3">
        <div className="mx-auto mt-[22px] flex min-h-0 w-full max-w-[1160px] flex-1 flex-col gap-3.5 short:mt-2 short:gap-2.5 [&_label>span:first-child]:font-extrabold">
          {/* Top bar + centered 4 KPI cards */}
          <div className="grid shrink-0 grid-cols-[36px_minmax(0,1fr)_36px] items-center gap-4">
            <button
              type="button"
              onClick={() => requestLeave(onBack)}
              aria-label="Back"
              className="relative -top-[20px] flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-95 short:top-0"
            >
              <ArrowLeft className="size-4.5" />
            </button>

            <div className="relative -top-[20px] grid w-full max-w-[1000px] grid-cols-4 justify-self-center gap-3.5 short:top-0 short:gap-2">
              <KpiChip icon={<Target className="size-6 text-accent short:size-4.5" />} label="OEE" value={`${oee.toFixed(1)} %`} tone="accent" />
              <KpiChip icon={<Settings className="size-6 text-ok short:size-4.5" />} label="Machine Eff." value={`${machineEfficiency.toFixed(1)} %`} tone="ok" />
              <KpiChip icon={<Users className="size-6 text-ink-2 short:size-4.5" />} label="Operator Eff." value={`${operatorEfficiency.toFixed(1)} %`} tone="neutral" />
              <KpiChip icon={<ShieldCheck className="size-6 text-amber short:size-4.5" />} label="Quality Factor" value={`${qualityFactor.toFixed(1)} %`} tone="amber" />
            </div>

            <div aria-hidden="true" />
          </div>

          <div className="-mt-[16px] min-h-0 overflow-y-auto short:mt-0 [scrollbar-width:thin]">
          {/* Main 2-column content area: Component Details (left) + Time/Efficiency/Image (right) */}
          <div className="mb-3.5 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_396px] short:mb-2.5 short:gap-3">
            <section className="grid grid-cols-1 gap-x-5 gap-y-2 rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_3px_rgba(22,22,22,0.04)] sm:grid-cols-2 short:gap-y-1.5 short:p-3.5">
              <div className="flex items-start justify-between gap-2 sm:col-span-2">
                <h2 className="inline-flex self-start items-center rounded-[8px] bg-accent px-3.5 py-1 text-[15px] font-extrabold leading-tight tracking-tight text-white shadow-xs short:px-3 short:py-0.5 short:text-[13.5px]">Component Details</h2>
                <div className="inline-flex items-stretch text-[14.5px] font-extrabold leading-tight tracking-tight short:text-[13px]">
                  <span className="flex items-center rounded-l-lg border border-chrome bg-chrome px-3 py-1 text-white short:px-2.5 short:py-0.5">
                    {mod.name}
                  </span>
                  <span className="flex items-center rounded-r-lg border border-l-0 border-accent/25 bg-accent-soft px-3.5 py-1 text-accent-hover short:px-2.5 short:py-0.5">
                    Machine : {form.machine || 'CNC-03'}
                  </span>
                </div>
              </div>
                {/* 1) Item Name / Part Number & 2) Item Description (Auto) */}
                <Field label="Item Name / Part Number" required>
                  <SelectInput
                    aria-label="Item Name / Part Number"
                    value={form.partNo}
                    disabled={isRunningSession}
                    invalid={touched && !form.partNo.trim()}
                    onChange={(e) => handlePartChange(e.target.value)}
                    className="[&_button]:h-10 [&_button]:text-[15.5px] short:[&_button]:h-9"
                  >
                    <option value="">Select item / part number</option>
                    {moduleComponents.map((c) => (
                      <option key={c.componentNo} value={c.componentNo}>
                        {`${c.componentNo} · ${c.componentName}`}
                      </option>
                    ))}
                  </SelectInput>
                </Field>

                <Field label="Item Description">
                  <div className="flex h-10 items-center rounded-lg border border-line bg-readonly px-3.5 text-[15.5px] font-medium text-ink short:h-9">
                    <span className="truncate">{form.partDescription || '—'}</span>
                  </div>
                </Field>

                {/* 3) Program Number & 4) Process (Auto Fetch) */}
                <Field label="Program Number" required>
                  <SelectInput
                    aria-label="Program Number"
                    value={form.programNo}
                    disabled={isRunningSession}
                    invalid={touched && !form.programNo.trim()}
                    onChange={(e) => handleProgramChange(e.target.value)}
                    className="[&_button]:h-10 [&_button]:text-[15.5px] short:[&_button]:h-9"
                  >
                    <option value="">Select program number</option>
                    {PROGRAMS.map((prg) => (
                      <option key={prg.id} value={prg.id}>
                        {prg.id}
                      </option>
                    ))}
                  </SelectInput>
                </Field>

                <Field label="Process">
                  <div className="flex h-10 items-center rounded-lg border border-line bg-readonly px-3.5 text-[15.5px] font-medium text-ink short:h-9">
                    <span className="truncate">{form.process || '—'}</span>
                  </div>
                </Field>

                {/* 5) Routecard Number & 6) Routecard Quantity (Auto) */}
                <Field label="Routecard Number" required>
                  <SelectInput
                    aria-label="Routecard Number"
                    value={form.routeCard}
                    disabled={isRunningSession}
                    invalid={touched && !form.routeCard.trim()}
                    onChange={(e) => handleRouteCardChange(e.target.value)}
                    className="[&_button]:h-10 [&_button]:text-[15.5px] short:[&_button]:h-9"
                  >
                    <option value="">Select routecard number</option>
                    {ROUTE_CARDS.map((rc) => (
                      <option key={rc.id} value={rc.id} data-accent-text={Number(rc.qty).toLocaleString()}>
                        {rc.id}
                      </option>
                    ))}
                  </SelectInput>
                </Field>

                <Field label="Shift Details">
                  <div className="flex h-10 items-center rounded-lg border border-line bg-readonly px-3.5 text-[15.5px] font-bold text-ink short:h-9">
                    <span className="truncate">{shiftDetails}</span>
                  </div>
                </Field>

                {/* 7) Batch / Lot Number & 8) Drawing Number (Auto) */}
                <Field label="Batch / Lot Number">
                  <TextInput
                    aria-label="Batch / Lot Number"
                    placeholder="B-261101-01"
                    disabled={isRunningSession}
                    value={form.batch}
                    onChange={(e) => update('batch', e.target.value)}
                    className={`h-10 text-[15.5px] short:h-9 ${isRunningSession ? 'cursor-not-allowed border-line bg-readonly text-ink-2' : ''}`}
                  />
                </Field>

                <Field label="Drawing Number">
                  <div className="flex h-10 items-center rounded-lg border border-line bg-readonly px-3.5 text-[15.5px] font-medium text-ink short:h-9">
                    <span className="truncate">{form.drawingNumber || '—'}</span>
                  </div>
                </Field>
              </section>

            {/* Right Column: Time Details + Operator Efficiency + Item Image */}
            <div className="flex min-h-0 flex-col justify-between gap-4 short:gap-2.5">
              <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:gap-1.5 short:p-3">
                <h2 className="inline-flex self-start items-center rounded-[8px] bg-accent px-3.5 py-1 text-[15px] font-extrabold leading-tight tracking-tight text-white shadow-xs short:px-3 short:py-0.5 short:text-[13.5px]">Time Details (Hours)</h2>

                <HourStepper label="Running" value={form.runningHours} onStep={(d) => adjustHours('runningHours', d)} />
                <HourStepper label="Setup / Changeover" value={form.setupHours} onStep={(d) => adjustHours('setupHours', d)} />
                <HourStepper label="Downtime" value={form.downtimeHours} onStep={(d) => adjustHours('downtimeHours', d)} />

                <div className="mt-0.5 flex items-center justify-between rounded-xl border border-accent/20 bg-accent-soft/60 px-3.5 py-2">
                  <span className="text-[14px] font-bold text-ink">Available Time</span>
                  <span className="text-[16px] font-extrabold tabular-nums text-accent-hover">
                    {availableHours.toFixed(2)} <span className="text-[13px] font-bold text-ink-2">Hrs</span>
                  </span>
                </div>
              </section>

              <div className="flex flex-1 items-stretch gap-4 short:gap-2.5">
                <section className="flex min-w-0 flex-1 flex-col justify-between gap-2 rounded-2xl border border-line bg-surface p-3.5 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:gap-1.5 short:p-3">
                  <h2 className="inline-flex self-start items-center rounded-[8px] bg-accent px-3.5 py-1 text-[14.5px] font-extrabold leading-tight tracking-tight text-white shadow-xs short:px-3 short:py-0.5 short:text-[13px]">Operator Efficiency</h2>

                  <div className="flex flex-col gap-2 short:gap-1.5">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/70 px-2 py-1 short:py-0.5">
                      <div className="flex min-w-0 items-center gap-1 text-[12px] font-bold text-ink">
                        <span className="truncate">Vs. Standard Output</span>
                        <Info className="size-3 shrink-0 text-ink-3" aria-hidden="true" />
                      </div>
                      <span className="shrink-0 rounded-md bg-ok-soft px-1.5 py-0.5 text-[13px] font-extrabold tabular-nums text-ok">
                        {operatorEfficiency.toFixed(1)} %
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/70 px-2 py-1 short:py-0.5">
                      <div className="flex min-w-0 items-center gap-1 text-[12px] font-bold text-ink">
                        <span className="truncate">Vs. Target Output</span>
                        <Info className="size-3 shrink-0 text-ink-3" aria-hidden="true" />
                      </div>
                      <span className="shrink-0 rounded-md bg-accent-soft px-1.5 py-0.5 text-[13px] font-extrabold tabular-nums text-accent-hover">
                        {vsTargetOutput.toFixed(1)} %
                      </span>
                    </div>
                  </div>
                </section>

                <section className="flex w-[144px] shrink-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:w-[112px] short:p-1">
                  <PartImage partNo={form.partNo} className="min-h-0 w-full flex-1 scale-110" />
                  <span className="shrink-0 text-[12.5px] font-bold text-ink-3">Item Image</span>
                </section>
              </div>
            </div>
          </div>

          {/* Production Quantities Card */}
          <section className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_3px_rgba(22,22,22,0.04)] short:gap-2 short:p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="inline-flex self-start items-center rounded-[8px] bg-accent px-3.5 py-1 text-[15px] font-extrabold leading-tight tracking-tight text-white shadow-xs short:px-3 short:py-0.5 short:text-[13.5px]">Production Quantities</h2>
              <div className="flex items-center gap-3 text-[14px] font-bold tabular-nums text-ink-2">
                <span>
                  Cycle Time: <strong className="font-extrabold text-ink">{cycleTimeSec > 0 ? `${cycleTimeSec.toFixed(1)} sec/pc` : '—'}</strong>
                </span>
                <span className="h-3.5 w-px bg-line-strong" aria-hidden="true" />
                <span>
                  Cleared: <strong className="font-extrabold text-ink">{cumulativeTotal.toLocaleString()} Nos</strong>
                </span>
                <span className="h-3.5 w-px bg-line-strong" aria-hidden="true" />
                <span>
                  Balance to Clear: <strong className="font-extrabold text-accent-hover">{balanceQty.toLocaleString()} Nos</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2.5">
              <QtyStatTile
                label="Target Qty"
                value={form.targetQty}
                onChange={(v) => update('targetQty', v)}
                tone="neutral"
              />
              <QtyStatTile
                label="Produced Qty"
                required
                invalid={touched && !form.producedQty.trim()}
                value={form.producedQty}
                onChange={(v) => update('producedQty', v)}
                tone="ok"
              />
              <QtyStatTile
                label="Rejection Qty"
                value={form.rejectionQty}
                onChange={(v) => update('rejectionQty', v)}
                tone="rej"
              />
              <QtyStatTile
                label="Rework Qty"
                value={form.reworkQty}
                onChange={(v) => update('reworkQty', v)}
                tone="amber"
              />
              <div className="flex flex-col justify-between rounded-xl border border-ok/30 bg-ok-soft/70 px-3 py-2">
                <span className="truncate text-[15px] font-extrabold text-ok short:text-[13.5px]">Good Qty</span>
                <div className="mt-1 flex items-baseline justify-between gap-1">
                  <span className="text-[21px] font-extrabold leading-none tabular-nums text-ok short:text-[18px]">
                    {goodQty.toLocaleString()}
                  </span>
                  <span className="text-[13px] font-bold text-ink-3">Nos</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[240px_minmax(0,1fr)]">
              <Field label="Rejection Reason">
                <SelectInput
                  aria-label="Rejection Reason"
                  value={form.rejectionReason}
                  onChange={(e) => update('rejectionReason', e.target.value)}
                  className="[&_button]:h-10 [&_button]:text-[15px] short:[&_button]:h-9"
                >
                  {REJECTION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field label="Remarks">
                <TextInput
                  aria-label="Remarks"
                  placeholder="Tool wear – corrected and continued."
                  value={form.remarks}
                  onChange={(e) => update('remarks', e.target.value)}
                  className="h-10 text-[15px] short:h-9"
                />
              </Field>
            </div>
          </section>

          </div>
          {/* Bottom Action Bar */}
          <div className="flex shrink-0 items-center justify-between pt-0.5">
            {recordedEntries.length > 0 ? (
              <div className="flex items-center gap-3">
                <Button variant="secondary" className="h-10 border-rej/40 px-5 font-bold text-rej hover:bg-rej-soft"
                  onClick={() => setDeleteId(recordedEntries.length === 1 ? recordedEntries[0].id : '')}>
                  Delete
                </Button>
                <Button variant="secondary" onClick={() => setViewClearedOpen(true)} className="h-10 px-5 font-bold">
                  View Cleared Entries
                </Button>
              </div>
            ) : !isSaved ? (
              <Button variant="secondary" onClick={handleClear} className="h-10 px-5">
                Clear
              </Button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-3">
              {(isSaved || recordedEntries.length > 0) && (
                <Button variant="dark" onClick={openCompleteModal} className="h-10 px-5">
                  Clear Production
                </Button>
              )}
              <Button variant="primary" onClick={handleSubmit} disabled={!canSubmit} className="h-10 px-6">
                {isRunningSession ? 'Save' : 'Production taken'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Modal open={viewClearedOpen} onDismiss={() => setViewClearedOpen(false)} className="max-w-[860px]">
        <div className="flex items-center justify-between border-b border-line bg-surface-2 px-6 py-4">
          <div className="flex items-center gap-3">
            <h2 className="text-[18px] font-extrabold tracking-tight text-ink">
              View Cleared Entries ({recordedEntries.length})
            </h2>
            <span className="rounded-lg border border-line-strong bg-surface px-2.5 py-0.5 text-[13px] font-bold text-ink-2">
              {mod.name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setViewClearedOpen(false)}
            aria-label="Close cleared entries"
            className="flex size-9 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-surface hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="max-h-[340px] overflow-y-auto px-6 py-4">
          <div className="grid grid-cols-[105px_95px_110px_130px_1fr_1fr_1fr_1fr] gap-3 border-b border-line pb-2 text-[13px] font-bold text-ink-3">
            <span>Date</span>
            <span>Time</span>
            <span>Production</span>
            <span>User Name</span>
            <span className="text-right">OK</span>
            <span className="text-right">Rejection</span>
            <span className="text-right">Rework</span>
            <span className="text-right">Total</span>
          </div>
          {recordedEntries.map((entry) => (
            <div
              key={entry.id}
              className="grid grid-cols-[105px_95px_110px_130px_1fr_1fr_1fr_1fr] items-center gap-3 border-b border-line/60 py-2.5 text-[15px] font-bold tabular-nums text-ink last:border-b-0"
            >
              <span className="text-ink-2">{entry.date}</span>
              <span className="text-ink-2">{entry.time}</span>
              <span className="truncate font-semibold text-accent-hover">{entry.productionType || mod.short}</span>
              <span className="truncate font-semibold text-ink">{entry.recordedBy || EMPLOYEE.name}</span>
              <span className="text-right text-ok">{entry.ok.toLocaleString()}</span>
              <span className="text-right text-rej">{(entry.mat + entry.mac).toLocaleString()}</span>
              <span className="text-right text-amber">{entry.rework.toLocaleString()}</span>
              <span className="text-right text-ink">{entry.total.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={completeOpen} onDismiss={() => setCompleteOpen(false)} className="max-w-[740px]">
        <div className="flex items-center justify-between border-b border-line bg-surface-2 px-6 py-4">
          <h2 className="text-[18px] font-extrabold tracking-tight text-ink">Complete Production</h2>
          <button
            type="button"
            onClick={() => setCompleteOpen(false)}
            aria-label="Close complete production"
            className="flex size-9 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-surface hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-6">
          <div className="grid grid-cols-3 gap-4 rounded-xl border border-line bg-surface-2/70 px-4 py-3">
            <div>
              <div className="text-[13px] font-semibold text-ink-3">Target Quantity</div>
              <div className="text-[16px] font-extrabold tabular-nums text-ink">{targetNum.toLocaleString()} Nos</div>
            </div>
            <div>
              <div className="text-[13px] font-semibold text-ink-3">Already Recorded</div>
              <div className="text-[16px] font-extrabold tabular-nums text-ink">{cumulativeTotal.toLocaleString()} pcs</div>
            </div>
            <div>
              <div className="text-[13px] font-semibold text-ink-3">Balance Quantity</div>
              <div className="text-[16px] font-extrabold tabular-nums text-accent-hover">{balanceQty.toLocaleString()} pcs</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ['ok', 'OK Pcs'],
                ['mat', 'Material Rejection Pcs'],
                ['mac', 'Machine Rejection Pcs'],
                ['rework', 'Rework Pcs'],
              ] as const
            ).map(([k, lbl]) => (
              <Field key={k} label={lbl}>
                <input
                  aria-label={lbl}
                  inputMode="numeric"
                  placeholder="0"
                  value={completeQtys[k]}
                  onChange={(e) => {
                    if (/^\d*$/.test(e.target.value)) setCompleteQtys((p) => ({ ...p, [k]: e.target.value }))
                  }}
                  className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-center text-[16px] font-extrabold tabular-nums text-ink outline-none focus:border-accent focus:ring-3 focus:ring-accent/15"
                />
              </Field>
            ))}
          </div>

          <div className="flex items-center justify-between text-[14px]">
            <span className="font-semibold text-ink-2">
              Final Total: <strong className="font-extrabold tabular-nums text-ink">{(cumulativeTotal + completeTotal).toLocaleString()} pcs</strong>
            </span>
            {balanceQty > 0 && (
              <button
                type="button"
                onClick={() => setCompleteQtys((p) => ({ ...p, ok: String(balanceQty) }))}
                className="font-bold text-accent hover:underline"
              >
                Fill balance ({balanceQty.toLocaleString()}) as OK
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <Button variant="secondary" onClick={() => setCompleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleConfirmComplete}>
              Confirm &amp; Complete
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={deleteId !== null} onDismiss={() => setDeleteId(null)} className="max-w-[480px]">
        <div className="flex items-center justify-between border-b border-line bg-surface-2 px-6 py-4">
          <h2 className="text-[18px] font-extrabold tracking-tight text-accent-hover">Delete Production Entry</h2>
          <button type="button" aria-label="Close delete confirmation" onClick={() => setDeleteId(null)}
            className="flex size-9 items-center justify-center rounded-lg text-black hover:bg-surface">
            <X className="size-5" strokeWidth={3} />
          </button>
        </div>
        <div className="flex flex-col gap-4 p-6">
          <p className="font-semibold">{form.machine} · {form.partNo} · {form.routeCard}</p>
          {recordedEntries.length > 1 && (
            <label className="flex cursor-pointer items-center gap-2 py-2 font-bold">
              <span className="relative flex size-5 shrink-0 items-center justify-center">
                <input type="checkbox" className={`size-5 cursor-pointer appearance-none rounded-[6px] border focus-visible:ring-2 focus-visible:ring-accent/40 ${deleteAll ? 'border-accent bg-accent' : 'border-line-strong bg-surface'}`} checked={deleteAll}
                  onChange={e => setDeleteId(e.target.checked ? 'all' : '')} />
                {deleteAll && <Check aria-hidden="true" className="pointer-events-none absolute size-4 text-white" strokeWidth={3} />}
              </span>
              All entries in this session ({recordedEntries.length})
            </label>
          )}
          {deleteAll && (
            <p className="rounded-xl border border-line bg-surface-2 px-4 py-3 text-[15px]">
              Delete all <strong>{recordedEntries.length} entries</strong> totalling <strong>{cumulativeTotal.toLocaleString()} pcs</strong>?
              This will end the running session on {form.machine}.
            </p>
          )}
          {recordedEntries.length > 1 && !deleteAll && (
            <Field label="Saved entry" required>
              <SelectInput aria-label="Saved entry" value={deleteId ?? ''} onChange={e => setDeleteId(e.target.value)}>
                <option value="" disabled>Select entry</option>
                {recordedEntries.map((entry, index) => (
                  <option key={entry.id} value={entry.id}>
                    {index + 1}. {entry.date} · {entry.time} · {entry.total.toLocaleString()} pcs
                  </option>
                ))}
              </SelectInput>
            </Field>
          )}
          {deleting && (
            <p className="rounded-xl border border-line bg-surface-2 px-4 py-3 text-[15px]">
              Delete the <strong>{deleting.total.toLocaleString()} pcs</strong> recorded on {deleting.date} at {deleting.time}?
              {recordedEntries.length === 1 && ' This will also end the running session.'}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button className="h-10 short:h-10" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="primary" className="h-10 short:h-10 font-bold" disabled={!deleting && !deleteAll} onClick={handleDelete}>
              {deleteAll ? 'Delete All Entries' : 'Delete Entry'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!recordedPopup}
        onDismiss={() => {
          setRecordedPopup(null)
          onBack?.()
        }}
        className="max-w-[430px]"
      >
        <div className="flex flex-col items-center px-8 pb-7 pt-8 text-center">
          <SuccessBadge />
          <h2 className="mt-4 text-[22px] font-extrabold leading-snug tracking-tight text-ink">
            {recordedPopup?.message ?? 'Production taken successfully.'}
          </h2>
          {recordedPopup && (
            <p className="mt-2 text-[14px] font-semibold tabular-nums text-ink-2">
              {recordedPopup.count.toLocaleString()} pcs {recordedPopup.deleted ? 'deleted' : 'recorded'} · Cleared: {recordedPopup.total.toLocaleString()} · Balance:{' '}
              {Math.max(0, targetNum - recordedPopup.total).toLocaleString()} Nos
            </p>
          )}
          <Button
            variant="primary"
            onClick={() => {
              setRecordedPopup(null)
              onBack?.()
            }}
            className="mt-6 w-full"
          >
            Done
          </Button>
        </div>
      </Modal>

      <Modal
        open={!!completedPopup}
        onDismiss={() => {
          setCompletedPopup(null)
          if (pendingSetupPayload && pendingFinalEntry) onComplete?.(pendingSetupPayload, pendingFinalEntry)
        }}
        className="max-w-[430px]"
      >
        <div className="flex flex-col items-center px-8 pb-7 pt-8 text-center">
          <SuccessBadge />
          <h2 className="mt-4 text-[22px] font-extrabold leading-snug tracking-tight text-ink">
            Production completed successfully.
          </h2>
          {completedPopup && (
            <p className="mt-2 text-[14px] font-semibold tabular-nums text-ink-2">
              Total produced: {completedPopup.total.toLocaleString()} pcs
            </p>
          )}
          <Button
            variant="primary"
            onClick={() => {
              setCompletedPopup(null)
              if (pendingSetupPayload && pendingFinalEntry) onComplete?.(pendingSetupPayload, pendingFinalEntry)
            }}
            className="mt-6 w-full"
          >
            Done
          </Button>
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
          <p className="mt-2 text-[14.5px] font-medium leading-relaxed text-ink-2">
            You have entered details that haven’t been submitted yet. Discard them or continue editing?
          </p>

          <div className="mt-6 grid w-full grid-cols-2 gap-2 short:mt-5">
            <Button
              variant="secondary"
              onClick={() => {
                const action = leaveAction
                setLeaveAction(null)
                setDirty(false)
                action?.()
              }}
              className="h-11 short:h-10 px-3 text-[14.5px] border-rej/35 text-rej hover:border-rej/50 hover:bg-rej-soft"
            >
              Discard Changes
            </Button>
            <Button variant="primary" className="h-11 short:h-10 px-3 text-[14.5px] font-bold" onClick={() => setLeaveAction(null)}>
              Continue Editing
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={completeOpen} onDismiss={() => setCompleteOpen(false)} className="max-w-[740px]">
        <div className="flex items-center justify-between border-b border-line bg-surface-2 px-6 py-4">
          <h2 className="text-[18px] font-extrabold tracking-tight text-ink">Complete Production</h2>
          <button
            type="button"
            onClick={() => setCompleteOpen(false)}
            aria-label="Close complete production"
            className="flex size-9 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-surface hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-6">
          <div className="grid grid-cols-3 gap-4 rounded-xl border border-line bg-surface-2/70 px-4 py-3">
            <div>
              <div className="text-[13px] font-semibold text-ink-3">Target Quantity</div>
              <div className="text-[16px] font-extrabold tabular-nums text-ink">{targetNum.toLocaleString()} Nos</div>
            </div>
            <div>
              <div className="text-[13px] font-semibold text-ink-3">Already Recorded</div>
              <div className="text-[16px] font-extrabold tabular-nums text-ink">{cumulativeTotal.toLocaleString()} pcs</div>
            </div>
            <div>
              <div className="text-[13px] font-semibold text-ink-3">Balance Quantity</div>
              <div className="text-[16px] font-extrabold tabular-nums text-accent-hover">{balanceQty.toLocaleString()} pcs</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ['ok', 'OK Pcs'],
                ['mat', 'Material Rejection Pcs'],
                ['mac', 'Machine Rejection Pcs'],
                ['rework', 'Rework Pcs'],
              ] as const
            ).map(([k, lbl]) => (
              <Field key={k} label={lbl}>
                <input
                  aria-label={lbl}
                  inputMode="numeric"
                  placeholder="0"
                  value={completeQtys[k]}
                  onChange={(e) => {
                    if (/^\d*$/.test(e.target.value)) setCompleteQtys((p) => ({ ...p, [k]: e.target.value }))
                  }}
                  className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-center text-[16px] font-extrabold tabular-nums text-ink outline-none focus:border-accent focus:ring-3 focus:ring-accent/15"
                />
              </Field>
            ))}
          </div>

          <div className="flex items-center justify-between text-[14px]">
            <span className="font-semibold text-ink-2">
              Final Total: <strong className="font-extrabold tabular-nums text-ink">{(cumulativeTotal + completeTotal).toLocaleString()} pcs</strong>
            </span>
            {balanceQty > 0 && (
              <button
                type="button"
                onClick={() => setCompleteQtys((p) => ({ ...p, ok: String(balanceQty) }))}
                className="font-bold text-accent hover:underline"
              >
                Fill balance ({balanceQty.toLocaleString()}) as OK
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <Button variant="secondary" onClick={() => setCompleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleConfirmComplete}>
              Confirm &amp; Complete
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!completedPopup}
        onDismiss={() => {
          setCompletedPopup(null)
          if (pendingSetupPayload && pendingFinalEntry) onComplete?.(pendingSetupPayload, pendingFinalEntry)
        }}
        className="max-w-[430px]"
      >
        <div className="flex flex-col items-center px-8 pb-7 pt-8 text-center">
          <SuccessBadge />
          <h2 className="mt-4 text-[22px] font-extrabold leading-snug tracking-tight text-ink">
            Production completed successfully.
          </h2>
          {completedPopup && (
            <p className="mt-2 text-[14px] font-semibold tabular-nums text-ink-2">
              Total produced: {completedPopup.total.toLocaleString()} pcs
            </p>
          )}
          <Button
            variant="primary"
            onClick={() => {
              setCompletedPopup(null)
              if (pendingSetupPayload && pendingFinalEntry) onComplete?.(pendingSetupPayload, pendingFinalEntry)
            }}
            className="mt-6 w-full"
          >
            Done
          </Button>
        </div>
      </Modal>
    </TabletAppShell>
  )
}

function KpiChip({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode
  label: string
  value: string
  tone: 'accent' | 'ok' | 'amber' | 'neutral'
}) {
  const bg =
    tone === 'accent'
      ? 'border-accent/25 bg-accent-soft/50'
      : tone === 'ok'
        ? 'border-ok/25 bg-ok-soft/60'
        : tone === 'amber'
          ? 'border-amber/25 bg-amber-soft/60'
          : 'border-line bg-surface'
  return (
    <div className={`flex min-h-[86px] items-center gap-4 rounded-2xl border px-5 py-4 shadow-[0_1px_2px_rgba(22,22,22,0.03)] short:min-h-[64px] short:gap-3 short:px-3.5 short:py-2.5 ${bg}`}>
      <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface shadow-2xs short:size-9">{icon}</div>
      <div className="min-w-0 leading-tight">
        <div className="truncate text-[15.5px] font-extrabold text-ink short:text-[13px]">{label}</div>
        <div className="text-[26px] font-extrabold tabular-nums text-ink short:text-[20px]">{value}</div>
      </div>
    </div>
  )
}

function QtyStatTile({
  label,
  value,
  onChange,
  required,
  invalid,
  tone,
}: {
  label: string
  value: string
  onChange: (next: string) => void
  required?: boolean
  invalid?: boolean
  tone: 'neutral' | 'ok' | 'rej' | 'amber'
}) {
  const shell = invalid
    ? 'border-rej bg-rej-soft/40'
    : tone === 'ok'
      ? 'border-ok/35 bg-ok-soft/45'
      : tone === 'rej'
        ? 'border-rej/25 bg-rej-soft/45'
        : tone === 'amber'
          ? 'border-amber/25 bg-amber-soft/55'
          : 'border-line bg-surface-2/70'

  return (
    <label className={`flex flex-col justify-between rounded-xl border px-3 py-2 transition-colors focus-within:border-accent focus-within:bg-surface ${shell}`}>
      <span className="flex items-center gap-1 text-[15px] font-extrabold text-ink-2 short:text-[13.5px]">
        <span className="truncate">{label}</span>
        {required && <span className="text-accent">*</span>}
      </span>
      <div className="mt-1 flex items-baseline gap-1.5">
        <input
          aria-label={label}
          inputMode="numeric"
          placeholder="0"
          value={value}
          onChange={(e) => {
            if (/^\d*$/.test(e.target.value)) onChange(e.target.value)
          }}
          className="w-full min-w-0 bg-transparent text-[21px] font-extrabold tabular-nums text-ink outline-none placeholder:text-ink-3/50 short:text-[18px]"
        />
        <span className="shrink-0 text-[13px] font-bold text-ink-3">Nos</span>
      </div>
    </label>
  )
}

function HourStepper({
  label,
  value,
  onStep,
}: {
  label: string
  value: number
  onStep: (delta: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="truncate text-[14px] font-extrabold text-ink-2">{label}</span>
      <div className="flex h-9 w-[140px] shrink-0 items-center overflow-hidden rounded-lg border border-line-strong bg-surface">
        <button
          type="button"
          onClick={() => onStep(-0.25)}
          aria-label={`Decrease ${label}`}
          className="flex h-full w-9 items-center justify-center border-r border-line text-ink-2 transition-colors hover:bg-accent-soft/60 hover:text-accent active:scale-95"
        >
          <Minus className="size-4" />
        </button>
        <span className="flex-1 text-center text-[15px] font-extrabold tabular-nums text-ink">{value.toFixed(2)}</span>
        <button
          type="button"
          onClick={() => onStep(0.25)}
          aria-label={`Increase ${label}`}
          className="flex h-full w-9 items-center justify-center border-l border-line text-ink-2 transition-colors hover:bg-accent-soft/60 hover:text-accent active:scale-95"
        >
          <Plus className="size-4" />
        </button>
      </div>
    </div>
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
