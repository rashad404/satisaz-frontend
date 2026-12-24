import {createHmac} from 'node:crypto'

// Server only. Identity is supplied by the authenticated site, never the browser.
export function createRelay({api,tenant,key,answer,fetcher=fetch}){
 const destination=new URL('/api/workspaces/'+Number(tenant)+'/relay',api)
 if(!Number.isSafeInteger(tenant)||tenant<1||key.length<43||
    destination.protocol!=='https:'&&destination.hostname!=='127.0.0.1')throw Error('Invalid workspace configuration')
 async function post(data){
   const body=JSON.stringify(data),time=String(Math.floor(Date.now()/1000))
   const signature=createHmac('sha256',key).update(time+'.'+body).digest('hex')
   const response=await fetcher(destination,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json',
     'X-Satis-Time':time,'X-Satis-Signature':signature},body,redirect:'error',signal:AbortSignal.timeout(10000)})
   if(!response.ok)throw Error('Workspace relay failed '+response.status)
   return response.json()
 }
 return async function relay(identity,input){
   if(typeof identity!=='string'||!identity.trim())throw Error('A verified visitor session is required')
   const {action,chat,requestId,after,text,panel,revision,generation,ack,outcome}=input
   if(!['ask','poll','panel','forget'].includes(action))throw Error('Unsupported browser action')
   const fields={action,identity,chat,requestId,after}
   if(action==='ask')fields.text=text
   if(action==='panel')Object.assign(fields,{panel,revision,generation,ack,outcome})
   const state=await post(fields)
   if(action!=='ask'||state.duplicate||state.human||!answer)return state
   const reply=await answer({identity,chat,text})
   if(typeof reply!=='string'||!reply.trim())return state
   const final=await post({identity,chat,requestId,action:'answer',text:reply,generation:state.generation})
   return final.cancelled?final:{...final,reply}
 }
}
