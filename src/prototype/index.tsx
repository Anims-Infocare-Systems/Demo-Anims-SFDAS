import { screenVariants } from '../shared/lib/motion'
import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion, useIsPresent, useReducedMotion, type Variants } from 'framer-motion'

import Login from '../login'
import ProductionSummary from '../production-summary'
import ProductionLauncher from '../production-launcher'
import ProductionSetup, { type ClearedEntry, type EntryValues } from '../production-setup'
import QualityInspectionList from '../quality-inspections'

import { QualityVisit, type NavId } from '../shared/components/HeaderNavigation'
import { showToast } from '../shared/components/Toast'
import { DEMO_SETUP, EMPLOYEE, SEED_RECORDS, SHIFTS, employeeById, hasProductionAccess, hasQualityAccess, type Employee, type ModuleId, type ProductionRecord, type SetupValues } from '../shared/data/mock'
import { loadPersistedState, resolveSignedInEmployee, savePersistedState, subscribeResetData, type ActiveSessionMap } from '../shared/lib/storage'
import { formatTime12, todayISO } from '../shared/lib/time'

const LOGIN = 'login'
const OPERATOR_LOGIN = 'operator-login'
const HOME = 'production-launcher'
const SETUP = 'production-setup'
const SUMMARY = 'production-entry'
const QUALITY = 'quality-inspections'

const moduleMotion: Variants = {
  enter: ({ dir, reduce }) => ({ opacity: reduce ? 1 : 0, x: reduce ? 0 : dir * 16 }),
  center: ({ reduce }) => ({
    opacity: 1, x: 0, visibility: 'visible',
    transition: { duration: reduce ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] },
  }),
  exit: ({ dir, reduce }) => ({
    opacity: 0, x: reduce ? 0 : -dir * 10,
    transition: { duration: reduce ? 0 : 0.16, ease: 'easeOut' },
    transitionEnd: { visibility: 'hidden' },
  }),
}

