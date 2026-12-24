import {mountSales} from './dashboard.mjs'

// Memory-only fixture. Never pass a request to fetch, a mail client or WhatsApp.
const now=Math.floor(Date.now()/1000)
const examples=[
 ['Aysu Nümunə','hosting','email','Hostinq seçimi','Saytınızda nələr olacaq? Ona uyğun hostinq seçməyə kömək edim.'],
 ['Murad Nümunə','domain','whatsapp','','Saytınız üçün hansı domen adını düşünmüsünüz?'],
 ['Lalə Nümunə','website','call','','Saytınızda işlərinizi göstərmək istəyirsiniz, yoxsa sifariş də qəbul edəcəksiniz?']
]
const board={now,workspace:'Practice',local:true,canApprove:true,manager:false,names:{},agents:{},
 rows:[],priorities:[],visitors:[],ledger:[],approvalStats:{approved:0,accepted:0,skipped:0,uncertain:0}}
examples.forEach(([name,product,channel,subject,draft],index)=>{
 const id=index+1,account=String(id),at=now-[3600,87000,174000][index]
 board.names[account]=name
 board.rows.push({id,account,product,stage:'opportunity',kind:'new',version:1,registeredAt:at,opened:at,last:at,
  due:at+2700,history:[{event:'signup',at}],status:'open',followups:[]})
 board.priorities.push({account,product,deal:id,stage:'opportunity',state:'interest',at,
  signup:{channel,subject,draft,topic:product,ready:true,status:'requested',joined:at},
  facts:{topics:[product]},analysis:{intent:product,why:'Asked for help with this service.',likelihood:'medium',channel,draft}})
})
if(location.pathname==='/checkout-test'){
  const cases=[
    ['domain','hosting_required','requested','whatsapp','Seçdiyiniz .az domeni üçün Sayt.az-da hostinq də lazımdır. Saytınıza uyğun plan seçməyə kömək edim?'],
    ['hosting','balance','requested','email','Sifarişi tamamlamaq üçün balansınızı necə artıracağınızı göstərim?'],
    ['domain','profile','requested','email','Hesabınızda hansı məlumatları doldurmalı olduğunuzu göstərim?'],
    ['hosting','order_unconfirmed','uncertain'],['support','review','pending'],['email','configuration','no_request']
  ]
  board.rows=[];board.priorities=[]
  cases.forEach(([product,step,status,channel,draft],i)=>{
    const id=i+1,account=String(id),at=now-2100-i*600,stage=i<3?'checkout':'abandoned'
    board.names[account]=['Aysu','Murad','Lalə','Tural','Günel','Vüqar'][i]+' Nümunə'
    board.rows.push({account,id,product,stage,kind:'new',status:'open',checkout:at,version:1,opened:at,last:at,due:at+1800,history:[{event:'checkout',at}],followups:[]})
    board.priorities.push({account,product,stage,at,deal:id,state:channel?'checkout':i<5?'verify':'wait',
      recovery:{status,step,last:at},signup:channel?{channel,draft,topic:product,ready:true,status}:null,
      facts:{checkoutStep:step},analysis:channel?{channel,draft,intent:product,likelihood:'medium',why:'Requested help during checkout.'}:null})
  })
}
mountSales(document.querySelector('#sales'),async(path,options)=>{
 if(!path)return Response.json(board)
 const match=/^\/(\d+)\/(customer|send)$/.exec(path)
 if(!match)return new Response(null,{status:404})
 const item=board.priorities.find(x=>x.deal===Number(match[1]))
 if(!item)return new Response(null,{status:404})
 const {account,signup}=item
 if(match[2]==='customer')return Response.json({practice:true,profile:{account,name:board.names[account],
  email:'sample'+account+'@example.invalid',phone:'+1202555010'+account,services:{},purchases:[],visits:[],conversations:[],asOf:now},
  version:1,held:!signup||!!item.approval,canApprove:true,contactKey:'fixture',signup,channels:signup?{[signup.channel]:'preview'}:{},recommendedChannel:signup?.channel})
 const input=JSON.parse(options.body)
 if(!signup||item.approval||input.mode!=='preview'||input.channel!==signup.channel||!['approve','skip'].includes(input.decision))
   return new Response(null,{status:409})
 item.approval=input.decision==='skip'?'skipped':'preview'
 return Response.json({status:item.approval})
})
