const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  for(const width of [390,1360]){
   const p=await browser.newPage({viewport:{width,height:840}})
   p.setDefaultTimeout(3500)
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.route('**/*',route=>{
     const file=new URL(route.request().url()).pathname.slice(1)
     if(!file)return route.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="/dashboard.css"><div class="salesdesk"><dialog class="detail" style="width: min(94vw,520px)"><div id="box"></div></dialog></div>'})
     if(!/^[a-z]+\.(css|mjs)$/.test(file))return route.abort()
     return route.fulfill({contentType:file.endsWith('css')?'text/css':'application/javascript',body:fs.readFileSync(path.join(__dirname,'../components/sales',file))})
   })
   await p.goto('http://localhost/')
   await p.evaluate(async()=>{
     const {showCustomer}=await import('/customer.mjs')
     const expires=Date.now()/1000+86400
     const profile={account:'1',email:'demo@example.invalid',phone:'994500000000',visits:[],conversations:[],services:{hosting:{total:1,items:[{label:'demo.example',expiry:expires}]}}}
     const data={version:1,profile,contactKey:'fixture',canApprove:true,recommendedChannel:'email',channels:{email:'live',sms:'live'}}
     window.calls=[]
     document.querySelector('dialog').showModal()
     showCustomer(document.querySelector('#box'),data,{account:'1',id:1,version:1,product:'hosting',stage:'expiring',expires},false,async(path,opts)=>{
       if(opts.method==='GET')return Response.json({...data,held:!!window.hold})
       const body=JSON.parse(opts.body)
       window.calls.push({path,body})
       if(body.decision==='skip')return Response.json({status:'skipped'})
       return Response.json({status:'accepted'})
     })
   })
   const text=p.locator('.contact textarea'),send=p.locator('[data-contact-action]')
   const subject=p.locator('[data-subject] input')
   assert.equal(await send.innerText(),'Approve & send email')
   assert.equal(await p.evaluate(()=>window.calls.length),0)
   assert.match(await subject.inputValue(),/demo.example/)
   await subject.fill('Updated & ready')
   await text.fill('Salam, sizə kömək edək?')
   assert.equal(await p.locator('[data-permission],a[href^="mailto:"]').count(),0)
   await p.locator('[data-channel=call]').click()
   assert.equal(await send.isVisible(),false)
   assert.match(await text.inputValue(),/zəng edirəm/)
   assert.equal(await p.locator('a[href^="tel:"]').count(),0)
   for(const channel of ['sms','email']){
     await p.locator('[data-channel='+channel+']').click()
     assert.equal(await subject.isVisible(),channel==='email')
     if(channel==='sms')await text.fill('SMS test')
     assert.equal(await send.innerText(),channel==='sms'?'Approve & send SMS':'Approve & send email')
     await send.evaluate(b=>{b.click();b.click()})
     await p.getByText(/Accepted for sending/).waitFor()
     assert(await send.isDisabled())
   }
   const calls=await p.evaluate(()=>window.calls)
   assert.equal(calls.length,2)
   assert.equal(calls[0].path,'/1/send')
   assert.equal(calls[0].body.body,'SMS test')
   assert(calls.every(c=>c.body.decision==='approve'))
   assert.equal(calls[1].body.subject,'Updated & ready')
   assert.equal(calls[1].body.body,'Salam, sizə kömək edək?')
   assert(!JSON.stringify(calls).includes('demo@example.invalid'))
   await p.locator('[data-channel=whatsapp]').click()
   await p.evaluate(()=>window.hold=true)
   await send.click()
   await p.getByText(/opportunity changed/).waitFor()
   await p.evaluate(()=>window.hold=false)
   await text.fill('Draft & review')
   const launch=p.waitForRequest(req=>new URL(req.url()).hostname==='wa.me')
   await send.click()
   const target=new URL((await launch).url())
   assert.equal(target.pathname,'/994500000000')
   assert.equal(target.searchParams.get('text'),'Draft & review')
   assert.deepEqual(errors,[])
   console.log(width,'one-click email and SMS, double taps, guide and WhatsApp hold passed without dispatch')
   await p.goto('http://localhost/')
   await p.evaluate(async()=>{
     const {showCustomer}=await import('/customer.mjs')
     const deal={account:'1',id:1,version:1,stage:'opportunity',product:'general'}
     const profile={account:'1',email:'demo@example.invalid',phone:'994500000000',visits:[],conversations:[],services:{}}
     const signup={channel:'email',topic:'hosting',draft:'Hostinq seçməyə kömək edək?'}
     const data={version:1,profile,signup,contactKey:'fixture',canApprove:true,recommendedChannel:'email',channels:{email:'live'}}
     document.querySelector('dialog').showModal()
     window.calls=[]
     showCustomer(document.querySelector('#box'),data,deal,false,async(path,opt)=>{
       window.calls.push(JSON.parse(opt.body));return Response.json({status:'accepted'})
     })
   })
   assert.equal(await p.locator('[data-channel]').count(),1)
   assert.match(await subject.inputValue(),/Hostinq/)
   assert.match(await text.inputValue(),/Hostinq seçməyə/)
   assert.equal(await p.evaluate(()=>window.calls.length),0)
   await text.fill('Salam! Hostinq seçimində sizə kömək edək?')
   await send.evaluate(b=>{b.click();b.click()})
   await p.getByText(/Accepted for sending/).waitFor()
   const approvals=await p.evaluate(()=>window.calls)
   assert.equal(approvals.length,1)
   assert.equal(approvals[0].body,'Salam! Hostinq seçimində sizə kömək edək?')
   assert.equal(approvals[0].decision,'approve')
   assert.deepEqual(errors,[])
   console.log(width,'registration approval and edited message passed')
   await p.evaluate(async()=>{
     const {showCustomer}=await import('/customer.mjs')
     const profile={account:'1',phone:'994500000000',visits:[],conversations:[],services:{}}
     const data={version:1,profile,canApprove:true,recommendedChannel:'whatsapp'}
     const deal={account:'1',id:1,version:1,stage:'lapsed',product:'hosting'}
     showCustomer(document.querySelector('#box'),data,deal,false)
   })
   await p.locator('[data-approvals="1"]').waitFor()
   assert.equal(await p.locator('[data-channel=whatsapp],a[href*="wa.me"]').count(),0)
   await p.evaluate(async()=>{
     const {showCustomer}=await import('/customer.mjs')
     const profile={account:'1',phone:'994500000000',visits:[],conversations:[],services:{}}
     const signup={channel:'whatsapp',topic:'hosting',draft:'Kömək lazımdır?'}
     const data={version:1,profile,signup,contactKey:'fixture',canApprove:true,recommendedChannel:'whatsapp',channels:{whatsapp:'live'}}
     const deal={account:'1',id:1,version:1,stage:'opportunity',product:'hosting'}
     showCustomer(document.querySelector('#box'),data,deal,false,async()=>Response.json({status:'prepared'}))
   })
   await text.fill('Approved text')
   await send.click()
   const handoff=p.getByRole('link',{name:'Open WhatsApp'})
   assert.equal(new URL(await handoff.getAttribute('href')).searchParams.get('text'),'Approved text')
   assert.deepEqual(errors,[])
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.log(e.message.slice(0,220));process.exitCode=1})
