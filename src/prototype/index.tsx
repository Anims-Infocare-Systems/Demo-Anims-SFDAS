import { screenVariants } from '../shared/lib/motion'
import React, { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

import Login from '../login'
import SessionConfirmation from '../session-confirmation'
import ProductionLauncher from '../production-launcher'
import ProductionSetup from '../production-setup'
import ProductionEntryForm, { type EntryValues, type RecordedBatch } from '../production-summary'
import QualityInspectionList from '../quality-inspections'

import type { NavId } from '../shared/components/HeaderNavigation'
import { showToast } from '../shared/components/Toast'
import { DEMO_SETUP, EMPLOYEE, SEED_RECORDS, SHIFTS, type InspectionResult, type ModuleId, type ProductionRecord, type SetupValues } from '../shared/data/mock'
import { formatTime12, todayISO } from '../shared/lib/time'

const LOGIN = 'login'
const SESSION = 'session-confirmation'
const HOME = 'production-launcher'
const SETUP = 'production-setup'
const ENTRY = 'production-summary'
const QUALITY = 'quality-inspections'

const STEP_ORDER: Record<string, number> = {
  [LOGIN]: 0,
  [SESSION]: 1,
  [HOME]: 2,
  [SETUP]: 3,
  [ENTRY]: 4,
  [QUALITY]: 5,
}

/** The size every frame draws at, unless one exports its own. */
export const viewport = { width: 1280, height: 800 }

export const folders = [
  { id: 'access', name: 'Access', frames: [LOGIN, SESSION] },
  { id: 'production', name: 'Production', frames: [HOME, SETUP, ENTRY] },
  { id: 'quality', name: 'Quality', frames: [QUALITY] },
]

export const args = {
  allowDateSelection: false,
}

export const argTypes = {
  allowDateSelection: { control: 'boolean' },
}

type Modal = 'none' | 'saved' | 'inspection' | 'inspected' | 'view'
type Props = Partial<typeof args> & { start?: string }

export default function AnimsBms(props: Props) {
  const { allowDateSelection, start } = { ...args, ...props }
  const reduce = !!useReducedMotion()
  const [{ step, dir }, setNav] = useState<{ step: string; dir: number }>(() => ({
    step: start ?? LOGIN,
    dir: 1,
  }))
  const [sessionDate, setSessionDate] = useState(todayISO)
  const [module, setModule] = useState<ModuleId>(DEMO_SETUP.module)
  const [selectedMachine, setSelectedMachine] = useState<string>()
  const [hasModule, setHasModule] = useState(false)
  const [setup, setSetup] = useState<SetupValues | null>(null)
  const [records, setRecords] = useState<ProductionRecord[]>(SEED_RECORDS)
  const [activeNo, setActiveNo] = useState<string | undefined>(undefined)
  const [modal, setModal] = useState<Modal>('none')
  const [entryKey, setEntryKey] = useState(0)
  const [activeSessions, setActiveSessions] = useState<Record<string, { setup: SetupValues; module: ModuleId; recorded: RecordedBatch[] }>>({})

  const active = records.find((r) => r.entryNo === activeNo)
  const effectiveSetup = setup ?? { ...DEMO_SETUP, date: sessionDate }

  const go = (next: string, explicitDir?: number) => {
    setModal('none')
    setNav((prev) => {
      if (prev.step === next) return prev
      const computedDir = explicitDir ?? ((STEP_ORDER[next] ?? 0) >= (STEP_ORDER[prev.step] ?? 0) ? 1 : -1)
      return { step: next, dir: computedDir }
    })
  }

  const navigate = (id: NavId) => {
    if (id === 'logout') {
      setSetup(null)
      setSelectedMachine(undefined)
      setHasModule(false)
      setActiveNo(undefined)
      return go(LOGIN, -1)
    }
    if (id === 'quality') return go(QUALITY)
    if (step === SETUP || step === ENTRY) return go(HOME, -1)
    go(setup ? ENTRY : hasModule ? SETUP : HOME)
  }

  /** One write path for both inspection entry points — and it refuses a second clearance. */
  const saveInspection = (result: InspectionResult) => {
    setRecords((rs) => rs.map((r) => (r.entryNo === activeNo && r.status === 'pending' ? { ...r, status: 'cleared', inspection: result } : r)))
    setModal('inspected')
  }

  const saveProduction = (v: EntryValues) => {
    const next = Math.max(...records.map((r) => Number(r.entryNo.slice(-4)))) + 1
    const d = effectiveSetup.date
    const rec: ProductionRecord = {
      entryNo: `PE-${d.slice(2, 4)}${d.slice(5, 7)}-${String(next).padStart(4, '0')}`,
      module,
      ...effectiveSetup,
      ...v,
      employee: EMPLOYEE,
      status: 'pending',
    }
    setRecords((rs) => [rec, ...rs])
    setActiveNo(rec.entryNo)
    setModal('saved')
  }

  const finishEntry = () => {
    setEntryKey((k) => k + 1)
    go(HOME, -1)
  }

  const renderScreen = () => {
    if (step === SESSION) {
      return (
        <SessionConfirmation
          allowDateSelection={props.allowDateSelection ?? true}
          onContinue={(d) => {
            setSessionDate(d)
            go(HOME, 1)
          }}
          onSignOut={() => go(LOGIN, -1)}
        />
      )
    }

    if (step === HOME) {
      const runningTimes = Object.fromEntries(
        Object.entries(activeSessions).map(([id, s]) => [
          id,
          formatTime12(s.setup.details?.runningFrom || SHIFTS.find((x) => x.id === s.setup.shift)?.start),
        ]),
      )
      return (
        <ProductionLauncher
          onNavigate={navigate}
          initialModule={module}
          initialMachine={selectedMachine}
          running={runningTimes}
          onSelect={(m, machine) => {
            setSelectedMachine(machine)
            setModule(m)
            setHasModule(true)
            const existing = activeSessions[machine]
            if (existing) {
              setSetup(existing.setup)
              go(ENTRY, 1)
              return
            }
            setSetup(null)
            go(SETUP, 1)
          }}
        />
      )
    }

    if (step === SETUP) {
      return (
        <ProductionSetup
          key={module}
          module={module}
          date={effectiveSetup.date}
          details={setup?.details}
          team={setup?.team ?? ''}
          shift={setup?.shift ?? ''}
          machine={setup?.machine ?? selectedMachine ?? ''}
          allowDateSelection={allowDateSelection}
          onNavigate={navigate}
          onBack={() => go(HOME, -1)}
          onContinue={(v) => {
            setSetup(v)
            setActiveSessions((prev) => ({
              ...prev,
              [v.machine]: { setup: v, module, recorded: prev[v.machine]?.recorded ?? [] },
            }))
            setEntryKey((k) => k + 1)
            go(ENTRY, 1)
          }}
        />
      )
    }

    if (step === ENTRY) {
      const entryState = modal === 'saved' || modal === 'inspection' || modal === 'inspected' ? modal : 'default'
      const session = activeSessions[effectiveSetup.machine]
      return (
        <ProductionEntryForm
          key={entryKey}
          state={entryState}
          module={module}
          setup={effectiveSetup}
          recorded={session?.recorded}
          onRecord={(batch) => {
            setActiveSessions((prev) => {
              const cur = prev[effectiveSetup.machine] ?? { setup: effectiveSetup, module, recorded: [] }
              return { ...prev, [effectiveSetup.machine]: { ...cur, recorded: [...cur.recorded, batch] } }
            })
          }}
          onComplete={(finalEntry) => {
            const next = Math.max(...records.map((r) => Number(r.entryNo.slice(-4)))) + 1
            const d = effectiveSetup.date
            const rec: ProductionRecord = {
              entryNo: `PE-${d.slice(2, 4)}${d.slice(5, 7)}-${String(next).padStart(4, '0')}`,
              module,
              ...effectiveSetup,
              ...finalEntry,
              employee: EMPLOYEE,
              status: 'pending',
            }
            setRecords((rs) => [rec, ...rs])
            setActiveSessions((prev) => {
              const copy = { ...prev }
              delete copy[effectiveSetup.machine]
              return copy
            })
            go(HOME, -1)
          }}
          startTime={SHIFTS.find((s) => s.id === effectiveSetup.shift)?.start ?? ''}
          endTime=""
          qty=""
          remarks=""
          record={active}
          onNavigate={navigate}
          onBack={() => go(HOME, -1)}
          onSave={saveProduction}
          onClearLater={finishEntry}
          onOpenInspection={() => setModal('inspection')}
          onCancelInspection={finishEntry}
          onSaveInspection={saveInspection}
          onDone={finishEntry}
        />
      )
    }

    if (step === QUALITY) {
      const qState = modal === 'inspection' || modal === 'inspected' || modal === 'view' ? modal : 'default'
      return (
        <QualityInspectionList
          state={qState}
          records={records}
          activeEntryNo={activeNo ?? ''}
          onNavigate={navigate}
          onClearInspection={(no) => {
            const r = records.find((x) => x.entryNo === no)
            if (!r || r.status !== 'pending') return
            setActiveNo(no)
            setModal('inspection')
          }}
          onViewInspection={(no) => {
            setActiveNo(no)
            setModal('view')
          }}
          onCloseModal={() => setModal('none')}
          onSaveInspection={saveInspection}
        />
      )
    }

    return <Login onLogin={() => go(SESSION, 1)} />
  }

  return (
    <div className="relative h-screen w-full overflow-hidden industrial-background">
      <AnimatePresence mode="sync" initial={false} custom={{ dir, reduce }}>
        <motion.div
          key={step}
          custom={{ dir, reduce }}
          variants={screenVariants}
          initial="enter"
          animate="center"
          exit="exit"
          className="absolute inset-0"
        >
          {renderScreen()}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
