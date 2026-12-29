import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {request} from 'node:http'
import {previewServer} from './kai-preview.mjs'

test('Ureb can use internal voice routes without access to the Sayt conversation',async t=>{
  const server=previewServer(null,()=>{},true,null,null,undefined,'fixture',
    async item=>Buffer.from(item.text),async audio=>'samples '+audio.length)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const send=(path,body,origin='https://ureb.com')=>new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/aysel/'+path,method:'POST',
      headers:{host:'127.0.0.1:8043',origin,'content-type':Buffer.isBuffer(body)?'application/octet-stream':'application/json'}
    },res=>{
      const chunks=[]
      res.on('data',chunk=>chunks.push(chunk))
      res.on('end',()=>resolve({code:res.statusCode,body:Buffer.concat(chunks).toString()}))
    })
    req.on('error',reject)
    req.end(Buffer.isBuffer(body)?body:JSON.stringify(body))
  })
  const item={language:'en',text:'Select a photo.'}
  assert.deepEqual(await send('editor-speech',item),{code:200,body:item.text})
  const audio=await send('transcribe',Buffer.alloc(9600,10))
  assert.equal(audio.code,200)
  assert.equal(JSON.parse(audio.body).text,'samples 9600')
  assert.equal((await send('transcribe',Buffer.alloc(9600))).code,422)
  assert.equal((await send('draft',{})).code,403)
  assert.equal((await send('editor-speech',item,'https://example.org')).code,403)
  assert.equal((await send('editor-speech',item,'https://sayt.az')).code,404)
})
