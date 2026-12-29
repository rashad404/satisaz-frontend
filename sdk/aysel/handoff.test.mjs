import test from 'node:test'
import assert from 'node:assert/strict'
import {projectReceiver} from './handoffServer.mjs'

for(const [to,from] of [['ureb','sayt'],['sayt','ureb']]){
  test('only the intended browser can collect the '+to+' brief before expiry',async()=>{
    const target=to==='ureb'?'ureb.com':'sayt.az'
    const source=from==='ureb'?'https://ureb.com':'https://sayt.az'
    const sender=projectReceiver(to)
    const send=(origin,text,purpose)=> {
      const body=new URLSearchParams({brief:text,...(purpose?{purpose}:{}),locale:'az',voice:'1',grant:'c'.repeat(64)}).toString()
      return sender({headers:new Headers({origin,host:target,'content-length':String(body.length),'content-type':'application/x-www-form-urlencoded'}),text:async()=>body})
    }
    assert.equal((await send('https://unrelated.example','abc')).status,403)
    assert.equal((await send(source,'password: sensitive')).status,400)
    const response=await send(source,'Sifariş sistemi')
    assert.equal(response.status,303)
    const location=new URL(response.headers.get('location'))
    assert.equal(location.hostname,target)
    assert(!location.href.includes('Sifar'))
    const id=location.hash.split('=')[1]
    const cookie=response.headers.get('set-cookie')
    assert.match(cookie,/HttpOnly; SameSite=Lax; Secure/)
    const value=cookie.split(';')[0].split('=')[1]
    const collect=(origin,data)=>sender({headers:new Headers({origin,host:target,'x-aysel-transfer':id}),cookies:{get:key=>key==='aysel-'+id?{value:data}:undefined}})
    assert.equal((await collect(source,value)).status,403)
    assert.equal((await collect(location.origin)).status,410)
    const expired=Buffer.from(JSON.stringify({brief:'Expired',locale:'az',source:from,expires:1})).toString('base64url')
    assert.equal((await collect(location.origin,expired)).status,410)
    const result=await collect(location.origin,value)
    const project=await result.json()
    assert.equal(project.brief,'Sifariş sistemi')
    assert.equal(project.purpose,undefined)
    const domain=await send(source,'Check studio.example','domain')
    assert(!domain.headers.get('location').includes('studio.example'))
    const offer=JSON.parse(Buffer.from(domain.headers.get('set-cookie').split(';')[0].split('=')[1],'base64url'))
    assert.equal(offer.purpose,to==='sayt'?'domain':undefined)
    assert.equal(offer.brief,'Check studio.example')
    assert.equal(project.voice===true,to==='ureb')
    assert(!location.href.includes('voice'))
    assert.equal(project.grant,to==='ureb'?'c'.repeat(64):undefined)
    assert(!location.href.includes('c'.repeat(64)))
    assert.match(result.headers.get('set-cookie'),/Max-Age=0/)
  })
}
