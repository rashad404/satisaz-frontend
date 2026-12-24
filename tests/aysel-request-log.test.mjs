import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {previewServer} from '../local-guide/kai-preview.mjs'
import {request} from 'node:http'

test('draft diagnostics correlate the failed stage without recording messages or raw exceptions',async t=>{
  const events=[]
  let stage='draft'
  const client={messages:{create:async body=>{
    if(stage==='draft')throw Object.assign(Error('private-error'),{status:429})
    if(stage==='review'&&body.max_tokens===1200)throw Object.assign(Error('private-error'),{status:503})
    const output=body.max_tokens===1200?{verdict:'ok',reasons:[]}:
      {view:'stay',reply:'private-response',cycle:'none',plan:'none',guide:[]}
    return {stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(output)}]}
  }}}
  const server=previewServer(client,row=>events.push(row))
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const send=(id,question)=>new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/aysel/draft',method:'POST',
      headers:{Host:'127.0.0.1:8013',Origin:'http://127.0.0.1:3001','Content-Type':'application/json','X-Request-ID':id}},
    res=>{res.resume();res.on('end',resolve)})
    req.on('error',reject)
    req.end(JSON.stringify({workspace:'sayt-az',question,language:'en',step:'plans',view:'hosting'}))
  })
  const id=randomUUID()
  await send(id,'private-question')
  assert.equal(events[0]?.requestId,id)
  assert.equal(events[0].stage,'draft')
  assert.equal(events[0].providerStatus,429)
  stage='review'
  await send(randomUUID(),'private-question')
  assert.equal(events[1].stage,'review')
  assert.equal(events[1].providerStatus,503)
  stage='ok'
  await send(randomUUID(),'private-question')
  assert.equal(events[2].status,'ready')
  assert.equal(events[2].action,'stay')
  await send('private-id','private@example.invalid')
  assert.equal(events[3].stage,'complete')
  assert.doesNotMatch(JSON.stringify(events),/private|example.invalid/)
})

test('one shared budget and stable caller budgets, public help when account lookup fails',async t=>{
 const events=[]
 const client={messages:{create:async body=>({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(
   body.max_tokens===1200?{verdict:'ok',reasons:[]}:{view:'stay',plan:'none',reply:'Public help'}
 )}]})}}
 const server=previewServer(client,row=>events.push(row),false,null,null,async()=>{throw Error('offline')})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>server.close())
 const send=key=>new Promise((resolve,reject)=>{
   const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/aysel/draft',method:'POST',
    headers:{Host:'127.0.0.1:8013',Origin:'http://127.0.0.1:3001','Content-Type':'application/json','X-Aysel-Caller':key.repeat(64)}},
    res=>{res.resume();res.on('end',()=>resolve(res.statusCode))})
   req.on('error',reject)
   req.end(JSON.stringify({workspace:'sayt-az',question:'hosting?',ticket:'bad',language:'en'}))
 })
 for(const key of ['a','b'])for(let i=0;i<11;i++)assert.equal(await send(key),i<10?200:429)
 assert.equal(events[0].status,'ready')
 assert.equal(events[0].accountUnavailable,true)
 assert.equal(events[10].reason,'user_limit')
 assert.equal(await send('c'),429)
 assert.equal(events.at(-1).reason,'minute_limit')
})

test('six simultaneous calls per adapter, thirty recordings per rolling minute',async t=>{
 const waits=[]
 let pause=true
 const wait=()=>pause?new Promise(resolve=>waits.push(resolve)):Promise.resolve()
 const client={messages:{create:async body=>{
   if(body.max_tokens!==1200)await wait()
   return {stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(body.max_tokens===1200?
     {verdict:'ok',reasons:[]}:{view:'stay',plan:'none',reply:'Hello'})}]}
 }}}
 const server=previewServer(client,()=>{},false,null,null,undefined,'fixture',
   async()=>{await wait();return Buffer.from('fixture')},async()=>{await wait();return 'test'})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>server.close())
 const send=(action,id)=>new Promise((resolve,reject)=>{
  const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/aysel/'+action,method:'POST',
   headers:{Host:'127.0.0.1:8013',Origin:'http://127.0.0.1:3001','Content-Type':action==='transcribe'?'application/octet-stream':'application/json'}},
   res=>{let raw='';res.on('data',chunk=>raw+=chunk);res.on('end',()=>resolve({status:res.statusCode,id:action==='draft'?JSON.parse(raw).speech:null}))})
  req.on('error',reject)
  req.end(action==='transcribe'?Buffer.alloc(8000,42):JSON.stringify(id?{id}:{workspace:'sayt-az',question:'Hi',language:'en'}))
 })
 let ids=[]
 for(const action of ['draft','speech','transcribe']){
   pause=true
   const pending=Array.from({length:6},(_,i)=>send(action,ids[i]))
   for(let i=0;i<100&&waits.length<6;i++)await new Promise(r=>setTimeout(r,5))
   assert.equal(waits.length,6)
   assert.equal((await send(action)).status,429)
   pause=false
   waits.splice(0).forEach(done=>done())
   const rows=await Promise.all(pending)
   assert.ok(rows.every(r=>r.status===200))
   ids=rows.map(r=>r.id)
 }
 for(let i=6;i<30;i++)assert.equal((await send('transcribe')).status,200)
 assert.equal((await send('transcribe')).status,429)
})
