import React from 'react'

import { Modal } from './Modal'
import { SuccessBadge } from './SuccessBadge'
import type { ProductionRecord } from '../data/mock'

export function InspectionSuccessModal({ open, record, onDone }: { open: boolean; record?: ProductionRecord; onDone?: () => void }) {
  const r = record?.inspection
  const inspected = r ? r.okQty + r.matRejQty + r.macRejQty + (r.reworkQty ?? 0) : 0
  const fullyCleared = !!record && inspected >= record.qty
  return (
    <Modal open={open && !!record && !!r} className="max-w-[540px]">
      {record && r && (
        <>
          <div className="flex flex-col items-center px-7 pb-5 pt-7 text-center short:px-6 short:pb-4 short:pt-5">
            <SuccessBadge />
            <h2 className="mt-2 text-[22px] font-bold tracking-tight short:text-[20px]">Intermediate Inspection Saved Successfully</h2>
            <p className="mt-1 text-[15px] font-semibold tabular-nums text-ink-2">{record.entryNo}</p>
          </div>

          <div className="mx-7 grid grid-cols-4 overflow-hidden rounded-xl short:mx-6">
            <Qty label="OK Qty" value={r.okQty} tone="bg-ok-soft text-ok" />
            <Qty label="MAT REJ Qty" value={r.matRejQty} tone="bg-rej-soft text-rej" />
            <Qty label="MAC REJ Qty" value={r.macRejQty} tone="bg-amber-soft text-amber" />
            <Qty label="Rework Qty" value={r.reworkQty ?? 0} tone="bg-accent-soft text-accent" />
          </div>

          <div className="mx-7 mt-3 flex items-center justify-between rounded-xl bg-surface-2 px-4 py-3 short:mx-6">
            <span className="text-[14px] font-semibold text-ink-2">Status</span>
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-[13.5px] font-bold ${
                fullyCleared ? 'bg-ok-soft text-ok' : 'bg-amber-soft text-amber'
              }`}
            >
              {fullyCleared ? 'Inspection Cleared' : 'Partially Cleared'}
            </span>
          </div>

          <div className="p-7 short:p-6 short:pt-4">
            <button
              onClick={onDone}
              className="flex h-[52px] w-full items-center justify-center rounded-xl bg-chrome text-[16px] font-bold text-white transition-[background-color,transform] duration-150 hover:bg-rail-hover active:scale-[0.98] short:h-12"
            >
              Done
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}

function Qty({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`flex flex-col items-center gap-0.5 py-3.5 ${tone}`}>
      <span className="text-[12px] font-bold">{label}</span>
      <span className="text-[26px] font-extrabold tabular-nums leading-tight">{value}</span>
    </div>
  )
}
