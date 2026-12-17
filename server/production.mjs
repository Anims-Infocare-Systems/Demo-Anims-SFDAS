import {validate,summary} from '../src/quality-inspections/checks.mjs'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, createHash, scryptSync, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const hash = value => createHash('sha256').update(value).digest('hex')
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }) }
const count = value => Number.isSafeInteger(value) && value >= 0 && value <= 1000000000
export function productionApi({ MACHINES, EMPLOYEE, TEAMS, SHIFTS, SEED_RECORDS, COMPANY, COMPONENTS, PLANS }) {
  const dir = process.env.PRODUCTION_DATA_DIR || resolve('.production-data')
  mkdirSync(dir, { recursive: true })
  const db = new DatabaseSync(resolve(dir, 'production.sqlite'))
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS employees(id TEXT PRIMARY KEY,name TEXT,designation TEXT,salt TEXT,digest TEXT);
    CREATE TABLE IF NOT EXISTS tokens(token TEXT PRIMARY KEY,employee TEXT REFERENCES employees,expires INTEGER);
    CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY,started INTEGER,tries INTEGER);
    CREATE TABLE IF NOT EXISTS machines(id TEXT PRIMARY KEY,module TEXT,status TEXT,note TEXT);
    CREATE TABLE IF NOT EXISTS jobs(job TEXT PRIMARY KEY,customer TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS routes(job TEXT REFERENCES jobs,route TEXT,quantity INTEGER,revision TEXT,PRIMARY KEY(job,route));
    CREATE TABLE IF NOT EXISTS sessions(id INTEGER PRIMARY KEY,machine TEXT REFERENCES machines,employee TEXT REFERENCES employees,setup TEXT,started INTEGER,ended INTEGER);
    CREATE UNIQUE INDEX IF NOT EXISTS running_machine ON sessions(machine) WHERE ended IS NULL;
    CREATE TABLE IF NOT EXISTS inspection_entries(entryNo TEXT PRIMARY KEY,record TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY,session INTEGER REFERENCES sessions,employee TEXT REFERENCES employees,at INTEGER,ok INTEGER,material INTEGER,machineReject INTEGER,rework INTEGER,remarks TEXT,request TEXT UNIQUE);
  `)
  const first = (sql,...args) => db.prepare(sql).get(...args)
  const rows = (sql,...args) => db.prepare(sql).all(...args)
  const run = (sql,...args) => db.prepare(sql).run(...args)
  for (const m of MACHINES) run('INSERT OR IGNORE INTO machines VALUES(?,?,?,?)',m.id,m.module,m.status,m.note || '')
  for (const record of [...(SEED_RECORDS || [])].reverse()) run('INSERT OR IGNORE INTO inspection_entries VALUES(?,?)',record.entryNo,JSON.stringify(record))
  const inspectionRecord = row => {
    const record = JSON.parse(row.record)
    // Older entries saved the Routecard fields only in the production session.
    if (!record.details?.routeQty && /^PE-S[0-9]+$/.test(record.entryNo)) {
      const session = first('SELECT setup FROM sessions WHERE id=?', Number(record.entryNo.slice(4)))
      if (session) {
        const {route,routeQty,batch,revision} = JSON.parse(session.setup)
        record.details = {routeCard:route,routeQty:String(routeQty),batch,drawingRev:revision}
      }
    }
    return record
  }
  const pin = process.env.PRODUCTION_INITIAL_PIN
  const demo = !pin && process.env.NODE_ENV !== 'production' && !first('SELECT id FROM employees WHERE digest IS NOT NULL')
  if (demo) run('INSERT OR IGNORE INTO employees VALUES(?,?,?,NULL,NULL)', 'demo-operator', 'Demo Operator', EMPLOYEE.designation)
  if (pin && !first('SELECT id FROM employees WHERE digest IS NOT NULL')) {
    if (!/^\d{4}$/.test(pin)) throw Error('PRODUCTION_INITIAL_PIN must contain four digits')
    const salt = randomBytes(16).toString('hex')
    run('INSERT INTO employees VALUES(?,?,?,?,?)',EMPLOYEE.id,EMPLOYEE.name,EMPLOYEE.designation,salt,scryptSync(pin,salt,32).toString('hex'))
  }
  function session(id) {
    const s = first('SELECT * FROM sessions WHERE id=?',id)
    if (!s) fail('Session could not be found.',404)
    return {...s,setup:JSON.parse(s.setup),reviews:rows('SELECT session,(SELECT machine FROM sessions WHERE sessions.id=reviews.session) AS machine,id,employee,at,ok,material,machineReject,rework,remarks,(ok+material+machineReject+rework) AS total FROM reviews WHERE session=? ORDER BY id',id)}
  }
  return async (req,res,next) => {
    const path = req.url?.split('?')[0]
    if (!path?.startsWith('/api/production/')) return next()
    const action = path.slice('/api/production/'.length)
    const send = data => {res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))}
    res.setHeader('Cache-Control','no-store')
    let transaction = false
    try {
      const post = req.method === 'POST'
      if (!(post || req.method === 'GET')) fail('Unsupported method.',405)
      let b = {}
      if (post) {
        if (req.headers['content-type'] !== 'application/json' || (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)) fail('Invalid request.',403)
        let raw = ''
        for await (const chunk of req) {raw += chunk; if (raw.length > (action==='inspect'? 16000000:12000)) fail('Request too large.',413)}
        try {b = JSON.parse(raw)} catch {fail('Invalid JSON.')}
      }
      const token = hash(req.headers.cookie?.match(/(?:^|; )production=([a-f0-9]{64})/)?.[1] || '')
      const now = Date.now()
      if (action === 'login' && post) {
        const ip = req.socket.remoteAddress || 'local'
        run('DELETE FROM attempts WHERE started<?',now-300000)
        if ((first('SELECT tries FROM attempts WHERE ip=?',ip)?.tries || 0)>=5) fail('Too many attempts. Try again in five minutes.',429)
        if (!first('SELECT id FROM employees')) fail('An administrator must provision an employee PIN.',503)
        const validPin = typeof b.pin === 'string' && /^\d{4}$/.test(b.pin)
        const e = validPin && (demo ? first('SELECT * FROM employees WHERE id=?','demo-operator') : rows('SELECT * FROM employees WHERE digest IS NOT NULL').find(e=>timingSafeEqual(scryptSync(b.pin,e.salt,32),Buffer.from(e.digest,'hex'))))
        if (!e) {run('INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET tries=tries+1',ip,now);fail('Incorrect employee PIN.',401)}
        run('DELETE FROM attempts WHERE ip=?',ip)
        const secret = randomBytes(32).toString('hex')
        run('DELETE FROM tokens WHERE expires<=? OR token=?',now,token)
        run('INSERT INTO tokens VALUES(?,?,?)',hash(secret),e.id,now+8*3600000)
        res.setHeader('Set-Cookie',`production=${secret}; Path=/; HttpOnly; SameSite=Strict${req.socket.encrypted || process.env.NODE_ENV==='production' ? '; Secure':''}`)
        return send({id:e.id,name:e.name,designation:e.designation,company:COMPANY})
      }
      const e = first('SELECT e.id,name,designation FROM employees e JOIN tokens t ON t.employee=e.id WHERE token=? AND expires>?',token,now)
      if (action==='identity' && !post) return send(e && (demo || e.id !== 'demo-operator') ? {...e,company:COMPANY} : null)
      if (!e || (!demo && e.id === 'demo-operator')) fail('Sign in again to continue.',401)
      if (action==='logout' && post) {run('DELETE FROM tokens WHERE token=?',token);return send({})}
      if (action==='inspections' && !post) return send(rows('SELECT record FROM inspection_entries ORDER BY rowid DESC').map(inspectionRecord))
      if (action==='inspect' && post) {
        db.exec('BEGIN IMMEDIATE');transaction=true
        const items=b.items
        if(!Array.isArray(items)||!items.length||items.some(i=>typeof i?.entryNo!=='string')||new Set(items.map(i=>i.entryNo)).size!==items.length)fail('Choose distinct production entries.')
        let partNumber
        const updated=items.map((item,index)=>{
          const row=first('SELECT record FROM inspection_entries WHERE entryNo=?',item.entryNo)
          if(!row) fail('Production entry not found.',404)
          const record=inspectionRecord(row)
          if(index===0) partNumber=record.componentNo
          else if(record.componentNo!==partNumber) fail('Select Routecards for the same part number.')
          if(record.status==='cleared'||(record.inspection?.version??0)!==item.version)fail('Inspection changed. Reopen Quality to refresh.',409)
          const error=validate(record,item.pieces,b.bulk||items.length>1)
          if(error)fail(error)
          const counts=summary(record,item.pieces)
          record.status=counts.total===record.qty?'cleared':'partial'
          record.inspection={...counts,pieces:item.pieces,version:item.version+1,remarks:'',inspectedBy:e.name,inspectedAt:new Date(now).toISOString()}
          run('UPDATE inspection_entries SET record=? WHERE entryNo=?',JSON.stringify(record),item.entryNo)
          return record
        })
        db.exec('COMMIT');transaction=false;return send(updated)
      }
      if (action==='jobs' && !post) return send(rows('SELECT jobs.job,customer,route,quantity,revision FROM jobs JOIN routes USING(job) ORDER BY jobs.job,route'))
      if (action==='machines' && !post) return send(rows('SELECT m.*,s.id AS running FROM machines m LEFT JOIN sessions s ON m.id=s.machine AND s.ended IS NULL ORDER BY m.rowid'))
      if (/^session\/\d+$/.test(action) && !post) return send(session(Number(action.split('/')[1])))
      if (!post) fail('Unknown request.',404)
      db.exec('BEGIN IMMEDIATE');transaction=true
      let id = b.id
      if (action==='start') {
        const m = first('SELECT * FROM machines WHERE id=?',b.machine)
        if (!m || m.status==='unavailable') fail('Machine unavailable.')
        if (first('SELECT id FROM sessions WHERE machine=? AND ended IS NULL',m.id)) fail('This machine is already running. Select it again.',409)
        const component=COMPONENTS[m.module].find(c=>c.componentNo===b.componentNo)
        const plan=PLANS[m.id]
        if(!component?.operations.includes(b.operation) || (plan && (plan.componentNo!==b.componentNo || plan.operation!==b.operation)))fail('Select a valid component and operation for this machine.')
        b.componentName=component.componentName
        for (const key of ['job','customer','route','batch','revision','program']) if (typeof b[key]!=='string' || !b[key].trim() || b[key].length>160) fail('Check the job and manufacturing fields.')
        if (!TEAMS.includes(b.team) || !SHIFTS.some(s=>s.id===b.shift) || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) || ![b.from,b.to].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) || b.from===b.to || ![b.target,b.routeQty].every(v=>count(v)&&v>0)) fail('Check the schedule and quantities.')
        run('INSERT INTO jobs VALUES(?,?) ON CONFLICT(job) DO UPDATE SET customer=excluded.customer',b.job,b.customer)
        run('INSERT INTO routes VALUES(?,?,?,?) ON CONFLICT(job,route) DO UPDATE SET quantity=excluded.quantity,revision=excluded.revision',b.job,b.route,b.routeQty,b.revision)
        id=Number(run('INSERT INTO sessions(machine,employee,setup,started) VALUES(?,?,?,?)',m.id,e.id,JSON.stringify(b),now).lastInsertRowid)
      } else if (action==='review' || action==='complete') {
        if (!Number.isSafeInteger(id)) fail('Invalid session.')
        const existing=session(id)
        if (existing.ended) fail('Production has already been completed.',409)
        if (action==='complete') {
          if (existing.reviews.length!==b.version) fail('Review history changed. Refresh the summary before completing.',409)
          const setup=existing.setup
          const entryNo='PE-S'+String(id).padStart(6,'0')
          const operator=first('SELECT id,name,designation FROM employees WHERE id=?',existing.employee)
          const record={entryNo,details:{routeCard:setup.route,routeQty:String(setup.routeQty),batch:setup.batch,drawingRev:setup.revision},module:first('SELECT module FROM machines WHERE id=?',existing.machine).module,machine:existing.machine,date:setup.date,shift:setup.shift,team:setup.team,componentNo:setup.componentNo||'',componentName:setup.componentName||'',operation:setup.operation||'',startTime:setup.from,endTime:setup.to,qty:existing.reviews.reduce((n,r)=>n+r.total,0),remarks:setup.notes||'',employee:operator,status:'pending'}
          run('INSERT INTO inspection_entries VALUES(?,?)',entryNo,JSON.stringify(record))
          run('UPDATE sessions SET ended=? WHERE id=?',now,id)
        } else {
          const quantities=[b.ok,b.material,b.machineReject,b.rework]
          if (!quantities.every(count) || !quantities.some(Boolean) || typeof b.remarks!=='string' || b.remarks.length>2000 || !/^[a-zA-Z0-9-]{16,80}$/.test(b.request)) fail('Check the review quantities and remarks.')
          const retry=first('SELECT * FROM reviews WHERE request=?',b.request)
          if (retry && (retry.session!==id || retry.employee!==e.id || ['ok','material','machineReject','rework','remarks'].some(k=>retry[k]!==b[k]))) fail('This submission has already been used.',409)
          if (!retry) run('INSERT INTO reviews(session,employee,at,ok,material,machineReject,rework,remarks,request) VALUES(?,?,?,?,?,?,?,?,?)',id,e.id,now,...quantities,b.remarks,b.request)
        }
      } else fail('Unknown request.',404)
      const result=session(id)
      db.exec('COMMIT');transaction=false;send(result)
    } catch(err) {
      if(transaction) db.exec('ROLLBACK')
      res.statusCode=err.status || 500
      send({error:err.status ? err.message : 'Production storage is unavailable.'})
    }
  }
}





