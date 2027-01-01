import test from 'node:test'
import assert from 'node:assert/strict'
import {request} from 'node:http'
import {previewServer,matchedSite} from '../local-guide/kai-preview.mjs'

test('the approved answer and speech use the same verified domain names',async t=>{
  const facts={verified:true,domainNames:{site0:'example.com',site1:'shop.example.com'},
    services:{domain:{items:[{site:'[site0]',expiry:'2027-06-20'},{site:'[site1]',expiry:'2015-03-06'}]}}}
  const calls=[]
  const client={messages:{create:async body=>{
    calls.push(JSON.parse(body.messages[0].content))
    const output=body.max_tokens===1200?{verdict:'ok',reasons:[]}:
      {view:'stay',reply:'[site1] expired on 2015-03-06. [site0] expires on 2027-06-20.',cycle:'none',plan:'none',guide:[]}
    return {stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(output)}]}
  }}}
  let spoken
  const server=previewServer(client,()=>{},false,null,null,async()=>facts,'fixture',async item=>{
    spoken=item.text
    return Buffer.from('fixture')
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const post=(path,data)=>new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/aysel/'+path,method:'POST',
      headers:{Host:'127.0.0.1:8013',Origin:'http://127.0.0.1:3001','Content-Type':'application/json'}},
      res=>{let body='';res.on('data',chunk=>body+=chunk);res.on('end',()=>resolve(body))})
    req.on('error',reject)
    req.end(JSON.stringify(data))
  })
  const answer=JSON.parse(await post('draft',{workspace:'sayt-az',question:'Which domains expired?',language:'en',step:'plans',view:'hosting',ticket:'a'.repeat(64)}))
  assert.equal(answer.reply,'shop.example.com expired on 2015-03-06. example.com expires on 2027-06-20.')
  await post('draft',{workspace:'sayt-az',question:'shop . example.com',language:'en',step:'plans',view:'hosting',ticket:'a'.repeat(64)})
  assert.deepEqual(calls.at(-2).verifiedAccount.mentionedSites,['[site1]'])
  assert.deepEqual(calls.at(-1).current_account.mentionedSites,['[site1]'])
  assert.equal(calls.at(-2).verifiedAccount.domainNames,undefined)
  assert.ok(answer.speech)
  await post('speech',{id:answer.speech})
  assert.match(spoken,/shop\.example\.com.*2015.*example\.com.*2027/)
  assert.doesNotMatch(spoken,/\[site/)
})

test('account comparison accepts a single spaced name without guessing other names',()=>{
  const names={site0:'shop.example',site1:'sayt.az'}
  for(const text of ['SAYT az','sayt . az','sayt. AZ','sayt.az.']){
    assert.equal(matchedSite(text,names),'[site1]')
  }
  for(const text of ['shop.example','shop . example'])assert.equal(matchedSite(text,names),'[site0]')
  for(const text of ['shop az','user@sayt.az','sayt az and another','sa yt az','sayt..az','sayt az/shop'])
    assert.equal(matchedSite(text,names),null)
})
