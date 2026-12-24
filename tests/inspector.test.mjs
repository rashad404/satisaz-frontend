import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {openInspector} from '../local-guide/inspector.mjs'
import {previewServer} from '../local-guide/kai-preview.mjs'
import {request} from 'node:http'

test('adapter preserves the original decision and redacted model input outside diagnostic logs',async t=>{
  const inspector=openInspector(':memory:')
  const chat=randomUUID(),requestId=randomUUID(),diagnostics=[]
  const draft={view:'stay',plan:'none',cycle:'none',reply:'Salam, buyurun.',guide:[],followUp:{text:'Sizə necə kömək edə bilərəm?',delaySeconds:45}}
  const client={messages:{create:async body=>({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(
    body.max_tokens===1200?{verdict:'ok',reasons:[]}:draft)}]})}}
  const server=previewServer(client,row=>diagnostics.push(row),false,null,inspector)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>{server.close();inspector.db.close()})
  const post=(path,data)=>new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/aysel/'+path,method:'POST',
      headers:{Host:'127.0.0.1:8013',Origin:'http://127.0.0.1:3001','Content-Type':'application/json','X-Request-ID':requestId}},
      res=>{res.resume();res.on('end',()=>resolve(res.statusCode))})
    req.on('error',reject)
    req.end(JSON.stringify(data))
  })
  assert.equal(await post('draft',{workspace:'sayt-az',language:'az',chat,question:'salam'}),200)
  assert.equal(await post('outcome',{chat,requestId,event:'typing'}),204)
  const row=inspector.db.prepare('SELECT * FROM turns').get()
  assert.equal(row.outcome,'typing')
  const data=JSON.parse(row.detail)
  assert.equal(data.prompt.question,'salam')
  assert.deepEqual(data.original,draft)
  assert.equal(data.review,'ok')
  assert(!JSON.stringify(diagnostics).includes('salam'))
  await post('outcome',{chat,event:'forget'})
  assert.equal(inspector.db.prepare('SELECT count(*) AS n FROM turns').get().n,0)
})

test('private inspector joins lifecycle events, masks sensitive text, deletes by chat and expires',()=>{
  let time=1000000000
  const inspector=openInspector(':memory:',()=>time)
  const chat=randomUUID(),requestId=randomUUID()
  inspector.record({requestId,status:'ready',ms:55,action:'stay'},chat,{question:'salam',reply:'Salam, buyurun.',followUp:'How can I help?'})
  inspector.event({requestId,chat,event:'displayed'})
  inspector.event({requestId,chat:randomUUID(),event:'typing'})
  const row=inspector.db.prepare('select * from turns').get()
  assert.equal(row.outcome,'displayed')
  const other=randomUUID()
  inspector.record({requestId:other,status:'ready'},chat,{question:'salam',followUp:'Anything else?'})
  inspector.event({requestId:other,chat,event:'background'})
  inspector.event({requestId:other,chat,event:'displayed'})
  assert.equal(inspector.db.prepare('SELECT outcome FROM turns WHERE id=?').get(other).outcome,'background')
  inspector.event({requestId:other,chat,event:'dismissed'})
  assert.equal(inspector.db.prepare('SELECT outcome FROM turns WHERE id=?').get(other).outcome,'dismissed')
  assert.match(row.detail,/buyurun/)
  inspector.record({requestId:randomUUID(),status:'local'},chat,{question:'junk@example.invalid',reply:'password: samplevalue'})
  assert.doesNotMatch(JSON.stringify(inspector.db.prepare('select * from turns').all()),/junk@example|samplevalue/)
  inspector.event({event:'forget',chat})
  assert.equal(inspector.db.prepare('select count(*) n from turns').get().n,0)
  inspector.record({requestId:randomUUID(),status:'ready'},randomUUID(),{question:'old'})
  time+=8*86400000
  inspector.prune()
  assert.equal(inspector.db.prepare('select count(*) n from turns').get().n,0)
  inspector.db.close()
})

test('public domain text and exact failed field survive diagnostics',async()=>{
 const {inspectionDetail}=await import('../local-guide/inspection-detail.mjs')
 const detail=inspectionDetail({status:'fallback',lookupCopyIssue:'taken_untrusted_link'},{
  question:'sample.az',original:{lookupReplies:{available:'sample.az boşdur',taken:'https://bad.example'}}
 })
 assert.equal(detail.question,'sample.az')
 assert.equal(detail.metrics.lookupCopyIssue,'taken_untrusted_link')
 assert.equal(detail.original.lookupReplies.available,'sample.az boşdur')
 assert.equal(detail.original.lookupReplies.taken,'[redacted]')
})
