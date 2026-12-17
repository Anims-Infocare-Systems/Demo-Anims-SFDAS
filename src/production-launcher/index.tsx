import React, { useState } from 'react'
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion'
import { motionTokens } from '../shared/lib/motion'
import { ArrowRight } from 'lucide-react'
import type { NavId } from '../shared/components/HeaderNavigation'
import { Header } from '../shared/components/Header'
import { MachineSelector } from '../shared/components/MachineSelector'
import { MACHINES, MODULES, PLANS, type Employee, type ModuleId } from '../shared/data/mock'
import './opening.css'

type Props = {
  onNavigate?: (id: NavId) => void
  employee?: Employee
  greeting?: string
  initialModule?: ModuleId
  initialMachine?: string
  running?: Record<string, string>
  onSelect?: (module: ModuleId, machine: string) => void
}

function MachinePane({ children }: { children: React.ReactNode }) {
  const present = useIsPresent()
  const reduced = useReducedMotion()
  return (
    <motion.div className="opening-machine-pane"
      ref={element => { if (element) element.inert = !present }}
      aria-hidden={!present}
      initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : -3 }}
      transition={{ duration: reduced ? 0 : present ? motionTokens.enter : motionTokens.exit, ease: motionTokens.ease }}
    >{children}</motion.div>
  )
}

export default function ProductionLauncher({
  greeting = args.greeting, initialModule = 'cnc', initialMachine, running, employee, onSelect, onNavigate,
}: Props) {
  const [module, setModule] = useState(initialModule)
  const [machine, setMachine] = useState(initialMachine ?? '')
  const machines = MACHINES.filter(item => item.module === module)
  const plan = PLANS[machine]
  return (
    <div className="opening-screen industrial-background">
      <Header menu="" active="production" employee={employee} onNavigate={onNavigate} />
      <main className="opening-content">
        <div className="opening-title">
          <h1>{greeting}</h1>
          <p>Select the production you are recording for this shift.</p>
        </div>
        <div className="opening-types" aria-label="Production type">
          {MODULES.map(item => {
            const active = item.id === module
            return <button key={item.id} type="button" aria-pressed={active} onClick={()=>{
              if (!active) {setModule(item.id); setMachine('')}
            }}>
              {item.name}<span aria-hidden="true"><ArrowRight/></span>
            </button>
          })}
        </div>
        <section className="opening-machines" aria-label="Machines">
          <div className="opening-machine-stage"><AnimatePresence initial={false}>
            <MachinePane key={module}>
              <MachineSelector
                machines={machines}
                value={machine}
                running={running}
                onChange={(id) => {
                  if (running?.[id]) {
                    setMachine('')
                    onSelect?.(module, id)
                    return
                  }
                  setMachine(id)
                }}
              />
            </MachinePane>
          </AnimatePresence></div>
          {machine && <div className={'opening-plan' + (plan ? ' planned' : '')}>
            {plan ? <dl>{Object.entries({
              Plan:plan.planNo, Component:plan.componentNo+' · '+plan.componentName,
              Operation:plan.operation, 'Plan Qty':plan.planQty,
            }).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            : <span>{machine} · No assigned plan</span>}
            <button type="button" onClick={()=>onSelect?.(module,machine)} aria-label={'Continue with '+machine} title={'Continue with '+machine}><ArrowRight/></button>
          </div>}
        </section>
      </main>
    </div>
  )
}
export const args = {greeting:'What are you producing today?'}
export const argTypes = {greeting:{control:'text'}}
