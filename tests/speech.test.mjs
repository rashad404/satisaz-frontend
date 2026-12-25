import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {speechQueue,synthesize,spokenReply} from '../local-guide/speech.mjs'
test('configured v4 voice is confined to Azerbaijani and never used for other languages',async()=>{
  const env={ELEVENLABS_API_KEY:'test',ELEVENLABS_VOICE_ID_AZ:'fixturevoice'}
  const signal=new AbortController().signal
  const speak=async item=>Buffer.from(item.language)
  let calls=0
  const send=async(url,options)=>{
    calls++
    assert.equal(url,'https://api.elevenlabs.io/v1/text-to-dialogue')
    assert.deepEqual(JSON.parse(options.body),{model_id:'eleven_v4',language_code:'az',inputs:[{voice_id:'fixturevoice',text:'Salam!'}]})
    return new Response('ID3'+'a'.repeat(1200),{headers:{'Content-Type':'audio/mpeg'}})
  }
  for(const language of ['az','en','ru']){
    const result=await spokenReply({text:'Salam!',language},'fixture',signal,speak,env,send)
    assert.equal(result.type,language==='az'?'audio/mpeg':'audio/wav')
  }
  assert.equal(calls,1)
  await assert.rejects(spokenReply({text:'Salam!',language:'az'},'fixture',signal,speak,env,async()=>new Response('',{status:429})))
})
test('a lookup speaks only a recognized result in its conversation language',()=>{
  const q=speechQueue()
  const az=q.lookup('az')
  const variants={available:'Əla, domen boşdur! Qeydiyyata keçək?',taken:'Bu ad tutulub.',unconfirmed:'Dəqiq cavab gəlmədi.'}
  for(const status of ['available','taken','limited','captcha','failed','unknown']){
    assert.equal(q.take(q.lookup('az',variants),status).text,variants[status]||variants.unconfirmed)
  }
  assert.deepEqual(q.take(az,'available'),{language:'az',text:'Domen boşdur.'})
  assert.equal(q.take(az,'taken'),undefined)
  assert.equal(q.take(q.lookup('az'),'taken').text,'Domen artıq qeydiyyatdadır.')
  assert.equal(q.take(q.lookup('en'),'available').text,'Domain available.')
  assert.equal(q.take(q.lookup('ru'),'say something else'),undefined)
  assert.equal(q.take(q.lookup('az'),'unknown').text.includes('boşdur'),false)
})

test('only accepted public replies can be spoken, once, with expiry and no new chat input',()=>{
  let now=0
  const queue=speechQueue(()=>now)
  const id=queue.issue('Salam, buyurun.','az')
  assert.deepEqual(queue.take(id),{text:'Salam, buyurun.',language:'az'})
  assert.equal(queue.take(id),undefined)
  const greeting='Salam, [addressName]. Buyurun, sizi dinləyirəm.'
  assert.equal(queue.take(queue.issue(greeting,'az',[],'Rəşad')).text,'Salam, Rəşad. Buyurun, sizi dinləyirəm.')
  assert.equal(queue.take(queue.issue('Salam, [addressName] xanım.','az',[],'Günel')).text,'Salam, Günel xanım.')
  assert.equal(queue.issue(greeting,'az'),undefined)
  assert.equal(queue.take(queue.issue('İllik qiymət [p1].','az',[10,120])).text,'İllik qiymət 120 manat.')
  assert.equal(queue.take(queue.issue('Məsələn, brendiniz.az.','az')).text,'Məsələn, brendiniz nöqtə az.')
  assert.equal(queue.take(queue.issue('Qiymət 12.50 manatdır.','az')).text,'Qiymət 12.50 manatdır.')
  assert.equal(queue.issue('Price [p0]','en',['arbitrary text']),undefined)
  for(const text of ['','[balance]','customer@example.com','0501234567'])
    assert.equal(queue.issue(text,'az'),undefined)
  const late=queue.issue('Hello','en')
  now=1200000
  assert.equal(queue.take(late),undefined)
})
test('Realtime uses the configured voice and returns playable PCM WAV only for completed speech',async()=>{
  const socket=new EventEmitter(),sent=[]
  socket.send=raw=>sent.push(JSON.parse(raw))
  socket.close=()=>{}
  const audio=synthesize({text:'Salam',language:'az'},'test-only',new AbortController().signal,()=>socket)
  const emit=data=>socket.emit('message',Buffer.from(JSON.stringify(data)))
  socket.emit('open')
  emit({type:'session.created'})
  emit({type:'session.updated'})
  assert.equal(sent[0].session.audio.output.voice,'marin')
  assert.equal(sent[1].item.content[0].text,'Salam')
  assert.equal(sent[2].type,'response.create')
  emit({type:'response.output_audio.delta',delta:'AQACAA=='})
  emit({type:'response.done',response:{status:'completed'}})
  const wav=await audio
  assert.equal(wav.toString('ascii',0,4),'RIFF')
  assert.equal(wav.readUInt32LE(24),24000)
  assert.equal(wav.length,48)
})

test('account expiry dates are readable without weakening the phone and unresolved token checks',()=>{
  const q=speechQueue()
  const account={verified:true,services:{domain:{items:[{expiry:'2027-06-20'},{expiry:'2015-03-06'}]}}}
  const line='example.com 2027-06-20, shop.example.com 2015-03-06.'
  for(const language of ['az','en','ru']){
    const id=q.issue(line,language,[],null,account)
    assert.ok(id)
    assert.match(q.take(id).text,/example\.com.*2027.*shop\.example\.com.*2015/)
  }
  const id=q.issue('example.az, 2027-06-20 tarixinədək.','az',[],null,account)
  assert.match(q.take(id).text,/example nöqtə az, 20 iyun 2027/)
  for(const value of ['[site10]','[balance]','[email]','0501234567','2027-11-22'])
    assert.equal(q.issue('example.com '+value,'az',[],null,account),undefined)
  assert.equal(q.issue(line,'az'),undefined)
  assert.equal(q.issue(line,'az',[],null,{...account,verified:false}),undefined)
})
