import {projectBrief,origin,products} from './handoff.mjs'

const path='/api/aysel/handoff'
const reject=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})

// Top-level form POST works with partitioned storage. The browser carries the
// brief across the redirect in a short-lived, per-tab HttpOnly cookie.
export function projectReceiver(destination){
  return async function POST(request){
    const host=request.headers.get('host')||''
    const dev=process.env.NODE_ENV==='development'
    const hostname=host.split(':')[0]
    if(dev&&!/^(?:localhost|(?:\d{1,3}\.){3}\d{1,3})$/.test(hostname))return reject(403)
    const target=origin(destination,hostname)
    const source=destination==='sayt'?'ureb':'sayt'
    const sender=request.headers.get('origin')
    if(host!==new URL(target).host)return reject(403)
    const id=request.headers.get('x-aysel-transfer')
    const cookie=(key,value,age)=>key+'='+value+'; Path='+path+'; Max-Age='+age+'; HttpOnly; SameSite=Lax'+(dev?'':'; Secure')
    if(id){
      if(sender!==target||!/^[a-f0-9-]{36}$/.test(id))return reject(403)
      const key='aysel-'+id
      const value=request.cookies.get(key)?.value
      if(!value)return reject(410)
      let payload
      try{payload=JSON.parse(Buffer.from(value,'base64url').toString())}catch{return reject(400)}
      if(!projectBrief(payload?.brief)||!['az','en','ru'].includes(payload.locale)||payload.source!==source||!(payload.expires>Date.now()))return reject(410)
      return new Response(JSON.stringify(payload),{headers:{
        'Content-Type':'application/json','Cache-Control':'no-store','Set-Cookie':cookie(key,'',0)
      }})
    }
    if(sender!==origin(source,hostname)&&!(source==='sayt'&&!dev&&sender==='https://www.sayt.az'))return reject(403)
    if(!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')||
       !(Number(request.headers.get('content-length'))>0&&Number(request.headers.get('content-length'))<=8192))return reject(400)
    const data=new URLSearchParams(await request.text())
    const brief=projectBrief(data.get('brief'))
    const locale=data.get('locale')
    if(!brief||!['az','en','ru'].includes(locale))return reject(400)
    const nonce=crypto.randomUUID()
    const grant=data.get('grant')
    const payload=Buffer.from(JSON.stringify({source,brief,locale,
      ...(destination==='sayt'&&data.get('purpose')==='domain'?{purpose:'domain'}:{}),
      ...(destination==='ureb'&&/^[a-f0-9]{64}$/.test(grant)?{grant}:{}),...(destination==='ureb'&&data.get('voice')==='1'?{voice:true}:{}),expires:Date.now()+90000})).toString('base64url')
    if(payload.length>3700)return reject(400)
    return new Response(null,{status:303,headers:{
      Location:target+products[destination].start+'#aysel='+nonce,
      'Cache-Control':'no-store','Set-Cookie':cookie('aysel-'+nonce,payload,90)
    }})
  }
}
