import test from 'node:test'
import assert from 'node:assert/strict'
import {request} from 'node:http'
import {previewServer} from '../local-guide/kai-preview.mjs'

test('production gateway reports an unavailable provider before credentials are supplied',async t=>{
  const server=previewServer(null,()=>{},true)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const code=await new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/aysel/draft',method:'POST',
      headers:{Host:'127.0.0.1:8043',Origin:'https://sayt.az','Content-Type':'application/json'}},
      res=>{res.resume();resolve(res.statusCode)})
    req.on('error',reject)
    req.end('{}')
  })
  assert.equal(code,503)
})
