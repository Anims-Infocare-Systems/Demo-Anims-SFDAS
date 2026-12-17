import { motion, useReducedMotion } from 'framer-motion'
import { screenVariants } from '../shared/lib/motion'
import { Section } from '../shared/components/Section'
import { InfoStrip } from '../shared/components/InfoStrip'
import { NumericKeypad } from '../shared/components/NumericKeypad'
import { FixedActionBar } from '../shared/components/FixedActionBar'
import { Button } from '../shared/components/Button'
import { ArrowLeft } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

import { COMPANY, MODULES, SHIFTS, TEAMS, type Employee } from '../shared/data/mock'
import { useNow, minutesBetween, formatDuration } from '../shared/lib/time'
import QualityInspectionList from '../quality-inspections'
import Login from '../login'
import SessionConfirmation from '../session-confirmation'
import { Header } from '../shared/components/Header'
import { Field, TextInput, TimeInput, SelectInput, ReadOnlyValue } from '../shared/components/Field'
import { ProductionSuccessModal } from '../shared/components/ProductionSuccessModal'
import { COMPONENTS, PLANS, shiftTiming, type ModuleId, type ProductionRecord } from '../shared/data/mock'
import './production.css'

async function api(action: string, body?: object) {
  const response = await fetch('/api/production/' + action, body ? {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body),
  } : {})
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}
const local = (date: Date) => new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
const stamp = (n: number) => new Date(n).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
const duration = (n: number) => Math.floor(n/60)+'h '+n%60+'m'
const quantityLabels = {ok:'OK PCS',material:'Material rejection',machineReject:'Machine rejection',rework:'Rework quantity'}
type Quantity = keyof typeof quantityLabels
const quantities = Object.keys(quantityLabels) as Quantity[]
type Review = Record<Quantity,number> & {id:number,employee:string,at:number,remarks:string,total:number}
type Machine = {id:string,module:string,status:string,note:string,running:number|null}
const blankSetup = {date:'',team:TEAMS[0],shift:'A',machine:'',job:'',customer:'',route:'',routeQty:'',batch:'',revision:'',program:'',from:'',to:'',target:'',componentNo:'',componentName:'',operation:'',notes:''}
type Session = {id:number,machine:string,setup:typeof blankSetup,started:number,reviews:Review[]}
type Screen = 'loading'|'login'|'date'|'machines'|'setup'|'review'|'quality'
function Facts({items}:{items:Record<string,React.ReactNode>}) {
  return <dl>{Object.entries(items).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}
export default function Production() {
  const now=useNow()
  const reduceMotion=useReducedMotion()
  const [screen,page]=useState<Screen>('loading')
  const [employee,user]=useState<Employee|null>(null)
  const [inspections,setInspections]=useState<ProductionRecord[]>([])
  const [activeEntry,setActiveEntry]=useState('')
  const [inspectionMode,setInspectionMode]=useState('default')
  const [saved,setSaved]=useState(false)
  const [selectedMachine,selectMachine]=useState('')
  async function openQuality(){
    setInspections(await api('inspections'));setInspectionMode('default');page('quality')
  }
  async function saveInspection(items:ProductionRecord[],bulk:boolean){
    const updated:ProductionRecord[]=await api('inspect',{bulk,items:items.map(({entryNo,inspection})=>({entryNo,pieces:inspection?.pieces,version:inspection?.version??0}))})
    setInspections(records=>records.map(r=>updated.find(u=>u.entryNo===r.entryNo)??r))
  }
  const [when,date]=useState(()=>local(new Date()))
  const [module,choose]=useState('')
  const [machines,list]=useState<Machine[]>([])
  const [jobs,setJobs]=useState<{job:string,customer:string,route:string,quantity:number,revision:string}[]>([])
  const [setup,edit]=useState(blankSetup)
  const [session,show]=useState<Session|null>(null)
  const [dialog,popup]=useState('')
  const [busy,working]=useState(false)
  const lock=useRef(false)
  const [message,say]=useState('')
  const [review,setReview]=useState({ok:'',material:'',machineReject:'',rework:'',remarks:''})
  const [quantityKey,selectQuantity]=useState<Quantity>('ok')
  const request=useRef('')
  const initialSetup=useRef(blankSetup)
  const panel=useRef<HTMLDialogElement>(null)
  function resetReview() {
    selectQuantity('ok')
    setReview({ok:'',material:'',machineReject:'',rework:'',remarks:''})
    request.current=Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(16).padStart(8,'0')).join('')
  }
  async function perform(fn:()=>Promise<void>) {
    if(lock.current)return
    lock.current=true;working(true);say('')
    try {await fn()} catch(e) {say((e as Error).message);if((e as Error).message.startsWith('Sign in again')){popup('');user(null);page('login')}}
    finally {lock.current=false;working(false)}
  }
  async function landing() {selectMachine('');list(await api('machines'));page('machines')}
  useEffect(()=>{perform(async()=>{const e=await api('identity');user(e);page(e?'date':'login')}).finally(()=>page(s=>s==='loading'?'login':s))},[])
  useEffect(()=>{
    if(screen!=='machines')return
    let active=true
    const refresh=()=>api('machines').then(m=>{if(active)list(m)}).catch(e=>{if(active)say(e.message)})
    const timer=setInterval(refresh,10000)
    window.addEventListener('focus',refresh)
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[screen])
  useEffect(()=>{if(dialog)panel.current?.showModal();else panel.current?.close()},[dialog])
  function openMachine(m:Machine) {
    selectMachine(m.id)
    perform(async()=>{
      const fresh:Machine[] = await api('machines');list(fresh)
      const current=fresh.find(item=>item.id===m.id)!
      if(current.running){show(await api('session/'+current.running));resetReview();page('review');return}
      if(current.status==='unavailable')throw Error('Machine unavailable.')
      setJobs(await api('jobs'))
      const plan=PLANS[m.id]
      initialSetup.current={...blankSetup,componentNo:plan?.componentNo||'',componentName:plan?.componentName||'',operation:plan?.operation||'',machine:m.id,date:when.slice(0,10),from:when.slice(11),to:SHIFTS[0].end};edit(initialSetup.current);page('setup')
    })
  }
  function field(key:keyof typeof setup,label:string,type='text',options?:string[]) {
    const change=(v:string)=>edit(s=>{
      const next={...s,[key]:v}
      if(key==='componentNo'){next.operation='';next.componentName=COMPONENTS[module as ModuleId]?.find(c=>c.componentNo===v)?.componentName||''}
      if(key==='shift')next.to=SHIFTS.find(x=>x.id===v)!.end
      if(key==='job'){
        const matches=jobs.filter(row=>row.job===v)
        next.customer=matches[0]?.customer || ''
        next.route=matches.length===1?matches[0].route:''
        next.routeQty='';next.revision=''
      }
      if(key==='job'||key==='route'){
        const candidates=jobs.filter(row=>row.route===next.route && (!next.job || row.job===next.job))
        const match=candidates.length===1?candidates[0]:undefined
        if(match){next.job=match.job;next.customer=match.customer}
        if(match){next.routeQty=String(match.quantity);next.revision=match.revision}
      }
      return next
    })
    return <Field key={key} label={label}>
      {options ? <SelectInput aria-label={label} value={setup[key]} onChange={e=>change(e.target.value)}>{options.map(v=><option key={v} value={v}>{v||'Select'}</option>)}</SelectInput>
      : type==='time' ? <TimeInput aria-label={label} value={setup[key]} onChange={change}/>
      : <TextInput aria-label={label} list={key==='job'?'known-jobs':key==='route'?'known-routes':undefined} type={type} required={key!=='notes'} min={type==='number'?1:undefined} max={type==='number'?1000000000:undefined} maxLength={160} value={setup[key]} onChange={e=>change(e.target.value)}/>}
    </Field>
  }
  const totals={ok:0,material:0,machineReject:0,rework:0}
  for(const r of session?.reviews || []) for(const k of quantities)totals[k]+=r[k]
  const gross=Object.values(totals).reduce((a,b)=>a+b,0)
  const summary=session?{'Machine number':session.machine,'Job order':session.setup.job,'Route card':session.setup.route,'Target quantity':session.setup.target,'Total produced':gross,'Total OK':totals.ok,'Material rejection':totals.material,'Machine rejection':totals.machineReject,'Rework':totals.rework,'Remaining target':'Pending target basis','Production progress':'Pending target basis','Running from':session.setup.from,'Running to':session.setup.to,'Last review':session.reviews.length?stamp(session.reviews.at(-1)!.at):'First review','Current review':stamp(+now)}:{}
  const selected=MODULES.find(m=>m.id===module)
  const entry = screen==='setup' || screen==='review'
  const context = screen==='review' && session ? session.setup : setup
  const back = <Button type="button" icon={<ArrowLeft size={17}/>} disabled={busy} onClick={()=>perform(landing)}>Back to machines</Button>
  const signOut=()=>perform(async()=>{await api('logout',{});user(null);show(null);choose('');popup('');setSaved(false);page('login')})
  if(screen==='login')return <Login onLogin={async pin=>{user(await api('login',{pin}));page('date')}}/>
  if(screen==='date'&&employee)return <div className='session-confirm'><Header employee={employee} menu='Production date and time' onSignOut={signOut}/><SessionConfirmation employee={employee} onSignOut={signOut} onContinue={(day,time)=>{date(day+'T'+time);perform(location.pathname.includes('quality-inspections')?openQuality:landing)}}/>{message&&<p role='alert' className='fixed bottom-4 left-4 rounded-lg bg-surface p-3'>{message}</p>}</div>
  return <div className={entry?'production tablet-entry industrial-background':'production industrial-background'}>
    {employee&&<div className="operator-header"><Header employee={employee} menu={screen==='setup'?'Production entry':screen==='review'?'Production review':screen==='quality'?'Quality inspections':'Production applications'} onSignOut={signOut}/></div>}
    <motion.main key={screen} aria-busy={busy} variants={screenVariants} custom={{dir:1,reduce:reduceMotion}} initial='enter' animate='center'>
    {screen==='loading'&&<p>Loading employee session…</p>}
    {screen==='machines'&&<section className="launcher"><h1>What are you producing today?</h1><div className="types">{MODULES.map(m=><button aria-pressed={module===m.id} key={m.id} onClick={()=>choose(m.id)}>{m.name}</button>)}</div>
      {selected&&<><h2>Select a machine</h2><div className="machines">{machines.filter(m=>m.module===module).map(m=><button key={m.id} aria-pressed={selectedMachine===m.id} disabled={busy||(!m.running&&m.status==='unavailable')} onClick={()=>openMachine(m)}><strong>{m.id}</strong><small data-state={m.running?'running':m.status}>{m.running?'Running':m.status==='plan'?'Plan assigned':m.status==='available'?'Available':'Unavailable'}{m.note?' · '+m.note:''}</small></button>)}</div></>}
      <button className="inspection" onClick={()=>perform(openQuality)}>Quality inspections</button></section>}
    {screen==='quality'&&<><button onClick={()=>perform(landing)}>Back to production</button></>}
    {entry&&<InfoStrip items={[
      {label:'Company',value:COMPANY,grow:true},
      {label:'Employee',value:employee?.name,sub:employee?.designation},
      {label:'Production menu',value:selected?.short},
      {label:'Date',value:context.date},{label:'Team',value:screen==='setup'?field('team','Team','text',TEAMS):context.team},
      {label:'Shift',value:screen==='setup'?field('shift','Shift','text',SHIFTS.map(s=>s.id)):context.shift,sub:shiftTiming(context.shift)},{label:'Machine No.',value:context.machine}
    ]}/>}
    {screen==='setup'&&<form className="entry-form" onSubmit={e=>{
      e.preventDefault()
      perform(async()=>{show(await api('start',{...setup,target:Number(setup.target),routeQty:Number(setup.routeQty)}));resetReview();page('review')})
    }}>
      <datalist id="known-jobs">{[...new Set(jobs.map(j=>j.job))].map(j=><option key={j} value={j}/>)}</datalist>
      <datalist id="known-routes">{[...new Set(jobs.filter(j=>!setup.job||j.job===setup.job).map(j=>j.route))].map(route=><option key={route} value={route}/>)}</datalist>
      <div className="entry-columns"><div className="entry-stack">
        <Section title="Job & manufacturing information" aside={PLANS[setup.machine]?.planNo} bodyClassName="job-fields">
          {field('job','Job order / WO. No.')}{field('customer','Customer name')}
          <fieldset className="route-group" aria-label="Route card with quantity">{field('route','Route card')}{field('routeQty','Quantity','number')}</fieldset>
          {field('batch','Batch / lot number')}{field('revision','Drawing rev. number')}{field('program','Program number')}
          {PLANS[setup.machine]?<Field label="Component No."><ReadOnlyValue value={setup.componentNo}/></Field>:field('componentNo','Component No.','text',['',...COMPONENTS[module as ModuleId].map(c=>c.componentNo)])}
          {PLANS[setup.machine]?<Field label="Operation"><ReadOnlyValue value={setup.operation}/></Field>:field('operation','Operation','text',['',...(COMPONENTS[module as ModuleId].find(c=>c.componentNo===setup.componentNo)?.operations||[])])}
          {field('notes','Remarks')}
        </Section>
        <Section title="Time details" bodyClassName="entry-fields">
          {field('from','Running from','time')}{field('to','Running to','time')}
          <Field label="Production duration"><ReadOnlyValue value={formatDuration(minutesBetween(setup.from,setup.to))}/></Field>
        </Section>
      </div><div className="entry-stack">
        <Section title="Production quantity">{field('target','Target quantity','number')}</Section>
        <NumericKeypad inline label="Target quantity" value={setup.target} max={1000000000} disabled={busy} onChange={target=>edit(s=>({...s,target}))}/>
      </div></div>
      <FixedActionBar left={<>{back}<Button type="button" disabled={busy} onClick={()=>edit(initialSetup.current)}>Clear entry</Button></>} right={<Button type="submit" variant="primary" loading={busy}>Start Production</Button>}/>
    </form>}
    {screen==='review'&&session&&<form className="entry-form" onSubmit={e=>{
      e.preventDefault()
      perform(async()=>{
        const counts=Object.fromEntries(quantities.map(k=>[k,Number(review[k])]))
        show(await api('review',{...review,...counts,id:session.id,request:request.current}))
        resetReview();say('Review saved. Production is running.')
      })
    }}>
      <div className="entry-columns"><div className="entry-stack">
        <Section title="Production summary" aside={<button type="button" onClick={()=>popup("details")}>Job details</button>}><Facts items={summary}/></Section>
        <Section title="Remarks" className="grow"><textarea aria-label="Remarks" maxLength={2000} value={review.remarks} onChange={e=>setReview({...review,remarks:e.target.value})}/></Section>
      </div><div className="entry-stack">
        <Section title="Production quantity" bodyClassName="schedule-fields">
          {quantities.map(k=><label key={k} className={quantityKey===k?'active-quantity':''}>{quantityLabels[k]}<input type="number" inputMode="numeric" min="0" max="1000000000" placeholder="0" value={review[k]} onFocus={()=>selectQuantity(k)} onChange={e=>setReview({...review,[k]:e.target.value})}/></label>)}
          <small className="wide">Enter new pieces only. Count each piece once.</small>
        </Section>
        <NumericKeypad inline label={quantityLabels[quantityKey]} value={review[quantityKey]} max={1000000000} disabled={busy} onChange={v=>setReview(r=>({...r,[quantityKey]:v}))}/>
      </div></div>
      <FixedActionBar left={<>{back}<Button type="button" onClick={()=>popup('history')}>Review history ({session.reviews.length})</Button></>}
        note={'Total reviewed · '+quantities.reduce((n,k)=>n+Number(review[k]),0)+' PCS'}
        right={<><Button type="button" disabled={busy||!session.reviews.length||quantities.some(k=>Number(review[k])>0)||!!review.remarks} onClick={()=>perform(async()=>{show(await api('session/'+session.id));popup('complete')})}>Complete Production</Button><Button type="submit" variant="primary" loading={busy}>Save &amp; Continue Production</Button></>}/>
    </form>}
    {message&&<p role="status">{message}</p>}</motion.main>
    {screen==='quality'&&<div className="legacy"><QualityInspectionList state={inspectionMode} records={inspections} activeEntryNo={activeEntry}
      onClearInspection={id=>{setActiveEntry(id);setInspectionMode('inspection')}}
      onViewInspection={id=>{setActiveEntry(id);setInspectionMode('view')}}
      onSaveInspection={saveInspection} onCloseModal={()=>setInspectionMode('default')}/></div>}
    <ProductionSuccessModal open={saved} record={inspections.find(r=>r.entryNo===activeEntry)} onLater={()=>setSaved(false)} onClear={()=>{setSaved(false);setInspectionMode('inspection');page('quality')}}/>
    <dialog ref={panel} onCancel={()=>popup('')}><div className="title"><h2>{dialog==='details'?'Job details':dialog==='history'?'Review history':'Complete production?'}</h2><button onClick={()=>popup('')}>Close</button></div>{session&&(dialog==='details'?<Facts items={{'Job order':context.job,'Customer':context.customer,'Route card':context.route,'Route quantity':context.routeQty,'Batch / lot':context.batch,'Drawing revision':context.revision,'Program':context.program,'Component No.':context.componentNo,'Operation':context.operation,'Setup remarks':context.notes}}/>:dialog==='history'?<div className="history">{!session.reviews.length&&<p>No reviews recorded.</p>}{session.reviews.slice().reverse().map(r=><article key={r.id}><strong>{stamp(r.at)} · {r.employee}</strong><Facts items={{'OK':r.ok,'Mat. rej.':r.material,'Mac. rej.':r.machineReject,'Rework':r.rework,'Total':r.total}}/>{r.remarks&&<p>{r.remarks}</p>}</article>)}</div>:<><Facts items={{'Target quantity':session.setup.target,'Total produced':gross,'Total OK':totals.ok,'Material rejection':totals.material,'Machine rejection':totals.machineReject,'Total rework':totals.rework,'Target achievement':'Awaiting target definition','Actual duration':duration(Math.max(0,Math.floor((+now-session.started)/60000)))}}/><button className="primary" disabled={busy} onClick={()=>perform(async()=>{try{await api('complete',{id:session.id,version:session.reviews.length})}finally{popup('')}setInspections(await api('inspections'));setActiveEntry('PE-S'+String(session.id).padStart(6,'0'));await landing();setSaved(true)})}>Confirm completion</button></>)}</dialog>
    </div>
}







