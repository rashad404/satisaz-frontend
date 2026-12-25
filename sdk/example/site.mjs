// Local runnable integration. Only the site server knows the relay key.
import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createRelay} from '../server.mjs'
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const manifest=JSON.parse(read('./property.json'))
const host='http://127.0.0.1:3188',desk='http://127.0.0.1:3113'
const sessions=new Map()
const relay=createRelay({api:'http://127.0.0.1:8023',tenant:Number(process.env.SATIS_TENANT),
 key:readFileSync(process.env.SATIS_KEY_FILE,'utf8').trim()})
createServer(async(req,res)=>{
 try{
  if(req.headers.host!=='127.0.0.1:3188')throw Error()
  const path=req.url
  let identity=sessions.get(req.headers.cookie?.match(/(?:^|; )property_session=([a-f0-9-]+)/)?.[1])
  if(path==='/relay'&&req.method==='POST'){
    if(!identity||req.headers.origin!==host)throw Error()
    let raw=''
    for await(const chunk of req){raw+=chunk;if(raw.length>65536)throw Error()}
    const state=await relay(identity,JSON.parse(raw))
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
    return res.end(JSON.stringify(state))
  }
  if(['/v1.mjs','/standard.mjs'].includes(path)){
    res.writeHead(200,{'Content-Type':'text/javascript'})
    return res.end(read('../../public/sdk'+path))
  }
  if(!['/','/agent'].includes(path))throw Error()
  if(path==='/'&&!identity){
    const session=randomUUID()
    sessions.set(session,randomUUID())
    res.setHeader('Set-Cookie','property_session='+session+'; Path=/; HttpOnly; SameSite=Lax')
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':'frame-ancestors '+(path==='/agent'?desk:"'none'")})
  res.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>Property demo</title>
  <style>body{font:17px system-ui;color:#172e34;background:#f3f4ef;margin:7%}article{background:white;padding:20px;border-radius:15px}button,input{font:inherit;padding:9px;border:1px solid #aaa;border-radius:8px;margin:4px}</style>
  <h1>Properties</h1><article><h2></h2><strong id="price"></strong><p id="tour">Viewing by appointment</p></article>
  <button id="details">Apartment details</button><button id="next">Next property</button><section id="chat"></section><script type="module">
  import {install,agentView} from '/standard.mjs'
  let component='listings',selection='a'
  const render=()=>{
    document.querySelector('h1').textContent=component==='details'?'Apartment details':'Properties'
    document.querySelector('h2').textContent=selection==='a'?'Garden apartments':'Harbour view'
    document.querySelector('#price').textContent=selection==='a'?'180,000 AZN':'235,000 AZN'
  }
  render()
  const details=document.getElementById('details'),next=document.getElementById('next')
  const openDetails=()=>{component='details';render()}
  const nextProperty=()=>{selection=selection==='a'?'b':'a';render()}
  if(location.pathname==='/agent'){
    details.disabled=next.disabled=true
    agentView('${desk}',(panel,pick,controls)=>{
      ;({component,selection}=panel)
      render()
      details.disabled=next.disabled=!controls.enabled
      details.onclick=()=>controls.open('details')
      next.onclick=()=>controls.invoke('nextProperty')
      for(const key of ['price','tour'])document.getElementById(key).onclick=()=>pick(key)
    })
  }else{
    details.onclick=openDetails
    next.onclick=nextProperty
    install({endpoint:'/relay',mount:document.getElementById('chat'),assistant:'${manifest.assistant}',
    current:()=>({component,step:'browse',selection}),
    components:{listings:()=>{component='listings';render()},details:openDetails},
    targets:{price:()=>document.getElementById('price'),tour:()=>document.getElementById('tour')},
    actions:{nextProperty}})
  }
  </script>`)
 }catch{res.writeHead(400);res.end()}
}).listen(3188,'127.0.0.1')
