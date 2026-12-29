import test from 'node:test'
import assert from 'node:assert/strict'
import {transcribe} from './transcription.mjs'

test('provides Ureb as vocabulary and preserves the actual transcript without rewriting intent',async()=>{
  for(const text of ['Urebdə açmaq istəyirəm.', 'Buraya bir də açmaq istəyirəm.']){
    const result=await transcribe(Buffer.alloc(9600,10),'fixture',undefined,async(_,req)=>{
      assert.match(req.body.get('prompt'),/Ureb\.com/)
      assert.ok(req.body.getAll('keywords[]').includes('Ureb'))
      return Response.json({text})
    })
    assert.equal(result,text)
  }
})
