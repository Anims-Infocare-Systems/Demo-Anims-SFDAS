import { useSubmission } from '../lib/useSubmission'
import React, { useEffect, useState } from 'react'
import { AlertTriangle, Minus, Plus, ShieldCheck, X } from 'lucide-react'

import { Modal } from './Modal'
import { Button } from './Button'
import { EMPLOYEE, moduleById, type InspectionResult, type ProductionRecord } from '../data/mock'
import { formatISODate } from '../lib/time'

type Qtys = { ok: string; mat: string; mac: string; rework: string }

/**
 * The one intermediate-inspection form. Opened after saving production, and from the
 * Quality workspace — both write the same record. `mode="view"` shows a cleared one read-only.
 */
export function IntermediateInspectionModal({
  open,
  record,
  mode = 'edit',
  onCancel,
  onSave,
}: {
  open: boolean
  record?: ProductionRecord
  mode?: 'edit' | 'view'
  onCancel?: () => void
  onSave?: (result: InspectionResult) => void | Promise<void>
}) {
  const view = mode === 'view'
  const [q, setQ] = useState<Qtys>({ ok: '', mat: '', mac: '', rework: '' })
  const [reworkDescription, setReworkDescription] = useState('')
  const [remarks, setRemarks] = useState('')
  const { pending: saving, failure, run } = useSubmission()

  useEffect(() => {
    if (!open || !record) return
    const r = record.inspection
    setQ(
      r
        ? {
            ok: String(r.okQty),
            mat: String(r.matRejQty),
            mac: String(r.macRejQty),
            rework: String(r.reworkQty ?? 0),
          }
        : { ok: '', mat: '', mac: '', rework: '' },
    )
    setReworkDescription(r?.reworkDescription ?? '')
    setRemarks(r?.remarks ?? '')
  }, [open, record?.entryNo])

  if (!record) return <Modal open={false}>{null}</Modal>

  const total = record.qty
  const n = (s: string) => (s === '' ? 0 : Number(s))
  const inspected = n(q.ok) + n(q.mat) + n(q.mac) + n(q.rework)
  const remaining = total - inspected
  const matched = remaining === 0
  const over = remaining < 0
  const canSave = inspected > 0 && !over
  const alreadyCleared = record.status === 'cleared' && !view
  const reworkQty = n(q.rework)
  const reworkDisabled = view || reworkQty <= 0

  const set = (k: keyof Qtys, v: string) => {
    const clean = v.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    if (clean !== '' && Number(clean) > total) return
    setQ((p) => ({ ...p, [k]: clean }))
  }
  const step = (k: keyof Qtys, d: number) => set(k, String(Math.max(0, n(q[k]) + d)))

  const save = () => {
    if (!canSave || saving || alreadyCleared) return
    void run(() =>
      onSave?.({
        okQty: n(q.ok),
        matRejQty: n(q.mat),
        macRejQty: n(q.mac),
        reworkQty,
        reworkDescription: reworkQty > 0 ? reworkDescription.trim() : '',
        remarks: remarks.trim(),
        inspectedBy: `${EMPLOYEE.name} · ${EMPLOYEE.designation}`,
        inspectedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      }),
    )
  }

  return (
    <Modal open={open} onDismiss={view ? onCancel : undefined} className="max-w-[980px]">
      {failure && (
        <p role="alert" className="px-6 pt-3 text-[13px] font-semibold text-rej">
          {failure}
        </p>
      )}

      {/* Header */}
      <div className="flex shrink-0 items-center gap-3 px-6 pb-3 pt-5 short:px-5 short:pb-2.5 short:pt-4">
        <h2 className="text-[27px] font-extrabold leading-tight tracking-tight text-accent-hover">Intermediate Inspection</h2>
        {view && (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12.5px] font-bold ${
              matched ? 'bg-ok-soft text-ok' : 'bg-amber-soft text-amber'
            }`}
          >
            {matched ? 'Inspection Cleared' : 'Partially Cleared'}
          </span>
        )}
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close"
          className="ml-auto flex size-10 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-surface-2 hover:text-ink"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pb-6 pt-1 short:gap-3 short:px-5 short:pb-4">
        {/* Retrieved production info */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl bg-readonly px-5 py-4 sm:grid-cols-4 short:py-3">
          <Info label="Entry No." value={record.entryNo} />
          <Info label="Production Type" value={moduleById(record.module).short} />
          <Info label="Date" value={formatISODate(record.date)} />
          <Info label="Machine No." value={record.machine} />
          <Info label="Operator" value={record.employee.name} />
          <Info label="Component" value={`${record.componentNo} · ${record.componentName}`} className="sm:col-span-2" />
          <Info label="Total Production" value={`${total} nos`} strong />
        </div>

        {/* Quantities */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 short:gap-2.5">
          <QtyInput
            label="OK Qty"
            tone="ok"
            value={q.ok}
            readOnly={view}
            onChange={(v) => set('ok', v)}
            onStep={(d) => step('ok', d)}
            action={
              !view && remaining > 0 ? (
                <button
                  type="button"
                  onClick={() => set('ok', String(n(q.ok) + remaining))}
                  className="h-7 rounded-md px-1.5 text-[12.5px] font-bold text-ok underline-offset-2 hover:underline"
                >
                  Rest as OK
                </button>
              ) : null
            }
          />
          <QtyInput label="MAT REJ Qty" tone="rej" value={q.mat} readOnly={view} onChange={(v) => set('mat', v)} onStep={(d) => step('mat', d)} />
          <QtyInput label="MAC REJ Qty" tone="amber" value={q.mac} readOnly={view} onChange={(v) => set('mac', v)} onStep={(d) => step('mac', d)} />
          <QtyInput label="Rework Qty" tone="accent" value={q.rework} readOnly={view} onChange={(v) => set('rework', v)} onStep={(d) => step('rework', d)} />
        </div>

        {/* Inspected / remaining */}
        <div
          className={`flex min-h-12 shrink-0 flex-wrap items-center gap-x-6 gap-y-1 rounded-xl px-4 py-2.5 text-[14px] font-semibold ${
            matched ? 'bg-ok-soft text-ok' : over ? 'bg-rej-soft text-rej' : 'bg-surface-2 text-ink-2'
          }`}
        >
          <span>
            Total Inspected <b className="ml-1 tabular-nums text-ink">{inspected}</b> / {total}
          </span>
          <span>
            Remaining <b className={`ml-1 tabular-nums ${remaining === 0 ? 'text-ok' : 'text-ink'}`}>{remaining}</b>
          </span>
          <span className="ml-auto flex items-center gap-1.5 truncate text-[13.5px]">
            {matched ? (
              <>
                <ShieldCheck className="size-4 shrink-0" /> Quantities match total production
              </>
            ) : over ? (
              <>
                <AlertTriangle className="size-4 shrink-0" /> Inspected exceeds production by {-remaining}
              </>
            ) : inspected > 0 ? (
              'Ready to save · enter remaining qty if needed'
            ) : (
              'Enter a quantity in any category to save'
            )}
          </span>
        </div>

        {/* Rework Description & Remarks */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 short:gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-ink-2">Rejection/Rework Description</span>
            <textarea
              value={reworkDescription}
              onChange={(e) => setReworkDescription(e.target.value)}
              disabled={!view && reworkQty <= 0}
              readOnly={view}
              rows={2}
              placeholder={view ? 'No rejection/rework description' : reworkQty <= 0 ? 'Enter a rework qty first' : 'Describe rework required'}
              className={`h-[84px] w-full resize-none rounded-lg border px-3.5 py-2.5 text-[15px] font-medium outline-none transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-ink-3 short:h-[68px] ${
                reworkDisabled
                  ? 'cursor-not-allowed border-transparent bg-readonly text-ink-3'
                  : 'border-line-strong bg-surface text-ink focus:border-accent focus:ring-3 focus:ring-accent/15'
              }`}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink-2">Remarks</span>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              readOnly={view}
              rows={2}
              placeholder={view ? 'No remarks' : 'Inspection observations or rejection reasons'}
              className={`h-[84px] w-full resize-none rounded-lg border px-3.5 py-2.5 text-[15px] font-medium outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-ink-3 short:h-[68px] ${
                view ? 'border-transparent bg-readonly text-ink-2' : 'border-line-strong bg-surface text-ink focus:border-accent focus:ring-3 focus:ring-accent/15'
              }`}
            />
          </label>
        </div>

        {view && record.inspection && (
          <p className="-mt-1 text-[12.5px] font-medium text-ink-3">
            Inspected by {record.inspection.inspectedBy} · {record.inspection.inspectedAt}
          </p>
        )}

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-3 pt-1">
          {alreadyCleared && <span className="mr-auto text-[13px] font-semibold text-rej">This entry is already cleared.</span>}
          {view ? (
            <Button variant="dark" onClick={onCancel} className="px-8">
              Close
            </Button>
          ) : (
            <>
              <Button onClick={onCancel} disabled={saving} className="px-6">
                Cancel
              </Button>
              <Button variant="primary" onClick={save} disabled={!canSave || alreadyCleared} loading={saving} className="px-6">
                {saving ? 'Saving…' : 'Save Inspection'}
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}

function Info({ label, value, strong, className }: { label: string; value: string; strong?: boolean; className?: string }) {
  if (strong) {
    return (
      <div
        className={`flex min-w-0 flex-col justify-center self-center rounded-lg bg-surface px-3.5 py-2 shadow-[0_1px_2px_rgba(22,22,22,0.05)] ${className ?? ''}`}
      >
        <span className="truncate text-[11.5px] font-bold text-ink-2">{label}</span>
        <span className="truncate text-[19px] font-extrabold tabular-nums leading-tight text-accent-hover" title={value}>
          {value}
        </span>
      </div>
    )
  }

  return (
    <div className={`flex min-w-0 flex-col leading-snug ${className ?? ''}`}>
      <span className="truncate text-[14px] font-bold text-ink-3">{label}</span>
      <span className="truncate text-[16.5px] font-extrabold tabular-nums text-ink" title={value}>
        {value}
      </span>
    </div>
  )
}

const TONES = {
  ok: { box: 'bg-ok-soft', text: 'text-ok', ring: 'focus-within:ring-ok/25' },
  rej: { box: 'bg-rej-soft', text: 'text-rej', ring: 'focus-within:ring-rej/25' },
  amber: { box: 'bg-amber-soft', text: 'text-amber', ring: 'focus-within:ring-amber/25' },
  accent: { box: 'bg-accent-soft', text: 'text-accent', ring: 'focus-within:ring-accent/25' },
}

function QtyInput({
  label,
  tone,
  value,
  readOnly,
  onChange,
  onStep,
  action,
}: {
  label: string
  tone: keyof typeof TONES
  value: string
  readOnly?: boolean
  onChange: (v: string) => void
  onStep: (d: number) => void
  action?: React.ReactNode
}) {
  const t = TONES[tone]
  return (
    <div className={`flex min-w-0 flex-col gap-2.5 rounded-xl px-4 pb-4 pt-3 ring-3 ring-transparent transition-shadow duration-150 ${t.box} ${t.ring} short:gap-2 short:pb-3`}>
      <div className="flex h-7 items-center gap-2">
        <span className={`text-[14px] font-extrabold ${t.text}`}>{label}</span>
        <span className="ml-auto shrink-0">{action}</span>
      </div>
      <div className="flex items-center gap-2">
        {!readOnly && (
          <StepBtn onClick={() => onStep(-1)} label={`Decrease ${label}`}>
            <Minus className="size-5" />
          </StepBtn>
        )}
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          readOnly={readOnly}
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder="0"
          aria-label={label}
          className={`h-13 w-full min-w-0 rounded-lg bg-surface text-center text-[26px] font-extrabold tabular-nums text-ink outline-none placeholder:text-ink-3/50 short:h-11 short:text-[22px] ${readOnly ? 'bg-surface/70' : ''}`}
        />
        {!readOnly && (
          <StepBtn onClick={() => onStep(1)} label={`Increase ${label}`}>
            <Plus className="size-5" />
          </StepBtn>
        )}
      </div>
    </div>
  )
}

function StepBtn({ onClick, label, children }: { onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-surface text-ink-2 transition-[background-color,transform] duration-100 hover:text-ink active:scale-[0.94] short:size-10"
    >
      {children}
    </button>
  )
}
