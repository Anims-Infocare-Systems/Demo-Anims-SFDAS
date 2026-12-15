import { motion, useReducedMotion } from 'framer-motion'
import { motionTokens } from '../shared/lib/motion'
import React, { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'

import { TabletAppShell } from '../shared/components/TabletAppShell'
import type { NavId } from '../shared/components/HeaderNavigation'
import { DateInput, SelectInput, TextInput } from '../shared/components/Field'
import { IntermediateInspectionModal } from '../shared/components/IntermediateInspectionModal'
import { InspectionSuccessModal } from '../shared/components/InspectionSuccessModal'
import { MODULES, SEED_RECORDS, moduleById, type InspectionResult, type ModuleId, type ProductionRecord } from '../shared/data/mock'
import { formatISODate } from '../shared/lib/time'

type Props = Partial<typeof args> & {
  records?: ProductionRecord[]
  activeEntryNo?: string
  onClearInspection?: (entryNo: string) => void
  onViewInspection?: (entryNo: string) => void
  onCloseModal?: () => void
  onSaveInspection?: (r: InspectionResult) => void
  onNavigate?: (id: NavId) => void
}

const PAGE_SIZE = 6

export default function QualityInspectionList(props: Props) {
  const p = { ...args, ...props }
  const reduced = useReducedMotion()
  const indicator = React.useId()
  const records = p.records ?? SEED_RECORDS
  const [tab, setTab] = useState<'pending' | 'cleared'>(p.tab as 'pending' | 'cleared')
  const [date, setDate] = useState('')
  const [type, setType] = useState<'' | ModuleId>('')
  const [machine, setMachine] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  // Standalone (no prototype driving it): open the modal on the first matching row.
  const [localActive, setLocalActive] = useState<string | undefined>(undefined)
  const activeNo = p.activeEntryNo ?? localActive ?? records.find((r) => r.status === (p.state === 'view' || p.state === 'inspected' ? 'cleared' : 'pending'))?.entryNo
  const active = records.find((r) => r.entryNo === activeNo)

  const counts = { pending: records.filter((r) => r.status === 'pending').length, cleared: records.filter((r) => r.status === 'cleared').length }
  const machines = Array.from(new Set(records.map((r) => r.machine))).sort()

  const rows = useMemo(
    () =>
      records.filter(
        (r) =>
          r.status === tab &&
          (!date || r.date === date) &&
          (!type || r.module === type) &&
          (!machine || r.machine === machine) &&
          (!query || `${r.entryNo} ${r.componentNo} ${r.componentName} ${r.employee.name}`.toLowerCase().includes(query.toLowerCase())),
      ),
    [records, tab, date, type, machine, query],
  )
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const filtered = !!(date || type || machine || query)

  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v)
    setPage(1)
  }

  return (
    <TabletAppShell menu="Quality · Intermediate Inspection" active="quality" onNavigate={p.onNavigate}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 short:gap-2.5 short:p-3">
        {/* Tabs + filters */}
        <div className="flex flex-wrap items-center gap-3 short:gap-2">
          <div className="flex rounded-xl bg-surface p-1">
            {(['pending', 'cleared'] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t)
                  setPage(1)
                }}
                className={`relative isolate flex h-11 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-[15px] font-semibold transition-colors duration-150 short:h-10 ${
                  tab === t ? 'text-white' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {tab === t && <motion.span aria-hidden="true" layoutId={indicator} className="absolute inset-0 -z-10 rounded-lg bg-chrome" transition={reduced ? { duration: 0 } : motionTokens.spring} />}
                {t === 'pending' ? 'Pending Inspection' : 'Cleared Inspection'}
                <span
                  className={`min-w-6 rounded-full px-1.5 text-[12px] font-bold tabular-nums ${
                    tab === t ? (t === 'pending' ? 'bg-accent text-white' : 'bg-white/20 text-white') : 'bg-surface-2 text-ink-2'
                  }`}
                >
                  {counts[t]}
                </span>
              </button>
            ))}
          </div>

          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
            <DateInput
              value={date}
              onChange={resetPage(setDate)}
              placeholder="All dates"
              defaultMonth={records[0]?.date}
              clearable
              aria-label="Date"
              className="w-[172px] short:w-[158px]"
            />
            <SelectInput value={type} onChange={(e) => resetPage(setType)(e.target.value as '' | ModuleId)} aria-label="Production type" className="w-[150px] short:w-[136px]">
              <option value="">All types</option>
              {MODULES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.short}
                </option>
              ))}
            </SelectInput>
            <SelectInput value={machine} onChange={(e) => resetPage(setMachine)(e.target.value)} aria-label="Machine" className="w-[130px] short:w-[120px]">
              <option value="">All machines</option>
              {machines.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </SelectInput>
            <div className="relative min-w-[140px] max-w-[260px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <TextInput value={query} onChange={(e) => resetPage(setQuery)(e.target.value)} placeholder="Entry, component…" className="pl-9" aria-label="Search" />
            </div>
            {filtered && (
              <button
                onClick={() => {
                  setDate('')
                  setType('')
                  setMachine('')
                  setQuery('')
                  setPage(1)
                }}
                aria-label="Clear filters"
                className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-2 transition-colors duration-150 hover:bg-surface hover:text-ink"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-surface">
          <div className="min-h-0 flex-1 overflow-hidden">
            <table className="w-full table-fixed text-left">
              <thead>
                <tr className="h-11 border-b border-line bg-surface-2 text-[14.5px] font-extrabold text-ink short:h-10 [&_th]:font-extrabold">
                  <th className="w-[130px] px-4">Entry No.</th>
                  <th className="w-[110px] px-3">Date</th>
                  <th className="hidden w-[120px] px-3 xl:table-cell">Type</th>
                  <th className="w-[96px] px-3">Machine</th>
                  <th className="px-3">Component</th>
                  {tab === 'pending' ? (
                    <>
                      <th className="w-[104px] px-3 text-right">Prod. Qty</th>
                      <th className="hidden w-[110px] px-3 xl:table-cell">Status</th>
                    </>
                  ) : (
                    <>
                      <th className="w-[68px] px-2 text-right">OK</th>
                      <th className="w-[68px] px-2 text-right">MAT</th>
                      <th className="w-[68px] px-2 text-right">MAC</th>
                      <th className="w-[68px] px-2 text-right">RWK</th>
                    </>
                  )}
                  <th className="w-[178px] px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r, index) => (
                  <motion.tr layout={reduced ? false : "position"} initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : motionTokens.enter, delay: reduced ? 0 : index * motionTokens.stagger, ease: motionTokens.ease }} key={r.entryNo} className="h-[60px] border-b border-line text-[14.5px] last:border-0 short:h-[50px]">
                    <td className="truncate px-4 font-bold tabular-nums">{r.entryNo}</td>
                    <td className="truncate px-3 font-medium tabular-nums text-ink-2">{formatISODate(r.date)}</td>
                    <td className="hidden truncate px-3 font-medium text-ink-2 xl:table-cell">{moduleById(r.module).short}</td>
                    <td className="truncate px-3 font-semibold tabular-nums">{r.machine}</td>
                    <td className="px-3">
                      <div className="truncate font-semibold">{r.componentName}</div>
                      <div className="truncate text-[12px] font-medium text-ink-3">
                        {r.componentNo} · {r.operation}
                      </div>
                    </td>
                    {tab === 'pending' ? (
                      <>
                        <td className="px-3 text-right font-bold tabular-nums">{r.qty}</td>
                        <td className="hidden px-3 xl:table-cell">
                          <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[12px] font-bold text-amber">Pending</span>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-2 text-right font-bold tabular-nums text-ok">{r.inspection?.okQty}</td>
                        <td className={`px-2 text-right font-bold tabular-nums ${r.inspection?.matRejQty ? 'text-rej' : 'text-ink-3'}`}>{r.inspection?.matRejQty}</td>
                        <td className={`px-2 text-right font-bold tabular-nums ${r.inspection?.macRejQty ? 'text-amber' : 'text-ink-3'}`}>{r.inspection?.macRejQty}</td>
                        <td className={`px-2 text-right font-bold tabular-nums ${r.inspection?.reworkQty ? 'text-accent' : 'text-ink-3'}`}>{r.inspection?.reworkQty ?? 0}</td>
                      </>
                    )}
                    <td className="px-4 text-right">
                      {tab === 'pending' ? (
                        <button
                          onClick={() => (p.onClearInspection ? p.onClearInspection(r.entryNo) : setLocalActive(r.entryNo))}
                          className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-lg bg-accent px-3.5 text-[14px] font-bold text-white transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[0.97] short:h-10"
                        >
                          Clear Inspection
                        </button>
                      ) : (
                        <button
                          onClick={() => (p.onViewInspection ? p.onViewInspection(r.entryNo) : setLocalActive(r.entryNo))}
                          className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-lg border border-line-strong px-3.5 text-[14px] font-semibold text-ink transition-[background-color,transform] duration-150 hover:bg-surface-2 active:scale-[0.97] short:h-10"
                        >
                          View Inspection
                        </button>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 && (
              <div className="state-enter flex h-48 flex-col items-center justify-center gap-1 text-center">
                <p className="text-[16px] font-bold">{filtered ? 'No entries match these filters' : tab === 'pending' ? 'No inspections pending' : 'No cleared inspections yet'}</p>
                <p className="text-[14px] font-medium text-ink-3">
                  {filtered ? 'Clear the filters to see every entry.' : tab === 'pending' ? 'Every saved production entry has been inspected.' : 'Cleared entries appear here.'}
                </p>
              </div>
            )}
          </div>

          {/* Pagination */}
          <div className="flex h-14 shrink-0 items-center justify-between border-t border-line px-4 short:h-12">
            <span className="text-[13px] font-semibold text-ink-3 tabular-nums">
              {rows.length ? `Showing ${(current - 1) * PAGE_SIZE + 1}–${Math.min(current * PAGE_SIZE, rows.length)} of ${rows.length}` : '0 entries'}
            </span>
            <div className="flex items-center gap-1.5">
              <PageBtn disabled={current <= 1} onClick={() => setPage(current - 1)} label="Previous page">
                <ChevronLeft className="size-5" />
              </PageBtn>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  className={`size-11 rounded-lg text-[14px] font-bold tabular-nums transition-colors duration-150 short:size-10 ${n === current ? 'text-white' : 'text-ink-2 hover:bg-surface-2'}`}
                >
                  {n}
                </button>
              ))}
              <PageBtn disabled={current >= pages} onClick={() => setPage(current + 1)} label="Next page">
                <ChevronRight className="size-5" />
              </PageBtn>
            </div>
          </div>
        </div>
      </div>

      <IntermediateInspectionModal
        open={(p.state === 'inspection' || p.state === 'view' || (!p.onClearInspection && !!localActive)) && !!active && p.state !== 'inspected'}
        record={active}
        mode={p.state === 'view' || active?.status === 'cleared' ? 'view' : 'edit'}
        onCancel={() => (p.onCloseModal ? p.onCloseModal() : setLocalActive(undefined))}
        onSave={p.onSaveInspection ?? (() => setLocalActive(undefined))}
      />
      <InspectionSuccessModal open={p.state === 'inspected'} record={active} onDone={p.onCloseModal} />
    </TabletAppShell>
  )
}

export const args = {
  state: 'default',
  tab: 'pending',
}

export const argTypes = {
  state: { control: 'select', options: ['default', 'inspection', 'view', 'inspected'] },
  tab: { control: 'radio', options: ['pending', 'cleared'] },
}

function PageBtn({ disabled, onClick, label, children }: { disabled: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className="flex size-11 items-center justify-center rounded-lg border border-line text-ink-2 transition-colors duration-150 hover:bg-surface-2 disabled:opacity-40 short:size-10"
    >
      {children}
    </button>
  )
}
