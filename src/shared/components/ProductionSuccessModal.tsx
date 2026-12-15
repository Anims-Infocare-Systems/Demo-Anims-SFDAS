import React from 'react'

import { Modal, ModalFact } from './Modal'
import { SuccessBadge } from './SuccessBadge'
import { moduleById, type ProductionRecord } from '../data/mock'

export function ProductionSuccessModal({
  open,
  record,
  onLater,
  onClear,
}: {
  open: boolean
  record?: ProductionRecord
  onLater?: () => void
  onClear?: () => void
}) {
  return (
    <Modal open={open && !!record} className="max-w-[560px]">
      {record && (
        <>
          <div className="flex flex-col items-center px-7 pb-5 pt-7 text-center short:px-6 short:pb-4 short:pt-5">
            <SuccessBadge />
            <h2 className="mt-2 text-[22px] font-bold tracking-tight short:text-[20px]">Production Entry Saved Successfully</h2>
            <p className="mt-1 text-[15px] font-medium text-ink-2">Would you like to clear the intermediate inspection for this entry?</p>
          </div>

          <div className="mx-7 grid grid-cols-2 gap-x-5 gap-y-3 rounded-xl bg-surface-2 px-5 py-4 short:mx-6 short:py-3">
            <ModalFact label="Production Entry No." value={record.entryNo} />
            <ModalFact label="Production Type" value={moduleById(record.module).name} />
            <ModalFact label="Machine No." value={record.machine} />
            <ModalFact label="Production Qty" value={`${record.qty} nos`} />
          </div>

          <div className="grid grid-cols-2 gap-3 p-7 short:p-6 short:pt-4">
            <button
              onClick={onLater}
              className="flex h-[56px] items-center justify-center rounded-xl border border-line-strong bg-surface text-[16px] font-semibold text-ink transition-[background-color,transform] duration-150 hover:bg-surface-2 active:scale-[0.98] short:h-12"
            >
              No, Clear Later
            </button>
            <button
              onClick={onClear}
              className="flex h-[56px] items-center justify-center rounded-xl bg-accent text-[16px] font-bold text-white transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[0.98] short:h-12"
            >
              Yes, Clear Inspection
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
