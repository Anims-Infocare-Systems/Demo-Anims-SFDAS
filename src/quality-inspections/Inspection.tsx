import { useNativeViewportShift, useOverlayShift } from '../shared/lib/inputOverlay'
import { Field, SelectInput } from '../shared/components/Field'
import { SEED_RECORDS, moduleById } from '../shared/data/mock'
import React, { useState } from 'react'
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize,
  X,
  Pencil,
} from 'lucide-react'
import { Button } from '../shared/components/Button'
import { SuccessBadge } from '../shared/components/SuccessBadge'
import { Modal } from '../shared/components/Modal'
import type { ProductionRecord as Card, Reading } from '../shared/data/mock'
import { plan, methods, validReading, summary, inspectionIssue } from './checks.mjs'
import './inspection.css'

function PopupHeader({
  title,
  close,
  emphasized = false,
  children,
}: {
  title: string
  close: () => void
  emphasized?: boolean
  children?: React.ReactNode
}) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-line bg-surface-2 px-6 py-4">
      <h2 className={`text-[18px] font-extrabold tracking-tight ${emphasized ? 'text-accent-hover' : 'text-ink'}`}>{title}</h2>
      {children}
      <button
        type="button"
        title="Close"
        aria-label="Close"
        onClick={close}
        className="ml-auto flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-surface hover:text-ink"
      >
        <X className={emphasized ? 'size-5 text-black' : 'size-5'} strokeWidth={emphasized ? 3 : 2} />
      </button>
    </div>
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="qc-heading inline-flex items-center rounded-[8px] bg-accent px-3.5 py-1 text-[15px] font-extrabold leading-tight tracking-tight text-white shadow-xs short:px-3 short:py-0.5 short:text-[13.5px]">
      {children}
    </h2>
  )
}

type Pieces = Record<string, Reading[]>

// Older stored demo entries predate the Routecard fields.
const sampleRoutes = new Map(SEED_RECORDS.map((r) => [r.entryNo, r.sampleRoute]))
function route(r: Card, includeQuantity = true) {
  const sample = r.sampleRoute ?? sampleRoutes.get(r.entryNo)
  const number = r.details?.routeCard || sample?.id
  const quantity = r.details?.routeCard ? r.details.routeQty : sample?.qty
  if (!number) return 'Routecard unavailable'
  const value = Number(String(quantity ?? '').replaceAll(',', ''))
  return includeQuantity && value > 0 ? number + ' - ' + value.toLocaleString('en-US') : number
}
// Use Production Entry's display hours for the recorded shift, independent of the current time.
function inspectionShift(shift: string) {
  switch (shift) {
    case 'A':
      return 'Shift A - 8:00 AM to 8:00 PM'
    case 'B':
      return 'Shift B - 8:00 PM to 8:00 AM'
    case 'C':
      return 'Shift C - 10:00 PM to 6:00 AM'
    default:
      return shift
  }
}

function RouteLabel({ record }: { record: Card }) {
  const [number, quantity] = route(record).split(' - ')
  return (
    <span>
      {number}
      {quantity && (
        <>
          {' '}
          - <span className="font-bold text-accent-hover">{quantity}</span>
        </>
      )}
    </span>
  )
}

const emptyDefect = { type: '', qty: 1, cause: '', remarks: '' }
type SaveIssue = {
  routecard: string
  message: string
  piece: number | null
  problems: { index: number; names: string[]; reason: string }[]
}

