import {mountSales} from '/dashboard.mjs'
const now=Math.floor(Date.now()/1000)
const auto=location.pathname==='/automation-test'
const names=['Aysu','Murad','Lalə','Rauf','Fidan','Tural','Aytən','Elvin','Ayla','Nigar'].map(x=>x+' Nümunə')
const rows=names.map((name,i)=>({id:i+1,account:i+1,stage:'expiring',kind:'renewal',expires:now+86400,product:i%2?'hosting':'domain',status:'open',followups:[],history:[]}))
const board={local:true,manager:true,workspace:'Synthetic practice',now,names:Object.fromEntries(names.map((name,i)=>[i+1,name])),rows,ledger:[],agents:{},visitors:[],priorities:[]}
const data={owner:true,offsets:{domain:[7,1],hosting:[3,1]},plans:[],pending:[],library:[],
 report:rows.map((x,i)=>({account:x.account,message:'sample'+i,product:x.product,channel:i<7?'email':'sms',
  state:i===6?'failed':i%3?'delivered':'sent',at:now-86400-i*90,confirmed:now-86380-i*90,clicks:i%2?[now-2800,now-2500]:[],
  automated:i===2?1:0,anonymous:0,other:0,purchase:i===1?{currency:'AZN',cents:12000,paid:now-1900}:null})),
 history:Array.from({length:20},(_,i)=>({account:i%10+1,source:'alert',channel:i%2?'sms':'email',state:i%3?'accepted':'failed',at:now-86400*(1+i)})),
 recent:rows.map(x=>({account:x.account,deal:x.id,kind:'expiry',channel:x.id%2?'email':'sms',state:'shadow',due:now,updated:now}))}
function greeting(id,name,channels){
 const messages={}
 for(const channel of channels){
   const email=channel==='email'
   const wish=email?'Sizə can sağlığı, işlərinizdə uğurlar və doğmalarınızla xoş günlər arzulayırıq.':'Yeni yaşınız sizə sevinc və uğur gətirsin!'
   const subject='Ad gününüz mübarək, '+name+'!'
   messages[channel]={channel,wish,subject:email?subject:null,body:[email?'Salam, '+name+'!':subject,wish,email?'Sayt.az komandası':'Sayt.az'].join('\n\n')}
 }
 return {id,name:name+' Nümunə',active:['hosting'],revision:'practice'+id,state:'pending',messages}
}
const birthdayBoard={owner:true,checked:now,run:{checked:now,eligible:3,failures:0},items:[
 greeting(1,'Aysu',['email','sms']),greeting(2,'Murad',['sms']),greeting(3,'Lalə',['email'])]}
mountSales(document.querySelector('#sales'),async(path,opt)=>{
 if(!path)return Response.json(board)
 if(path!=='/outreach')return new Response(null,{status:404})
 const {action,plan,id}=JSON.parse(opt.body||'{}')
 if(action==='growth')return Response.json({accounts:10,support:{paying:2,renewed:1,cancelled30:0,unmatched:0,
   plans:[{key:'esas',monthly:99,annual:1068,accounts:1},{key:'biznes',monthly:199,annual:2148,accounts:1},{key:'premium',monthly:399,annual:4308,accounts:0}]},
   offers:[['support','repeat_support','hosting'],['email','hosting_only','hosting'],['hosting','domain_only','domain']].map(([product,reason,owned],i)=>({account:String(i+1),product,reason,active:[owned]}))})
 if(action==='birthdays'||action==='birthdayDecision'){
   if(action==='birthdayDecision'){
     const item=birthdayBoard.items.find(x=>x.id===id)
     const {decision,wishes}=JSON.parse(opt.body)
     item.state=decision==='skip'?'skipped':'previewed'
     item.outcomes=Object.fromEntries(Object.keys(item.messages).map(k=>[k,wishes[k]?'previewed':'skipped']))
   }
   return Response.json(birthdayBoard)
 }
 if(action==='reminderCopy')return Response.json({copy:{subject:'Nümunə',body:'Salam! Hostinqin müddəti sabah bitir.',button:'Hostinqi yenilə'}})
 if(action==='preview')return Response.json({matched:10,accounts:0,counts:{email:0,sms:0},excluded:{'Practice only':10}})
 if(action==='save')data.plans.unshift({id:data.plans.length+1,status:'draft',definition:plan})
 if(action==='scheduled'&&data.plans.find(p=>p.id===id)?.definition.discount)return Response.json({message:'Discount proposals cannot be scheduled.'},{status:422})
 if(['scheduled','paused','cancelled'].includes(action))data.plans.find(p=>p.id===id).status=action
 if(['template','segment'].includes(action))data.library.push({id:data.library.length+1,kind:action,title:plan.title,definition:plan})
 return Response.json(data)
},{section:auto?'automations':'growth',standalone:false})
