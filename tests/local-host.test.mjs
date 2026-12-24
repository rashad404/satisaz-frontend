import test from 'node:test'
import assert from 'node:assert/strict'
import {request} from 'node:http'
import {localGateway,localHost} from '../local-guide/local-host.mjs'
import {localSaytOrigin} from '../components/chat/localOrigins.mjs'
import {previewServer} from '../local-guide/kai-preview.mjs'

const tailscale='100.89.150.50'

test('default host gives the loopback values used before the setting existed',()=>{
  for(const unset of [undefined,'']){
    assert.deepEqual(localGateway(unset),{host:'127.0.0.1',origin:'http://127.0.0.1:3001',hosts:['127.0.0.1:8013']})
    assert.equal(localSaytOrigin(unset),'http://127.0.0.1:3001')
  }
})

test('the Tailscale host is accepted in addition to loopback',()=>{
  assert.deepEqual(localGateway(tailscale),{host:tailscale,origin:'http://100.89.150.50:3001',hosts:['127.0.0.1:8013','100.89.150.50:8013']})
  assert.equal(localSaytOrigin(tailscale),'http://100.89.150.50:3001')
})

test('an invalid host falls back to loopback',()=>{
  for(const bad of ['example.com','100.89.150.999','http://100.89.150.50','100.89.150.50:3001','0.0.0.0/0','*','localhost','100x89x150x50','1@2.3.4','100.89.150.50\n'])
    assert.equal(localHost(bad),'127.0.0.1',bad)
  assert.equal(localGateway('example.com').origin,'http://127.0.0.1:3001')
  assert.equal(localSaytOrigin('example.com'),'http://127.0.0.1:3001')
})

function status(server,headers){
  return new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/aysel/status',method:'GET',headers},
      res=>{res.resume();resolve(res.statusCode)})
    req.on('error',reject)
    req.end()
  })
}

test('the local gateway accepts only the configured Sayt origin and rejects others',async t=>{
  const server=previewServer(null,()=>{},false,null,null,undefined,null,undefined,undefined,tailscale)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  assert.equal(await status(server,{Host:'100.89.150.50:8013',Origin:'http://100.89.150.50:3001'}),200)
  assert.equal(await status(server,{Host:'127.0.0.1:8013',Origin:'http://100.89.150.50:3001'}),200)
  assert.equal(await status(server,{Host:'100.89.150.50:8013',Origin:'http://127.0.0.1:3001'}),403)
  assert.equal(await status(server,{Host:'100.89.150.50:8013',Origin:'https://evil.example'}),403)
  assert.equal(await status(server,{Host:'100.89.150.51:8013',Origin:'http://100.89.150.50:3001'}),403)
})

test('the default gateway behaves as before',async t=>{
  const server=previewServer(null,()=>{},false,null,null,undefined,null,undefined,undefined,undefined)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  assert.equal(await status(server,{Host:'127.0.0.1:8013',Origin:'http://127.0.0.1:3001'}),200)
  assert.equal(await status(server,{Host:'100.89.150.50:8013',Origin:'http://100.89.150.50:3001'}),403)
})
