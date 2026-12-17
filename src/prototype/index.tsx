import { screenVariants } from '../shared/lib/motion'
import React, { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

import Login from '../login'
import ProductionLauncher from '../production-launcher'
import ProductionSetup, { type ClearedEntry, type EntryValues } from '../production-setup'
import QualityInspectionList from '../quality-inspections'

import type { NavId } from '../shared/components/HeaderNavigation'
import { showToast } from '../shared/components/Toast'
import { DEMO_SETUP, EMPLOYEE, SEED_RECORDS, SHIFTS, employeeById, hasProductionAccess, hasQualityAccess, type Employee, type ModuleId, type ProductionRecord, type SetupValues } from '../shared/data/mock'
import { formatTime12, todayISO } from '../shared/lib/time'

const LOGIN = 'login'
const HOME = 'production-launcher'
const SETUP = 'production-setup'
const QUALITY = 'quality-inspections'

const STEP_ORDER: Record<string, number> = {
  [LOGIN]: 0,
  [HOME]: 1,
  [SETUP]: 2,
  [QUALITY]: 3,
}

/** The size every frame draws at, unless one exports its own. */
export const viewport = { width: 1280, height: 800 }

export const folders = [
  { id: 'access', name: 'Access', frames: [LOGIN] },
  { id: 'production', name: 'Production', frames: [HOME, SETUP] },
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
  const [currentEmployee, setCurrentEmployee] = useState<Employee>(EMPLOYEE)
  const [activeSessions, setActiveSessions] = useState<Record<string, { setup: SetupValues; module: ModuleId; recorded: ClearedEntry[] }>>({})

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
    if (id === 'quality') {
      if (!hasQualityAccess(currentEmployee)) {
        showToast('Quality access required. Sign in with a Quality Employee ID.')
        return go(LOGIN, -1)
      }
      return go(QUALITY)
    }
    if (!hasProductionAccess(currentEmployee)) {
      showToast('Production access required. Sign in with a Production Employee ID.')
      return go(LOGIN, -1)
    }
    if (step === SETUP) {
      setSelectedMachine(undefined)
      return go(HOME, -1)
    }
    go(hasModule ? SETUP : HOME)
  }

  const saveInspection = (items:ProductionRecord[]) => {
    setRecords(records=>records.map(r=>items.find(i=>i.entryNo===r.entryNo)??r))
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
          employee={currentEmployee}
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
              go(SETUP, 1)
              return
            }
            setSetup(null)
            go(SETUP, 1)
          }}
        />
      )
    }

    if (step === SETUP) {
      const currentMachine = setup?.machine ?? selectedMachine ?? ''
      return (
        <ProductionSetup
          key={`${module}-${currentMachine}`}
          module={module}
          employee={currentEmployee}
          date={effectiveSetup.date}
          details={setup?.details}
          team={setup?.team ?? ''}
          shift={setup?.shift ?? ''}
          machine={currentMachine}
          recorded={activeSessions[currentMachine]?.recorded}
          allowDateSelection={allowDateSelection}
          onNavigate={navigate}
          onBack={() => {
            setSelectedMachine(undefined)
            go(HOME, -1)
          }}
          onDelete={(entryIds) => {
            setActiveSessions(prev => {
              const session = prev[currentMachine]
              if (!session) return prev
              const recorded = session.recorded.filter(entry => !entryIds.includes(entry.id))
              if (recorded.length) return { ...prev, [currentMachine]: { ...session, recorded } }
              const next = { ...prev }
              delete next[currentMachine]
              return next
            })
            if (activeSessions[currentMachine]?.recorded.every(entry => entryIds.includes(entry.id))) setSetup(null)
          }}
          onRecord={(v, batch) => {
            setSetup(v)
            setActiveSessions((prev) => {
              const cur = prev[v.machine] ?? { setup: v, module, recorded: [] }
              return { ...prev, [v.machine]: { ...cur, setup: v, recorded: [...cur.recorded, batch] } }
            })
          }}
          onComplete={(v, finalEntry) => {
            const next = Math.max(...records.map((r) => Number(r.entryNo.slice(-4)))) + 1
            const d = v.date
            const rec: ProductionRecord = {
              entryNo: `PE-${d.slice(2, 4)}${d.slice(5, 7)}-${String(next).padStart(4, '0')}`,
              module,
              ...v,
              ...finalEntry,
              employee: currentEmployee,
              status: 'pending',
            }
            setRecords((rs) => [rec, ...rs])
            setActiveSessions((prev) => {
              const copy = { ...prev }
              delete copy[v.machine]
              return copy
            })
            setSetup(null)
            setSelectedMachine(undefined)
            go(HOME, -1)
          }}
        />
      )
    }

    if (step === QUALITY) {
      const qState = modal === 'inspection' || modal === 'inspected' || modal === 'view' ? modal : 'default'
      return (
        <QualityInspectionList
          state={qState}
          records={records}
          employee={currentEmployee}
          activeEntryNo={activeNo ?? ''}
          onNavigate={navigate}
          onClearInspection={(no) => {
            const r = records.find((x) => x.entryNo === no)
            if (!r || r.status === 'cleared') return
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

    return (
      <Login
        onLogin={(userId) => {
          const emp = employeeById(userId) ?? EMPLOYEE
          setCurrentEmployee(emp)
          setSessionDate(todayISO())
          go(hasQualityAccess(emp) && !hasProductionAccess(emp) ? QUALITY : HOME, 1)
        }}
      />
    )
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
