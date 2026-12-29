import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {request} from 'node:http'
import {previewServer} from './kai-preview.mjs'
import config from '../../../kai/config.js'

test('one shared model and reviewer for Ureb, with no provider or credential exposure',async t=>{
  const old=process.env.UREB_AYSEL_TOKEN
  process.env.UREB_AYSEL_TOKEN='test-editor-only'
  t.after(()=>{if(old===undefined)delete process.env.UREB_AYSEL_TOKEN;else process.env.UREB_AYSEL_TOKEN=old})
  const calls=[],logs=[]
  let denied=false
  const client={messages:{create:async req=>{
    calls.push(req)
    if(req.output_config?.format?.schema.properties.verdict)return {stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({verdict:denied?'block':'ok',reasons:denied?['security']:[]})}]}
    if(!req.tools&&JSON.parse(req.messages[0].content).copy){
      const rows=JSON.parse(req.messages[0].content).copy
      if(rows.some(row=>row[3]==='incomplete'))rows.splice(3,1)
      const values=rows.reverse().map(([id,,,text])=>({id,text}))
      return {stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({values})}]}
    }
    if(!req.tools)return {stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({industry:'restaurant',template:'ocaq'})}]}
    return {stop_reason:'tool_use',content:[{type:'tool_use',name:'open_tool',input:{action:'templates'}}]}
  }}}
  const server=previewServer(client,r=>logs.push(r),true)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const send=(token='test-editor-only',origin='https://ureb.com',question='No, what else?',scope='restaurant',copy,inputMode)=>new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/aysel/editor',method:'POST',
      headers:{host:'127.0.0.1:8043',origin,authorization:'Bearer '+token,'content-type':'application/json'}
    },res=>{
      const chunks=[]
      res.on('data',chunk=>chunks.push(chunk))
      res.on('end',()=>resolve({code:res.statusCode,body:JSON.parse(Buffer.concat(chunks).toString())}))
    })
    req.on('error',reject)
    req.end(JSON.stringify({scope,locale:'en',caller:'a'.repeat(64),rules:'Use the active catalogue.',
      context:{question,copy,planned:scope==='content',inputMode,history:['My cafe at example.az in 2026, password=sampleValue','Çinar'],alternatives:['Ocaq']},
      tools:['content','create'].includes(scope)?[]:[{name:'ask',description:'Clarify',input_schema:{type:'object'}},{name:'open_tool',description:'Show choices',input_schema:{type:'object'}}]}))
  })
  assert.equal((await send('wrong')).code,403)
  assert.equal((await send('test-editor-only','https://example.org')).code,403)
  assert.equal(calls.length,0)
  const result=await send()
  assert.equal(result.code,200)
  assert.equal(result.body.call.arguments.action,'templates')
  assert.equal(calls[0].model,config.sales.model)
  assert.equal(calls[1].model,config.sales.security?.model||config.sales.model)
  for(const call of calls){
    assert.doesNotMatch(JSON.stringify(call),/sampleValue/)
    assert.match(JSON.stringify(call),/example.az in 2026/)
    assert.match(JSON.stringify(call),/Ocaq/)
  }
  assert.doesNotMatch(calls[0].system,/transcribed from speech/)
  const index=calls.length
  assert.equal((await send(undefined,undefined,'Remove all English. Keep every heading in English unless', 'restaurant',undefined,'voice')).code,200)
  assert.match(calls[index].system,/transcribed from speech/)
  assert.match(calls[index].system,/missing negation/)
  assert.match(calls[index].system,/ask tool/)
  assert.equal((await send(undefined,undefined,'x'.repeat(4000))).code,200)
  const creation=await send(undefined,undefined,'A small cafe by the sea','create')
  assert.equal(creation.body.result.template,'ocaq')
  assert.equal(calls.at(-2).model,config.sales.model)
  const copy=Array.from({length:107},(_,i)=>[1,'text','item '+i])
  const before=calls.length
  const content=await send(undefined,undefined,'Translate all pages','content',copy)
  assert.equal(content.code,200)
  assert.deepEqual(content.body.result.values,copy.map(row=>row[2]))
  assert.equal(calls.length-before,2)
  assert.ok(calls.at(-1).output_config.format.schema.properties.verdict)
  copy[48][2]='incomplete'
  const incomplete=await send(undefined,undefined,'Translate all pages','content',copy)
  assert.equal(incomplete.code,503)
  assert.equal(incomplete.body.result,undefined)
  assert.equal(incomplete.body.requestId,logs.at(-1).requestId)
  assert.equal(incomplete.body.reason,'incomplete_rows')
  assert.equal(incomplete.body.failedBatch,1)
  assert.equal(incomplete.body.batchStage,'editor_draft')
  assert.equal(logs.at(-1).failedBatch,1)
  assert.equal(logs.at(-1).batches[0].receivedRows,106)
  assert.equal(logs.at(-1).batches[0].attempt,1)
  assert.equal(logs.at(-1).batches[0].stage,'editor_draft')
  assert.equal(typeof logs.at(-1).batches[0].ms,'number')
  assert.equal(logs.at(-2).batches[0].stage,'editor_validated')
  assert.doesNotMatch(JSON.stringify(logs),/Translate all pages|item 24|incomplete"/)
  assert.equal(logs.at(-1).reason,'incomplete_rows')
  denied=true
  const rejected=await send()
  assert.equal(rejected.code,503)
  assert.equal(rejected.body.call,undefined)
  assert.doesNotMatch(JSON.stringify(logs),/sampleValue|example.az/)
})

