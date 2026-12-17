import React, { useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'

import { Header } from '../shared/components/Header'
import type { NavId } from '../shared/components/HeaderNavigation'
import { TextInput } from '../shared/components/Field'
import { Inspection } from './Inspection'
import { InspectionSuccessModal } from '../shared/components/InspectionSuccessModal'
import { GlobalNumericKeypad } from '../shared/components/GlobalNumericKeypad'
import { GlobalVirtualKeyboard } from '../shared/components/GlobalVirtualKeyboard'
import { ToastViewport } from '../shared/components/Toast'
import { SEED_RECORDS, type Employee, type ModuleId, type ProductionRecord } from '../shared/data/mock'
import { motionTokens } from '../shared/lib/motion'
import { formatISODate } from '../shared/lib/time'
import '../production-launcher/opening.css'

type Props = Partial<typeof args> & {
  initialModule?: ModuleId
  records?: ProductionRecord[]
  employee?: Employee
  activeEntryNo?: string
  onClearInspection?: (entryNo: string) => void
  onViewInspection?: (entryNo: string) => void
  onCloseModal?: () => void
  onSaveInspection?: (items: ProductionRecord[],bulk:boolean) => void | Promise<void>
  onNavigate?: (id: NavId) => void
}

const QUALITY_MODULES: { id: ModuleId; label: string }[] = [
  { id: 'cnc', label: 'CNC Production' },
  { id: 'conventional', label: 'Conveyor Production' },
  { id: 'rod-cutting', label: 'Conventional Rod Cutting' },
]

const PAGE_SIZE = 20

export default function QualityInspectionList(props: Props) {
  const p = { ...args, ...props }
  const reduced = useReducedMotion()
  const [local,setLocal]=useState(SEED_RECORDS)
  const records = p.records ?? local

  const [module, setModule] = useState<ModuleId>(p.initialModule ?? 'cnc')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const [localActive, setLocalActive] = useState<string | undefined>(undefined)
  const leaveRef = useRef<((action: () => void) => void) | null>(null)
  const activeNo = p.activeEntryNo ?? localActive
  const active = records.find((r) => r.entryNo === activeNo)

  const pendingForModule = useMemo(
    () => records.filter((r) => r.module === module && r.status !== 'cleared'),
    [records, module],
  )

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return pendingForModule
    return pendingForModule.filter((r) =>
      `${r.shift} ${r.date} ${r.machine} ${r.componentNo} ${r.componentName} ${r.operation} ${r.employee.name} ${r.entryNo} ${r.details?.routeCard??''}`
        .toLowerCase()
        .includes(q),
    )
  }, [pendingForModule, query])

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const handleSelectRecord = (r: ProductionRecord) => {
    if (p.onClearInspection) p.onClearInspection(r.entryNo)
    else setLocalActive(r.entryNo)
  }

  if(active && (p.state==='inspection'||(!p.onClearInspection&&localActive)))return <div className="opening-screen industrial-background h-screen">
    <Header menu="" active="quality" employee={p.employee} onNavigate={p.onNavigate ? (id) => (leaveRef.current ? leaveRef.current(() => p.onNavigate?.(id)) : p.onNavigate?.(id)) : undefined}/>
    <Inspection initial={active} records={records} leaveRef={leaveRef} close={p.onCloseModal??(()=>setLocalActive(undefined))}
      save={p.onSaveInspection??(items=>setLocal(rs=>rs.map(r=>items.find(i=>i.entryNo===r.entryNo)??r)))}/>
    <GlobalNumericKeypad/><GlobalVirtualKeyboard/>
  </div>
  return (
    <div className="opening-screen industrial-background h-screen">
      <Header menu="" active="quality" employee={p.employee} onNavigate={p.onNavigate} />

      <main className="opening-content !w-[min(1180px,calc(100%-72px))] !pt-[clamp(14px,2.8vh,28px)] !pb-[clamp(14px,2.8vh,28px)]">
        <div className="opening-title !mb-[clamp(12px,2.4vh,22px)]">
          <h1>Quality Inspection</h1>
          <p>Select a production type and choose a production record to inspect.</p>
        </div>

        <div className="opening-types !mx-auto !w-[min(1020px,100%)]" aria-label="Production type">
          {QUALITY_MODULES.map((item) => {
            const activeType = item.id === module
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={activeType}
                onClick={() => {
                  if (!activeType) {
                    setModule(item.id)
                    setPage(1)
                  }
                }}
              >
                {item.label}
                <span aria-hidden="true">
                  <ArrowRight />
                </span>
              </button>
            )
          })}
        </div>

        <section
          aria-label="Production records for inspection"
          className="opening-machines !mt-[clamp(12px,2.2vh,20px)] !gap-2.5 !p-4 overflow-hidden"
        >
          {/* Search bar + pending record count */}
          <div className="flex shrink-0 items-center justify-between gap-3">
            <div className="relative w-full max-w-[360px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <TextInput
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
                placeholder="Search machine, part, process, user…"
                aria-label="Search pending records"
                className="h-10 pl-9 pr-9 text-[14.5px] short:h-9"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setPage(1)
                  }}
                  aria-label="Clear search"
                  className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            <span className="text-[13.5px] font-semibold text-ink-3 tabular-nums">
              {QUALITY_MODULES.find((m) => m.id === module)?.label} · {rows.length} pending record{rows.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-line bg-surface">
            <table className="flex max-h-full w-full flex-col text-left [--record-columns:74px_114px_116px_162px_minmax(0,1fr)_minmax(0,1fr)_144px] [&_tr]:grid [&_tr]:grid-cols-[var(--record-columns)] [&_tr]:items-center">
              <thead className="shrink-0 overflow-hidden border-b border-line bg-accent-soft [scrollbar-gutter:stable] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5">
                <tr className="h-10 text-[14px] font-extrabold text-ink-2 [&_th]:px-3 [&_th]:font-extrabold">
                  <th>Shift</th>
                  <th>Date</th>
                  <th>Machine No.</th>
                  <th>Part Number</th>
                  <th>Description</th>
                  <th>Process Name</th>
                  <th>User Name</th>
                </tr>
              </thead>
              <tbody className="min-h-0 overflow-y-auto [scrollbar-gutter:stable] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:my-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-line-strong hover:[&::-webkit-scrollbar-thumb]:bg-ink-3">
                {visible.map((r, index) => (
                  <motion.tr
                    key={r.entryNo}
                    tabIndex={0}
                    role="button"
                    aria-label={`Inspect ${r.machine} ${r.componentNo} ${r.componentName}`}
                    layout={reduced ? false : 'position'}
                    initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: reduced ? 0 : motionTokens.enter,
                      delay: reduced ? 0 : index * motionTokens.stagger,
                      ease: motionTokens.ease,
                    }}
                    onClick={() => handleSelectRecord(r)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleSelectRecord(r)
                      }
                    }}
                    className="cursor-pointer border-b border-line text-[14px] outline-none transition-colors duration-100 last:border-0 hover:bg-surface-2 focus-visible:bg-surface-2 active:bg-readonly"
                  >
                    <td className="whitespace-nowrap px-3 py-2 font-bold text-ink short:py-1.5">Shift {r.shift}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-medium tabular-nums text-ink-2 short:py-1.5">{formatISODate(r.date)}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-bold tabular-nums text-ink short:py-1.5">{r.machine}</td>
                    <td className="px-3 py-2 font-semibold tabular-nums text-accent-hover short:py-1.5" title={r.componentNo}>
                      <span className="line-clamp-2 break-words leading-snug">{r.componentNo}</span>
                    </td>
                    <td className="px-3 py-2 font-semibold text-ink short:py-1.5" title={r.componentName}>
                      <span className="line-clamp-2 break-words leading-snug">{r.componentName}</span>
                    </td>
                    <td className="px-3 py-2 font-medium text-ink-2 short:py-1.5" title={r.operation}>
                      <span className="line-clamp-2 break-words leading-snug">{r.operation}</span>
                    </td>
                    <td className="px-3 py-2 font-medium text-ink-2 short:py-1.5" title={r.employee.name}>
                      <span className="line-clamp-2 break-words leading-snug">{r.employee.name}</span>
                      {r.status==='partial' && <small className="block text-accent">Partially Inspected</small>}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>

            {visible.length === 0 && (
              <div className="state-enter flex h-40 flex-col items-center justify-center gap-1 text-center">
                <p className="text-[16px] font-bold">
                  {query.trim() ? 'No matching pending records' : 'No pending records for this production type'}
                </p>
                <p className="text-[14px] font-medium text-ink-3">
                  {query.trim() ? 'Clear the search filter to see all pending records.' : 'Select another production type to view pending records.'}
                </p>
              </div>
            )}
          </div>

          {/* Pagination */}
          <div className="flex h-11 shrink-0 items-center justify-between border-t border-line pt-2">
            <span className="text-[13px] font-semibold text-ink-3 tabular-nums">
              {rows.length
                ? `Showing ${(current - 1) * PAGE_SIZE + 1}–${Math.min(current * PAGE_SIZE, rows.length)} of ${rows.length}`
                : '0 entries'}
            </span>
            <div className="flex items-center gap-1.5">
              <PageBtn disabled={current <= 1} onClick={() => setPage(current - 1)} label="Previous page">
                <ChevronLeft className="size-5" />
              </PageBtn>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPage(n)}
                  className={`size-10 rounded-lg text-[14px] font-bold tabular-nums transition-colors duration-150 ${
                    n === current ? 'bg-chrome text-white' : 'text-ink-2 hover:bg-surface-2'
                  }`}
                >
                  {n}
                </button>
              ))}
              <PageBtn disabled={current >= pages} onClick={() => setPage(current + 1)} label="Next page">
                <ChevronRight className="size-5" />
              </PageBtn>
            </div>
          </div>
        </section>
      </main>

      <InspectionSuccessModal open={p.state === 'inspected'} record={active} onDone={p.onCloseModal} />
      <ToastViewport />
      <GlobalVirtualKeyboard />
      <GlobalNumericKeypad />
    </div>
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
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className="flex size-10 items-center justify-center rounded-lg border border-line text-ink-2 transition-colors duration-150 hover:bg-surface-2 disabled:opacity-40"
    >
      {children}
    </button>
  )
}
