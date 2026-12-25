import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {workspace,deliver,connectFrame} from '../public/sdk/v1.mjs'
import {visiblePanel} from '../../../sayt/site-frontend/src/app/aysel/visiblePanel.mjs'

test('the site builds with the published SDK, and private fields stay local',async()=>{
 const read=path=>readFile(new URL(path,import.meta.url),'utf8')
 assert.equal(await read('../public/sdk/v1.mjs'),await read('../../../sayt/site-frontend/src/lib/satis-sdk.v1.mjs'))
 const state={kind:'hosting',step:'hostConfig',cycle:'year',plan:13,fields:{url:'private.example',password:'secret'},money:40}
 const panel=visiblePanel({state,language:'az',targets:['hostingDomain'],list:[{id:13}]})
 assert.equal(panel.plan,'hosting:13')
 assert.doesNotMatch(JSON.stringify(panel),/private|secret|money/)
})
test('a different site can register a renderer and refuse unknown, duplicate or stale commands',async()=>{
 const site=workspace(),seen=new Set()
 site.registerComponent('property',()=>42)
 let selected
 site.registerAction('tour',cmd=>{selected=cmd.target})
 assert.equal(site.component('property')(),42)
 const state={controlled:true,fresh:true,revision:4}
 const cmd={type:'tour',id:'one',target:25,revision:4}
 assert.equal((await deliver(cmd,state,site,seen)).outcome,'applied')
 assert.equal(selected,25)
 assert.equal(await deliver(cmd,state,site,seen),null)
 for(const [i,bad] of [{controlled:false},{fresh:false},{revision:5}].entries()){
   assert.equal((await deliver({...cmd,id:i+1},{...state,...bad},site,seen)).outcome,'rejected')
 }
 assert.equal((await deliver({...cmd,id:'pay',type:'pay'},state,site,seen)).outcome,'rejected')
})
test('both frame identity and origin must match',()=>{
 let receive,called=0
 globalThis.window={addEventListener:(_,fn)=>receive=fn,removeEventListener:()=>{}}
 try{
 const origin='https://shop.example',source={}
 const bridge=connectFrame(source,origin,()=>called++)
 const event={source,origin,data:{protocol:'satis.workspace.v1',type:'target'}}
 receive({...event,source:{}})
 receive({...event,origin:'https://unrelated.example'})
 receive({...event,data:{...event.data,protocol:'other'}})
 assert.equal(called,0)
 receive(event)
 assert.equal(called,1)
 bridge.close()
 }finally{delete globalThis.window}
})

test('the signed site adapter ignores injected ownership and sends only server answers',async()=>{
 const {createRelay}=await import('../sdk/server.mjs')
 const rows=[]
 const relay=createRelay({api:'https://api.satis.az',tenant:9,key:'x'.repeat(48),
   answer:async()=> 'Reviewed answer',fetcher:async(url,options)=>{
    assert.equal(url.pathname,'/api/workspaces/9/relay')
    assert.equal(options.headers['X-Satis-Signature'].length,64)
    rows.push(JSON.parse(options.body))
    return Response.json({generation:1})
   }})
 const data={action:'ask',text:'Hello',chat:crypto.randomUUID(),requestId:crypto.randomUUID(),identity:'wrong',account:12}
 await relay('valid',data)
 assert.equal(rows.length,2)
 assert.equal(rows[0].identity,'valid')
 assert.equal(rows[0].account,undefined)
 assert.equal(rows[1].text,'Reviewed answer')
 await assert.rejects(relay('valid',{...data,action:'answer'}))
 await assert.rejects(relay('valid',{...data,action:'guide'}))
})

test('agent checkout actions do not grant authorization for orders or account writes',async()=>{
 const {saytActions}=await import('../../../sayt/site-frontend/src/app/aysel/visiblePanel.mjs')
 let edited=0
 const site=saytActions({list:[],account:()=>{edited++},prepare:()=>{edited++;return true},
   cart:{assist:()=>{edited++;return true}},configure:()=>{edited++;return true}})
 const panel={component:'cart',checkout:{ready:false}}
 for(const type of ['register','pay','checkout','charge','deleteAccount','changePassword','submit','confirm','prepare'])
   assert.equal(await site.apply({type},panel),false)
 assert.equal(edited,0)
 assert.equal(await site.apply({type:'account',target:'domains'},panel),true)
 assert.equal(await site.apply({type:'cartPeriod',target:'1',other:'month'},panel),true)
 assert.equal(await site.apply({type:'prepare'},{checkout:{ready:true}}),true)
 assert.equal(edited,3)
})

test('an assisted order only invokes the matching signed checkout',async()=>{
 const {saytActions}=await import('../../../sayt/site-frontend/src/app/aysel/visiblePanel.mjs')
 let submitted=0
 const site=saytActions({confirmOrder:()=>{submitted++}})
 const command={type:'confirmOrder',target:'current'}
 for(const view of [{signed:true},{signed:false,order:{reference:'current'}},{signed:true,order:{reference:'old'}}])
   assert.equal(await site.apply(command,view),false)
 assert.equal(submitted,0)
 assert.equal(await site.apply(command,{signed:true,order:{reference:'current'}}),true)
 assert.equal(submitted,1)
})

test('agent SDK binds direct actions to live control and keeps targeting separate',async()=>{
 const {agentView}=await import('../public/sdk/standard.mjs')
 const origin='https://desk.example',sent=[]
 let receive,controls,point
 globalThis.window={addEventListener:(_,fn)=>receive=fn,removeEventListener:()=>{}}
 globalThis.parent={postMessage:msg=>sent.push(msg)}
 try{
  const link=agentView(origin,(_,pick,actions)=>{point=pick;controls=actions})
  const update=flags=>receive({origin,source:parent,data:{protocol:'satis.workspace.v1',type:'state',
   value:{panel:{targets:['price']},revision:4,...flags}}})
  update({})
  assert.equal(controls.open('details'),false)
  update({control:true})
  const old=controls
  assert.equal(controls.open('details'),true)
  assert.equal(controls.invoke('filter','garden'),false)
  update({control:true})
  assert.equal(controls.invoke('filter','garden'),true)
  assert.deepEqual(sent.at(-1).value,{revision:4,command:{type:'invoke',target:'filter',text:'garden'}})
  update({control:true,pointing:true})
  assert.equal(controls.open('details'),false)
  point('price')
  assert.equal(sent.at(-1).type,'target')
  update({control:false})
  assert.equal(old.open('details'),false)
  link.close()
 }finally{delete globalThis.parent;delete globalThis.window}
})
