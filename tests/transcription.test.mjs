import test from 'node:test'
import assert from 'node:assert/strict'
import {transcribe,readAudio} from '../local-guide/transcription.mjs'
test('mono samples are bounded and empty or silent input never reaches the provider',async()=>{
  for(const audio of [Buffer.alloc(0),Buffer.alloc(16000),Buffer.alloc(960002,4),Buffer.alloc(13001,4)]){
    await assert.rejects(readAudio([audio]))
  }
})
test('transcribe preserves mixed language and uses a fixed model and WAV header',async()=>{
  const text='Mənə business email lazımdır.'
  const result=await transcribe(Buffer.alloc(32000,5),'test',undefined,async(url,options)=>{
    assert.equal(url,'https://api.openai.com/v1/audio/transcriptions')
    assert.equal(options.body.get('model'),'gpt-transcribe')
    assert.equal(options.body.has('language'),false)
    const audio=Buffer.from(await options.body.get('file').arrayBuffer())
    assert.equal(audio.readUInt32LE(24),16000)
    assert.equal(audio.readUInt32LE(40),32000)
    return Response.json({text})
  })
  assert.equal(result,text)
})
test('retry empty speech only once without product hints, never on provider errors',async()=>{
  const hints=[]
  const clip=Buffer.alloc(32000,5)
  const text=await transcribe(clip,'test',undefined,async(_,options)=>{
    hints.push(options.body.has('prompt'))
    return Response.json({text:hints.length===1?'':'Salam'})
  })
  assert.equal(text,'Salam')
  assert.deepEqual(hints,[true,false])
  let calls=0
  await assert.rejects(transcribe(clip,'test',undefined,async()=>{calls++;return Response.json({text:''})}),RangeError)
  assert.equal(calls,2)
  await assert.rejects(transcribe(clip,'test',undefined,async()=>{calls++;return Response.json({},{status:429})}))
  assert.equal(calls,3)
})