function ModulePage({ children, dir, reduce, paused = false, standard = false }: {
  children: React.ReactNode
  dir: number
  reduce: boolean
  paused?: boolean
  standard?: boolean
}) {
  const present = useIsPresent()
  return (
    <motion.div
      ref={node => { if (node) node.inert = paused || !present }}
      aria-hidden={paused || !present}
      className="absolute inset-0"
      style={{ visibility: paused ? undefined : 'visible' }}
      custom={{ dir, reduce }}
      variants={standard ? screenVariants : moduleMotion}
      initial="enter"
      animate={paused ? 'exit' : 'center'}
      exit="exit"
    >
      {children}
    </motion.div>
  )
}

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
  const [initial] = useState(loadPersistedState)
  const restoredEmployee = resolveSignedInEmployee(initial.currentEmployeeId)
  const [{ step, dir }, setNav] = useState<{ step: string; dir: number }>(() => {
    if (start) return { step: start, dir: 1 }
    if (restoredEmployee) {
      return {
        step: hasQualityAccess(restoredEmployee) && !hasProductionAccess(restoredEmployee) ? QUALITY : HOME,
        dir: 1,
      }
    }
    return { step: LOGIN, dir: 1 }
  })
  const [sessionDate, setSessionDate] = useState(() => initial.sessionDate ?? todayISO())
  const [module, setModule] = useState<ModuleId>(() => initial.module ?? DEMO_SETUP.module)
  const [selectedMachine, setSelectedMachine] = useState<string>()
  const [hasModule, setHasModule] = useState(false)
  const [setup, setSetup] = useState<SetupValues | null>(null)
  const [records, setRecords] = useState<ProductionRecord[]>(() => initial.records)
  const [activeNo, setActiveNo] = useState<string | undefined>(undefined)
  const [modal, setModal] = useState<Modal>('none')
  const [currentEmployee, setCurrentEmployee] = useState<Employee>(() => restoredEmployee ?? EMPLOYEE)
  const [signedIn, setSignedIn] = useState(() => Boolean(restoredEmployee))
  const [visit, setVisit] = useState<'pin' | Employee | null>(null)
  const [confirmOperator, setConfirmOperator] = useState(false)
  const [activeSessions, setActiveSessions] = useState<ActiveSessionMap>(() => initial.activeSessions)

  useEffect(() => {
    savePersistedState({
      records,
      activeSessions,
      currentEmployeeId: signedIn ? currentEmployee.id : null,
      sessionDate,
      module,
    })
  }, [records, activeSessions, signedIn, currentEmployee.id, sessionDate, module])

  useEffect(() => {
    return subscribeResetData(() => {
      setRecords(SEED_RECORDS)
      setActiveSessions({})
      setSetup(null)
      setSelectedMachine(undefined)
      setActiveNo(undefined)
      setModal('none')
      setNav((prev) => (prev.step === SETUP || prev.step === SUMMARY ? { step: HOME, dir: -1 } : prev))
    })
  }, [])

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
      setConfirmOperator(false)
      setVisit(null)
      setSetup(null)
      setSelectedMachine(undefined)
      setHasModule(false)
      setActiveNo(undefined)
      setSignedIn(false)
      return go(LOGIN, -1)
    }
    if (id === 'quality') {
      setVisit('pin')
      return
    }
    if (visit) {
      setConfirmOperator(true)
      return
    }
    if (step === QUALITY) return go(OPERATOR_LOGIN, -1)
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

  const saveProduction = (v: EntryValues) => {
    const next = Math.max(...records.map((r) => Number(r.entryNo.slice(-4)))) + 1
    const d = effectiveSetup.date
    const rec: ProductionRecord = {
      entryNo: `PE-${d.slice(2, 4)}${d.slice(5, 7)}-${String(next).padStart(4, '0')}`,
      module,
      ...effectiveSetup,
      ...v,
      employee: currentEmployee,
      status: 'pending',
    }
    setRecords((rs) => [rec, ...rs])
  }

  const signInInspector = (id: string) => {
    const inspector = employeeById(id)
    if (!inspector || !hasQualityAccess(inspector)) throw new Error('Select a Quality employee.')
    if (visit === 'pin') setVisit(inspector)
    else {
      setCurrentEmployee(inspector)
      setSignedIn(true)
    }
  }

  const renderQuality = (inspector: Employee) => {
    const qState = modal === 'inspection' || modal === 'inspected' || modal === 'view' ? modal : 'default'
    return (
      <QualityInspectionList
        state={qState}
        records={records}
        employee={inspector}
        initialModule={visit ? module : undefined}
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
        onSaveInspection={(items) => {
          setRecords(previous => previous.map(record => {
            const update = items.find(item => item.entryNo === record.entryNo)
            if (!update?.inspection) return record
            return { ...update, inspection: {
              ...update.inspection,
              inspectedBy: inspector.name + ' \u00b7 ' + inspector.designation,
            } }
          }))
        }}
      />
    )
  }

  const renderScreen = () => {
    if (step === SUMMARY) {
      return <ProductionSummary onNavigate={navigate} onComplete={saveProduction} onBack={() => go(HOME, -1)} />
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
      const currentMachine = setup?.machine ?? selectedMachine ?? DEMO_SETUP.machine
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

    if (step === OPERATOR_LOGIN) {
      return (
        <Login
          access="Production"
          userId={hasProductionAccess(currentEmployee) ? currentEmployee.id : ''}
          onCancel={() => go(QUALITY, 1)}
          onLogin={id => {
            const operator = employeeById(id)
            if (!operator || !hasProductionAccess(operator)) throw new Error('Select a Production employee.')
            setCurrentEmployee(operator)
            setSignedIn(true)
            setSessionDate(todayISO())
            setActiveNo(undefined)
            go(HOME, -1)
          }}
        />
      )
    }

    if (step === QUALITY) {
      if (hasQualityAccess(currentEmployee)) return renderQuality(currentEmployee)
      return <Login access="Quality" userId="" onLogin={signInInspector} />
    }

    return (
      <Login
        onLogin={(userId) => {
          const emp = employeeById(userId) ?? EMPLOYEE
          setCurrentEmployee(emp)
          setSignedIn(true)
          setSessionDate(todayISO())
          go(hasQualityAccess(emp) && !hasProductionAccess(emp) ? QUALITY : HOME, 1)
        }}
      />
    )
  }

  const renderVisit = () => {
    if (confirmOperator) {
      return (
        <Login
          access="Production"
          userId={currentEmployee.id}
          lockEmployee
          onCancel={() => setConfirmOperator(false)}
          onLogin={id => {
            if (id !== currentEmployee.id || !hasProductionAccess(currentEmployee)) {
              throw new Error('Sign in with the original Production employee ID.')
            }
            setModal('none')
            setActiveNo(undefined)
            setConfirmOperator(false)
            setVisit(null)
          }}
        />
      )
    }
    if (visit === 'pin') {
      return (
        <Login
          access="Quality"
          userId={hasQualityAccess(currentEmployee) ? currentEmployee.id : ''}
          onCancel={() => setVisit(null)}
          onLogin={signInInspector}
        />
      )
    }
    return visit && renderQuality(visit)
  }

  const direction = visit && !confirmOperator ? 1 : -1
  return (
    <div className="relative h-dvh w-full overflow-hidden industrial-background">
      <QualityVisit.Provider value={visit !== null}>
        <AnimatePresence initial={false} custom={{ dir, reduce }}>
          <ModulePage key={step} dir={visit ? direction : dir} reduce={reduce} paused={visit !== null}
            standard={step !== OPERATOR_LOGIN && step !== QUALITY && !visit}>
            {renderScreen()}
          </ModulePage>
        </AnimatePresence>
        <AnimatePresence initial={false} custom={{ dir: direction, reduce }}>
          {visit && (
            <ModulePage
              key={confirmOperator ? 'return-pin' : visit === 'pin' ? 'quality-pin' : 'inspection'}
              dir={direction}
              reduce={reduce}
            >
              {renderVisit()}
            </ModulePage>
          )}
        </AnimatePresence>
      </QualityVisit.Provider>
    </div>
  )
}