export function Inspection({
  initial,
  records,
  save,
  close,
  leaveRef,
}: {
  initial: Card
  records: Card[]
  save: (items: Card[], bulk: boolean) => void | Promise<void>
  close: () => void
  leaveRef?: React.MutableRefObject<((action: () => void) => void) | null>
}) {
  const eligible = records.filter((r) => r.status !== 'cleared' && r.componentNo === initial.componentNo)
  const [ids, select] = useState([initial.entryNo])
  const [id, activate] = useState(initial.entryNo)
  const [drafts, setDrafts] = useState<Record<string, Pieces>>({})
  const [positions, move] = useState<Record<string, number>>({})
  const [batchFrom, setBatchFrom] = useState<Record<string, number>>({})
  const [menu, toggle] = useState(false),
    [query, search] = useState('')
  const [drawing, preview] = useState(false)
  const [defect, edit] = useState<
    typeof emptyDefect & { result: 'Rework' | 'Rejection'; index: number; entryNo: string }
  >()
  const checks = React.useRef<HTMLTableSectionElement>(null)
  const [message, notify] = useState<string | string[] | SaveIssue>(''),
    [busy, lock] = useState(false)
  const [done, confirm] = useState(false)
  const [leaveAction, setLeaveAction] = useState<(() => void) | null>(null)
  const dirty = Object.keys(drafts).length > 0
  const requestLeave = (action: () => void) => {
    if (dirty && !done) {
      setLeaveAction(() => action)
    } else {
      action()
    }
  }
  if (leaveRef) leaveRef.current = requestLeave
  const selected = ids.map((key) => records.find((r) => r.entryNo === key)!).filter(Boolean)
  const card = selected.find((r) => r.entryNo === id) ?? selected[0] ?? initial
  const get = (r: Card): Pieces => drafts[r.entryNo] ?? r.inspection?.pieces ?? {}
  const pieces = get(card)
  const params = plan(card)
  const piece =
    positions[id] ??
    Math.min(
      card.qty,
      Object.keys(card.inspection?.pieces ?? {})
        .map(Number)
        .sort((a, b) => a - b)
        .reduce((next, n) => (n === next ? next + 1 : next), 1),
    )
  const rows: Reading[] = pieces[piece] ?? params.map((p) => ({ value: '', method: p.method, result: '' }))
  function change(index: number, patch: Partial<Reading>, target: Card = card) {
    const targetPieces = get(target)
    const savedPieces = target.inspection?.pieces ?? {}
    const from = target.entryNo === id ? (batchFrom[id] ?? piece) : piece
    const lo = Math.min(from, piece)
    const hi = Math.max(from, piece)
    const nextPieces: Pieces = { ...targetPieces }
    const defaultPlan = plan(target)
    for (let pNum = lo; pNum <= hi; pNum++) {
      if (savedPieces[pNum]) continue
      const pRows: Reading[] =
        nextPieces[pNum] ?? defaultPlan.map((p) => ({ value: '', method: p.method, result: '' }))
      nextPieces[pNum] = pRows.map((row, i) => (i === index ? { ...row, ...patch } : row))
    }
    setDrafts({
      ...drafts,
      [target.entryNo]: nextPieces,
    })
  }
  const defectTarget = selected.find((r) => r.entryNo === defect?.entryNo)
  function unavailableForDefect(r: Card, index: number) {
    if (piece > r.qty) return true
    // Never replace another Routecard's recorded decision from this popup.
    return r.entryNo !== id && Boolean(get(r)[piece]?.[index]?.result)
  }
  const counts = summary(card, pieces)
  const totals = params.map((_, i) =>
    Object.values(pieces).reduce<Record<string, number>>((acc, rows) => {
      const result = rows[i]?.result
      if (result) acc[result] = (acc[result] ?? 0) + 1
      return acc
    }, {}),
  )
  const rejected = counts.matRejQty + counts.macRejQty
  const rate = (n: number) => (counts.total ? (100 * n) / counts.total : 0).toFixed(1) + '%'
  const matches = eligible.filter((r) =>
    [route(r), r.entryNo, r.componentNo, r.componentName]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const all = matches.length > 0 && matches.every((r) => ids.includes(r.entryNo))
  function choose(keys: string[]) {
    select(keys)
    if (!keys.includes(id)) activate(keys[0] ?? '')
  }
  function toggleRoute(entryNo: string) {
    choose(ids.includes(entryNo) ? ids.filter((key) => key !== entryNo) : [...ids, entryNo])
  }
  async function submit(bulk: boolean) {
    if (busy) return
    const items = bulk ? selected : [card]
    for (const r of items) {
      const error = inspectionIssue(r, get(r), bulk)
      if (error) {
        activate(r.entryNo)
        notify({ ...error, routecard: route(r, false) })
        return
      }
    }
    lock(true)
    try {
      const updates = items.map((r): Card => {
        const pieces = get(r),
          totals = summary(r, pieces)
        return {
          ...r,
          status: totals.total === r.qty ? 'cleared' : 'partial',
          inspection: {
            ...totals,
            pieces,
            version: r.inspection?.version ?? 0,
            remarks: '',
            inspectedBy: 'Quality',
            inspectedAt: new Date().toISOString(),
          },
        }
      })
      await save(updates, bulk)
      setDrafts((prev) => {
        const next = { ...prev }
        for (const u of updates) delete next[u.entryNo]
        return next
      })
      const rest = ids.filter((key) => !updates.some((r) => r.entryNo === key))
      if (rest.length) choose(rest)
      else confirm(true)
      notify(
        updates.map((r) => {
          const insp = r.inspection!
          const balance = Math.max(0, r.qty - insp.total)
          const prefix = updates.length > 1 ? `${route(r)} · ` : ''
          return `${prefix}${insp.total.toLocaleString()} pcs inspected · Cleared: ${insp.total.toLocaleString()} · Balance: ${balance.toLocaleString()} Nos`
        }),
      )
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Save failed. Try again.')
    } finally {
      lock(false)
    }
  }
  const dismiss = () => {
    notify('')
    if (done) close()
  }
  function review(issue: SaveIssue) {
    const next = issue.piece
    if (next && next !== piece) {
      move(prev => ({ ...prev, [id]: next }))
      // A correction on another piece must not overwrite the original batch.
      setBatchFrom(prev => {
        const copy = { ...prev }
        delete copy[id]
        return copy
      })
    }
    dismiss()
    requestAnimationFrame(() => {
      checks.current?.rows[issue.problems[0]?.index ?? 0]?.scrollIntoView({ block: 'center' })
    })
  }
  function closeMenu() {
    toggle(false)
    search('')
  }
  const details = [
    ['Part Number', card.componentNo],
    ['Part Description', card.componentName],
    ['Operation', card.operation],
    ['Operator Name', card.employee.name],
    ['Batch / Lot Number', card.details?.batch],
    ['Shift Details', inspectionShift(card.shift)],
    ['Date', card.date],
  ] as const
  useNativeViewportShift()
  const { target, shiftY } = useOverlayShift()
  const metrics = [
    ['Total Production', card.qty, 'border-line bg-surface-2/70'],
    ['Total Inspected', counts.total, 'border-ok/35 bg-ok-soft/45'],
    ['Rejected', rejected, 'border-rej/25 bg-rej-soft/45'],
    ['Rework', counts.reworkQty, 'border-amber/25 bg-amber-soft/55'],
    ['Accepted', counts.okQty, 'border-ok/35 bg-ok-soft/45 text-ok'],
    ['Remaining', card.qty - counts.total, 'border-line bg-surface-2/70'],
  ] as const
  return (
    <main className="qc-page opening-content" style={target === 'main' && shiftY ? { position: 'relative', top: shiftY } : undefined}>
      <fieldset disabled={busy} className="contents">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => requestLeave(close)}
            aria-label="Back"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-95"
          >
            <ArrowLeft className="size-4.5" />
          </button>
          <h1 className="text-[22px] font-extrabold tracking-tight mr-auto">IN-PROCESS INSPECTION ENTRY</h1>
          <Button disabled={!selected.length} className="rounded-[10px]" onClick={() => preview(true)}>
            View Drawing
          </Button>
        </div>
        <section className="qc-info mt-[10px]">
          <div className="qc-line">
            <Heading>Routecard &amp; Component Details</Heading>
            {selected.length > 0 && (
              <>
                <span className="flex font-extrabold tracking-tight">
                  <span className="rounded-l-lg border border-chrome bg-chrome px-3 py-1 text-white">
                    {moduleById(card.module).name}
                  </span>
                  <span className="rounded-r-lg border border-l-0 border-accent/25 bg-accent-soft px-3 py-1 text-accent-hover">
                    Machine : {card.machine}
                  </span>
                </span>
                <div className="flex items-center justify-end gap-2">
                  <span>
                    Production Qty <b>{card.qty.toLocaleString('en-US')} Nos</b>
                  </span>
                </div>
              </>
            )}
          </div>
          <div className="qc-details">
            <div className="qc-field flex flex-col relative">
              <span className="text-[14px] font-semibold text-ink-2">Routecard Number</span>
              <button
                type="button"
                className="qc-route-switch"
                aria-label="Routecard Number"
                aria-expanded={menu}
                onClick={() => toggle(true)}
              >
                {selected.length > 1 ? (
                  <span>{selected.length} Routecards selected</span>
                ) : selected.length === 1 ? (
                  <RouteLabel record={card} />
                ) : (
                  'Select Routecards'
                )}
                <ChevronDown className="size-4 shrink-0" />
              </button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-20" />
                  <section className="absolute left-0 top-full z-30 w-80 mt-1 shadow-xl flex flex-col max-h-[min(55dvh,400px)]">
                    <input
                      placeholder="Search Routecards"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                    <label className="flex">
                      <input
                        className="shrink-0"
                        type="checkbox"
                        checked={all}
                        disabled={!matches.length}
                        onChange={() => {
                          const keys = matches.map((r) => r.entryNo)
                          choose(all ? ids.filter((k) => !keys.includes(k)) : [...new Set([...ids, ...keys])])
                        }}
                      />
                      Select All
                    </label>
                    <div className="overflow-x-hidden overflow-y-auto">
                      {matches.map((r) => (
                        <div
                          className="flex items-center gap-2 px-1 rounded-lg hover:bg-accent-soft/60 aria-current:bg-cream"
                          key={r.entryNo}
                          aria-current={id === r.entryNo}
                        >
                          <input
                            className="shrink-0"
                            type="checkbox"
                            aria-label={route(r)}
                            checked={ids.includes(r.entryNo)}
                            onChange={() => toggleRoute(r.entryNo)}
                          />
                          <button
                            type="button"
                            className="flex-1 text-left h-10 whitespace-nowrap font-medium"
                            aria-pressed={ids.includes(r.entryNo)}
                            onClick={() => {
                              toggleRoute(r.entryNo)
                              if (!ids.includes(r.entryNo)) activate(r.entryNo)
                            }}
                          >
                            <RouteLabel record={r} />
                          </button>
                          {selected.length > 1 && id !== r.entryNo && ids.includes(r.entryNo) && (
                            <button
                              type="button"
                              className="flex h-10 w-8 shrink-0 items-center justify-center text-accent"
                              aria-label={`Switch to ${route(r)}`}
                              onClick={() => activate(r.entryNo)}
                            >
                              <ChevronRight size={18} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <Button variant="primary" onClick={closeMenu}>
                      Done
                    </Button>
                  </section>
                </>
              )}
            </div>
            {selected.length > 0 &&
              details.map(([key, value]) => (
                <Field key={key} label={key} className="qc-field">
                  <span className={key === 'Shift Details' ? 'qc-value !font-bold' : 'qc-value'}>
                    {value || '\u2014'}
                  </span>
                </Field>
              ))}
          </div>
        </section>
        {selected.length > 0 && (
          <>
            <section className="qc-checks flex flex-col min-h-0 overflow-hidden">
              <div className="qc-line">
                <Heading>Characteristic / Parameter Check</Heading>
                <span className="mr-auto text-ink-3">Sample specifications</span>
                {pieces[piece] && !card.inspection?.pieces?.[piece] && (
                  <button
                    className="font-semibold text-accent"
                    onClick={() => {
                      const copy = { ...pieces }
                      const savedPieces = card.inspection?.pieces ?? {}
                      const from = batchFrom[id] ?? piece
                      const lo = Math.min(from, piece)
                      const hi = Math.max(from, piece)
                      for (let pNum = lo; pNum <= hi; pNum++) {
                        if (!savedPieces[pNum]) delete copy[pNum]
                      }
                      setDrafts({ ...drafts, [id]: copy })
                    }}
                  >
                    Reset piece
                  </button>
                )}{' '}
                Piece{' '}
                <button
                  className="p-1"
                  aria-label="Previous piece"
                  disabled={piece <= 1}
                  onClick={() => {
                    setBatchFrom((prev) => {
                      const next = { ...prev }
                      delete next[id]
                      return next
                    })
                    move({ ...positions, [id]: piece - 1 })
                  }}
                >
                  <ChevronLeft />
                </button>
                <input
                  aria-label="Piece number"
                  className="w-20 text-center"
                  type="number"
                  min={1}
                  max={card.qty}
                  key={id + '-' + piece}
                  defaultValue={piece}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                  onBlur={(e) => {
                    const n = +e.target.value
                    if (Number.isInteger(n) && n >= 1 && n <= card.qty) {
                      const savedPieces = card.inspection?.pieces ?? {}
                      let from = 1
                      while (from < n && savedPieces[from]) from++
                      setBatchFrom((prev) => ({ ...prev, [id]: from }))
                      move({ ...positions, [id]: n })
                    } else {
                      e.target.value = String(piece)
                    }
                  }}
                />{' '}
                <span className="whitespace-nowrap text-[16px]">
                  of <strong className="text-[18px] font-extrabold text-accent-hover">{card.qty}</strong>
                </span>
                <button
                  className="p-1"
                  aria-label="Next piece"
                  disabled={piece >= card.qty}
                  onClick={() => {
                    setBatchFrom((prev) => {
                      const next = { ...prev }
                      delete next[id]
                      return next
                    })
                    move({ ...positions, [id]: piece + 1 })
                  }}
                >
                  <ChevronRight />
                </button>
              </div>
              <div className="min-h-0 overflow-auto">
                <table>
                  <thead>
                    <tr>
                      {[
                        'S.No.',
                        'Parameter',
                        'Specification',
                        'Measurement Method',
                        'Actual Reading',
                        'OK',
                        'Rejection',
                        'Rework',
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody ref={checks}>
                    {params.map((p, i) => {
                      const row = rows[i],
                        bad = !!row.value && !validReading(row.value, p)
                      return (
                        <tr key={p.name}>
                          <td>{i + 1}</td>
                          <td>{p.name}</td>
                          <td>{p.spec}</td>
                          <td>
                            <SelectInput
                              className="qc-method w-full"
                              aria-label={p.name + ' method'}
                              value={row.method}
                              onChange={(e) => change(i, { method: e.target.value })}
                            >
                              {methods.map((m) => (
                                <option key={m}>{m}</option>
                              ))}
                            </SelectInput>
                          </td>
                          <td>
                            <input
                              aria-label={p.name + ' reading'}
                              inputMode="decimal"
                              placeholder="—"
                              className="w-24"
                              aria-invalid={bad}
                              value={row.value}
                              onChange={(e) =>
                                change(i, {
                                  value: e.target.value,
                                  result:
                                    row.result === 'OK' && !validReading(e.target.value, p) ? '' : row.result,
                                })
                              }
                            />
                            {bad && <small className="block text-red-700">Out of tolerance</small>}
                          </td>
                          {['OK', 'Rejection', 'Rework'].map((result) => (
                            <td key={result}>
                              <button
                                className="choice"
                                aria-label={p.name + ' ' + result}
                                disabled={result === 'OK' && !validReading(row.value, p)}
                                aria-pressed={row.result === result}
                                onClick={() => {
                                  if (result === 'Rejection' || result === 'Rework') {
                                    const existing = row.result === result ? row.defect : undefined
                                    edit({
                                      ...(existing ?? emptyDefect),
                                      result,
                                      index: i,
                                      entryNo: existing || selected.length === 1 ? id : '',
                                    })
                                  } else {
                                    change(i, { result, defect: undefined })
                                  }
                                }}
                              >
                                {row.result === result ? row.defect ? <Pencil size={15} /> : '✓' : null}
                              </button>
                              <small className="inline-block min-w-4 ml-1 text-ink-3" title={result + ' quantity'}>
                                {totals[i][result] ?? 0}
                              </small>
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="qc-summary">
              <div className="qc-line">
                <Heading>Quality Summary</Heading>
                <span className="ml-auto">
                  Acceptance Rate <b className="text-ok">{rate(counts.okQty)}</b>
                </span>
                <span className="border-l border-line-strong pl-3">
                  Rejection Rate <b className="text-rej">{rate(rejected)}</b>
                </span>
              </div>
              <div className="grid grid-cols-6 gap-2.5">
                {metrics.map(([label, value, tone]) => (
                  <dl key={label} className={'qc-stat rounded-xl border ' + tone}>
                    <dt className="font-extrabold text-ink-2">{label}</dt>
                    <dd className="flex items-baseline justify-between font-bold tabular-nums">
                      {value.toLocaleString('en-US')}
                      <small className="text-ink-3 font-medium">Nos</small>
                    </dd>
                  </dl>
                ))}
              </div>
            </section>
          </>
        )}
        <div className="flex gap-3 mt-auto">
          <Button className="mr-auto rounded-[10px]" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" className="rounded-[10px]" disabled={!ids.length} onClick={() => submit(selected.length > 1)}>
            Save Inspection
          </Button>
        </div>
      </fieldset>
      <Modal open={!!message} onDismiss={dismiss} className="max-w-[430px]">
        {Array.isArray(message) ? (
          <div className="flex min-h-0 flex-col items-center px-8 pb-7 pt-8 text-center">
            <SuccessBadge />
            <h2 className="mt-4 text-[22px] font-extrabold leading-snug tracking-tight text-ink">
              Inspection saved successfully.
            </h2>
            <div className="mt-2 w-full overflow-y-auto text-[14px] font-semibold tabular-nums text-ink-2">
              {message.map((line, i) => (
                <p key={i} className="py-0.5">
                  {line}
                </p>
              ))}
            </div>
            <Button variant="primary" className="mt-6 w-full" onClick={dismiss}>
              Done
            </Button>
          </div>
        ) : (
          <>
            <PopupHeader title="Inspection not saved" close={dismiss} />
            <div className="flex min-h-0 flex-col gap-5 p-6">
              {typeof message === 'string' ? (
                <p className="overflow-auto text-[15px] font-medium text-ink-2">{message}</p>
              ) : (
                <div className="min-h-0 overflow-auto text-[15px] font-medium text-ink-2 [overflow-wrap:anywhere]">
                  <p className="font-bold text-ink">
                    Routecard {message.routecard}
                    {message.piece && ` · Piece ${message.piece}`}
                  </p>
                  {message.problems.length ? message.problems.map(problem => (
                    <div key={problem.index} className="mt-3">
                      <p className="font-semibold text-ink">{problem.names.join(', ')}</p>
                      <p>{problem.reason}</p>
                    </div>
                  )) : <p className="mt-3">{message.message}</p>}
                </div>
              )}
              {typeof message === 'object' && message.piece ? (
                <Button className="shrink-0 self-end" variant="primary" onClick={() => review(message)}>
                  Go to piece {message.piece}
                </Button>
              ) : (
                <Button className="shrink-0 self-end" variant="primary" onClick={dismiss}>Close</Button>
              )}
            </div>
          </>
        )}
      </Modal>
      {drawing && <Drawing card={card} close={() => preview(false)} />}
      {defect && (
        <Modal open className="max-w-[540px]" onDismiss={() => edit(undefined)}>
          <PopupHeader emphasized title={defect.result + ' Details'} close={() => edit(undefined)} />
          <form
            className="qc-defect grid grid-cols-2 gap-4 overflow-y-auto p-6"
            onSubmit={(e) => {
              e.preventDefault()
              const { index, entryNo, result, ...data } = defect
              if (!defect.type || !defectTarget || unavailableForDefect(defectTarget, index)) return
              change(index, { result, defect: data }, defectTarget)
              move({ ...positions, [entryNo]: piece })
              activate(entryNo)
              edit(undefined)
            }}
          >
            {selected.length > 1 && (
              <Field label="Routecard Number" className="qc-field col-span-2" required>
                <SelectInput
                  aria-label={defect.result + ' Routecard'}
                  value={defect.entryNo}
                  disabled={rows[defect.index].result === defect.result && !!rows[defect.index].defect}
                  onChange={(e) => edit({ ...defect, entryNo: e.target.value })}
                >
                  <option value="" disabled>
                    Select Routecard
                  </option>
                  {selected.map((r) => (
                    <option key={r.entryNo} value={r.entryNo} disabled={unavailableForDefect(r, defect.index)}>
                      {route(r)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            )}
            <Field label="Selected Parameter" className="qc-field col-span-2">
              <span className="rounded-lg border border-line bg-readonly px-3.5 py-2.5 text-[15px] font-medium">
                {params[defect.index].name}
              </span>
            </Field>
            <Field label="Defect Type" className="qc-field" required>
              <SelectInput
                aria-label="Defect Type"
                value={defect.type}
                onChange={(e) => edit({ ...defect, type: e.target.value })}
              >
                <option value="" disabled>
                  Select defect
                </option>
                {['Dimensional', 'Material', 'Surface finish', 'Machining', 'Other'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </SelectInput>
            </Field>
            <Field
              label={defect.result === 'Rework' ? 'Rework Quantity' : 'Defect Quantity'}
              className="qc-field"
              required
            >
              <input
                type="number"
                required
                min="1"
                max="1"
                value={defect.qty || ''}
                onChange={(e) => edit({ ...defect, qty: +e.target.value })}
              />
            </Field>
            {(defect.result === 'Rework' ? (['remarks'] as const) : (['cause', 'remarks'] as const)).map((k) => (
              <Field
                className="qc-field col-span-2"
                key={k}
                label={k === 'cause' ? 'Root Cause' : 'Remarks'}
                required
              >
                <input
                  required
                  pattern=".*\S.*"
                  value={defect[k]}
                  onChange={(e) => edit({ ...defect, [k]: e.target.value })}
                />
              </Field>
            ))}
            <div className="col-span-2 flex justify-end gap-3 pt-1">
              <Button type="button" onClick={() => edit(undefined)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={!defectTarget || !defect.type}>
                Confirm
              </Button>
            </div>
          </form>
        </Modal>
      )}
      <Modal open={!!leaveAction} onDismiss={() => setLeaveAction(null)} className="max-w-[440px]">
        <div className="flex flex-col items-center px-7 pb-6 pt-8 text-center short:px-6 short:pb-5 short:pt-6">
          <svg
            viewBox="0 0 64 58"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="size-14 drop-shadow-[0_8px_16px_var(--warning-tint,rgba(221,83,9,0.26))]"
            aria-hidden="true"
          >
            <path
              d="M25.67 4.71C28.48 -0.15 35.52 -0.15 38.33 4.71L62.04 45.77C64.85 50.64 61.34 56.72 55.71 56.72H8.29C2.66 56.72 -0.85 50.64 1.96 45.77L25.67 4.71Z"
              fill="var(--blue-accent,#DD5309)"
            />
            <rect x="29.5" y="18.5" width="5" height="18" rx="2.5" fill="#FFFFFF" />
            <circle cx="32" cy="43.5" r="2.75" fill="#FFFFFF" />
          </svg>
          <h2 className="mt-4 text-[21px] font-extrabold tracking-tight text-ink short:text-[19px]">
            Unsaved inspection details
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
                setDrafts({})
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
    </main>
  )
}
function Drawing({ card, close }: { card: Card; close: () => void }) {
  const [scale, zoom] = useState(1),
    [angle, rotate] = useState(0),
    [full, expand] = useState(false)
  const [pos, pan] = useState({ x: 0, y: 0 })
  const params = plan(card)
  const od = params[0].value,
    length = params[1].value,
    bore = params.find((p) => p.name === 'Bore diameter')?.value ?? 0
  const radius = (bore / od) * 110,
    width = Math.min(390, (220 * length) / od)
  const controls: [string, typeof X, () => void][] = [
    ['Zoom in', ZoomIn, () => zoom(Math.min(5, scale + 0.25))],
    ['Zoom out', ZoomOut, () => zoom(Math.max(0.25, scale - 0.25))],
    ['Rotate', RotateCw, () => rotate(angle + 90)],
    ['Fullscreen', Maximize, () => expand(!full)],
  ]
  return (
    <Modal
      open
      onDismiss={close}
      className={
        full ? '!fixed inset-0 !h-dvh !max-h-dvh !rounded-none' : 'w-[81%] max-w-[51.84rem] h-[66.42dvh]'
      }
    >
      <PopupHeader title="View Drawing" close={close}>
        <span className="rounded-lg border border-line-strong bg-surface px-2.5 py-0.5 text-[13px] font-bold text-ink-2">
          Rev {card.details?.drawingRev || card.componentNo.match(/REV-(\w+)/)?.[1] || '\u2014'}
        </span>
        <span className="text-[14px] font-medium text-ink-2">Sample drawing</span>
      </PopupHeader>
      <div className="flex shrink-0 gap-2 items-center px-6 py-3">
        <div className="mr-auto text-[14px] text-ink-2">
          <strong className="block text-[15px] text-ink">{card.componentNo}</strong>
          {card.componentName}
        </div>
        {controls.map(([name, Icon, action]) => (
          <Button className="!size-10 !p-0" key={name} title={name} aria-label={name} onClick={action}>
            <Icon size={18} />
          </Button>
        ))}
      </div>
      <svg
        className="w-full flex-1 min-h-0 bg-surface-2 touch-none cursor-grab select-none"
        viewBox="0 0 900 460"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          const svg = e.currentTarget
          if (svg.hasPointerCapture(e.pointerId)) {
            const factor = svg.getScreenCTM()?.a || 1
            pan((old) => ({ x: old.x + e.movementX / factor, y: old.y + e.movementY / factor }))
          }
        }}
      >
        <g
          transform={
            'translate(' +
            pos.x +
            ' ' +
            pos.y +
            ') translate(450 230) rotate(' +
            angle +
            ') scale(' +
            scale +
            ') translate(-450 -230)'
          }
        >
          <rect x="16" y="16" width="868" height="428" stroke="currentColor" fill="white" />
          <g stroke="currentColor" strokeWidth="2" fill="none">
            <circle cx="200" cy="220" r="110" />
            <circle cx="200" cy="220" r={radius} />
            {/^(FL|SP)/.test(card.componentNo) &&
              Array.from({ length: card.componentNo.startsWith('FL') ? 6 : 18 }, (_, i) => (
                <circle
                  key={i}
                  cx="200"
                  cy={card.componentNo.startsWith('FL') ? 140 : 102}
                  r="9"
                  transform={'rotate(' + i * (card.componentNo.startsWith('FL') ? 60 : 20) + ' 200 220)'}
                />
              ))}
            <rect x="420" y="110" width={width} height="220" />
            <path
              strokeDasharray="12 5"
              strokeWidth="1"
              d={
                'M50 220H850 M200 75V360 M420 ' +
                (220 - radius) +
                'h' +
                width +
                ' M420 ' +
                (220 + radius) +
                'h' +
                width
              }
            />
            <path
              strokeWidth="1"
              d={
                'M90 220V65 M310 220V65 M90 75H310 M420 100V65 M' +
                (420 + width) +
                ' 100V65 M420 75h' +
                width +
                ' M40 390H860'
              }
            />
          </g>
          <g textAnchor="middle" fontSize="17">
            <text x="200" y="64">
              Ø{params[0].spec}
            </text>
            <text x={420 + width / 2} y="64">
              {params[1].spec}
            </text>
            <text x="200" y="370">
              {bore ? 'Bore Ø' + params[2].spec : 'End view'}
            </text>
            <text x="450" y="423">
              {card.componentNo} · {card.operation} · NTS
            </text>
          </g>
        </g>
      </svg>
    </Modal>
  )
}
