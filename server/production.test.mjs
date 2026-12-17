import {plan} from '../src/quality-inspections/checks.mjs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createServer} from 'node:http'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import * as catalog from '../src/shared/data/mock.ts'
import {productionApi} from './production.mjs'

if(process.env.PRODUCTION_TEST_CHILD==='1'){
  const middleware=productionApi(catalog)
  const server=createServer((req,res)=>middleware(req,res,()=>res.end()))
  server.listen(0,'127.0.0.1',()=>process.send(server.address().port))
} else test('active sessions and individual reviews survive a server restart',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'anims-production-'))
  let child, port, cookie
  async function start(){
    child=spawn(process.execPath,[import.meta.filename],{stdio:['ignore','ignore','inherit','ipc'],env:{...process.env,PRODUCTION_TEST_CHILD:'1',PRODUCTION_DATA_DIR:directory,PRODUCTION_INITIAL_PIN:'3951'}})
    ;[port]=await once(child,'message')
  }
  async function stop(){const exit=once(child,'exit');child.kill();await exit}
  async function api(action,body,status=200){
    const response=await fetch('http://127.0.0.1:'+port+'/api/production/'+action,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Cookie:cookie||''},body:body?JSON.stringify(body):undefined})
    assert.equal(response.status,status)
    if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
    return response.json()
  }
  try{
    await start()
    await api('login',{pin:'0000'},401)
    await api('login',{pin:'3951'})
    const setup={componentNo:'AX-2207',operation:'OP-10 Turning',machine:'CNC-02',date:'2026-12-12',team:'Team 1',shift:'A',job:'WO-1',route:'R1',customer:'Example',batch:'B1',program:'P1',revision:'A',routeQty:1000,target:1000,from:'22:00',to:'06:00'}
    const {id}=await api('start',setup)
    await api('start',setup,409)
    const review={id,ok:120,machineReject:30,material:30,rework:20,remarks:'',request:crypto.randomUUID()}
    await Promise.all([api('review',review),api('review',review)])
    await api('logout',{})
    await api('machines',undefined,401)
    await stop()
    await start()
    await api('login',{pin:'3951'})
    assert.equal((await api('machines')).find(m=>m.id===setup.machine).running,id)
    assert.equal((await api('jobs'))[0].quantity,1000)
    const resumed=await api('session/'+id)
    assert.equal(resumed.reviews.length,1)
    assert.equal(resumed.reviews[0].total,200)
    await api('review',{...review,request:crypto.randomUUID()})
    await api('complete',{id,version:1},409)
    const completed=await api('complete',{id,version:2})
    assert.ok(completed.ended)
    const entry=(await api('inspections')).find(r=>r.entryNo==='PE-S'+String(id).padStart(6,'0'))
    assert.equal(entry.qty,400)
    const rows=plan(entry).map(p=>({method:p.method,value:String(p.value),result:'OK'}))
    const item={entryNo:entry.entryNo,version:0,pieces:{1:rows}}
    await api('inspect',{items:[item],bulk:true},400)
    assert.equal((await api('inspect',{items:[item]}))[0].status,'partial')
    await api('inspect',{items:[item]},409)
    const finalQuality={bulk:true,items:[{...item,version:1,pieces:Object.fromEntries(Array.from({length:400},(_,i)=>[i+1,rows]))}]}
    await api('inspect',{items:[item,item]},400)
    await api('inspect',{bulk:true,items:[...finalQuality.items,{entryNo:'missing'}]},404)
    const different=catalog.SEED_RECORDS.find(r=>r.status==='pending'&&r.componentNo!==entry.componentNo)
    const otherChecks=plan(different).map(p=>({method:p.method,value:String(p.value),result:'OK'}))
    const mixed={entryNo:different.entryNo,version:0,pieces:Object.fromEntries(Array.from({length:different.qty},(_,i)=>[i+1,otherChecks]))}
    await api('inspect',{bulk:true,items:[...finalQuality.items,mixed]},400)
    const another=catalog.SEED_RECORDS.find(r=>r.status==='pending'&&r.componentNo===entry.componentNo)
    const checks=plan(another).map(p=>({method:p.method,value:String(p.value),result:'OK'}))
    finalQuality.items.push({entryNo:another.entryNo,version:0,pieces:Object.fromEntries(Array.from({length:another.qty},(_,i)=>[i+1,checks]))})
    const cleared=await api('inspect',finalQuality)
    assert.deepEqual(cleared.map(r=>r.status),['cleared','cleared'])
    assert.equal(cleared[0].details.routeCard,setup.route)
    assert.equal(cleared[0].details.routeQty,String(setup.routeQty))
    await api('inspect',finalQuality,409)
    assert.equal((await api('session/'+id)).reviews.reduce((n,r)=>n+r.total,0),400)
    assert.equal(completed.reviews.length,2)
    await api('review',{...review,request:crypto.randomUUID()},409)
    assert.equal((await api('machines')).find(m=>m.id===setup.machine).running,null)
  }finally{if(child&&child.exitCode===null&&!child.killed)await stop()}
})

