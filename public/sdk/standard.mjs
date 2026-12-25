import {workspace,deliver,connectFrame} from './v1.mjs'

// Site owns named destinations and targets. No selectors or scripts from the server.
export function install({endpoint,components,targets,actions={},current,mount,speech,transcribe,onActivity,lang='en',assistant='Assistant'}){
 const url=new URL(endpoint,location.origin)
 if(url.origin!==location.origin)throw Error('Use a same-origin site relay')
 const key='satis.v1.'+url.pathname
 const chat=sessionStorage.getItem(key)||crypto.randomUUID()
 sessionStorage.setItem(key,chat)
 const site=workspace(),seen=new Set()
 let after=0,stopped=false,active=false,last='',timer,tip
 for(const [name,open] of Object.entries(components))site.registerComponent(name,open)
 for(const [name,run] of Object.entries(actions))site.registerAction(name,run)
 site.registerAction('open',cmd=>site.component(cmd.target)?.()??Object.hasOwn(components,cmd.target))
 site.registerAction('invoke',cmd=>Object.hasOwn(actions,cmd.target)&&actions[cmd.target](cmd.text))
 const clear=()=>{tip?.remove();tip=null}
 site.registerAction('clear',clear)
 for(const type of ['highlight','arrow','lift','bubble'])site.registerAction(type,cmd=>{
   const node=Object.hasOwn(targets,cmd.target)&&targets[cmd.target]()
   if(!node?.getClientRects().length)return false
   clear()
   node.scrollIntoView({block:'center',behavior:'instant'})
   const box=node.getBoundingClientRect()
   tip=document.createElement('div')
   const label=type==='bubble'||type==='arrow'
   tip.textContent=type==='bubble'?cmd.text:type==='arrow'?'↓':''
   Object.assign(tip.style,{position:'absolute',pointerEvents:'none',zIndex:2147483646,
     top:(scrollY+box.top-(label?44:4))+'px',left:(scrollX+box.left-4)+'px',
     width:(label?Math.max(180,box.width):box.width+8)+'px',minHeight:label?'40px':(box.height+8)+'px',
     background:label?'#12251e':'transparent',color:'white',padding:label?'8px':'0',
     borderRadius:'12px',boxShadow:type==='lift'?'0 16px 36px #0005':'0 0 0 4px #4573e2aa'})
   document.body.append(tip)
   const old=tip
   setTimeout(()=>old.remove(),7000)
 })
 async function send(action,extra={}){
   const response=await fetch(url,{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
     headers:{'Content-Type':'application/json'},body:JSON.stringify({action,chat,after,...extra})})
   if(!response.ok)throw Error('Could not reach the workspace')
   return response.json()
 }
 const shell=document.createElement('section')
 const log=document.createElement('div'),form=document.createElement('form'),input=document.createElement('input')
 const button=(label,click)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;return b}
 log.setAttribute('role','log')
 input.setAttribute('aria-label','Message')
 const say=(who,text)=>{
   const line=document.createElement('p')
   line.textContent=who+': '+text;log.append(line)
   if(who!=='You')speech?.(text)
 }
 const submit=button('Send',()=>form.requestSubmit())
 form.append(input,submit)
 if(transcribe)form.append(button('Mic',async()=>{input.value=await transcribe()}))
 shell.append(log,form)
 shell.hidden=true
 const launcher=button(assistant,()=>{shell.hidden=!shell.hidden;if(!shell.hidden)input.focus()})
 mount.append(launcher,shell)
 const consume=state=>{
   for(const message of state.messages||[])if(message.id>after){
     after=message.id;shell.hidden=false;say(message.author||assistant,message.text)
   }
 }
 form.onsubmit=async event=>{
   event.preventDefault()
   const text=input.value.trim()
   if(!text||submit.disabled)return
   input.value='';submit.disabled=true;say('You',text)
   try{
     const response=await send('ask',{requestId:crypto.randomUUID(),text})
     consume(response)
     if(response.reply)say(assistant,response.reply)
   }catch{input.value=text}
   finally{submit.disabled=false}
 }
 async function poll(){
   if(stopped||active)return
   active=true
   try{
     if(document.hidden)return
     const state=await send('poll')
     consume(state)
     const capture=()=>{
       const {component,step,selection}=current()
       return {component,step,selection,language:lang,theme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',
         targets:Object.keys(targets).filter(k=>targets[k]()?.getClientRects().length)}
     }
     let panel=capture()
     const stamp=JSON.stringify([state.turn,state.generation,panel])
     if(last!==stamp)onActivity?.(panel)
     if(!state.turn)return
     const receipt=state.command?await deliver(state.command,{controlled:state.human,revision:state.revision,panel,fresh:last===stamp},site,seen):null
     if(stopped)return
     if(receipt?.outcome==='applied')panel=capture()
     const saved=await send('panel',{requestId:state.turn,generation:state.generation,revision:state.revision,panel,...receipt})
     if(!saved.conflict)last=JSON.stringify([state.turn,state.generation,panel])
   }catch{last=''}
   finally{active=false;if(!stopped)timer=setTimeout(poll,2500)}
 }
 poll()
 return {site,close(){stopped=true;clearTimeout(timer);clear();shell.remove();launcher.remove()}}
}

export function agentView(satisOrigin,render){
 let current
 const link=connectFrame(parent,satisOrigin,(type,value)=>{
   if(type!=='state'||!value?.panel)return
   current=value
   const {panel,revision,control,pointing}=value
   const pick=key=>{
     if(current===value&&panel.targets?.includes(key))link.send('target',{revision,value:key})
   }
   let sent=false
   const send=(type,target,text)=>{
     if(current!==value||!control||pointing||sent)return false
     if(typeof target!=='string'||!target||text!==undefined&&(typeof text!=='string'||!text.trim()||text.length>220))return false
     sent=true
     link.send('guide',{revision,command:text===undefined?{type,target}:{type,target,text}})
     return true
   }
   render(panel,pick,{enabled:!!control&&!pointing,pointing:!!pointing,
     open:key=>send('open',key),invoke:(key,text)=>send('invoke',key,text)})
 })
 link.send('ready',{})
 return {send:link.send,close(){current=null;link.close()}}
}
