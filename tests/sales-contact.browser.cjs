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
     const data={version:1,profile}
     document.querySelector('dialog').showModal()
     showCustomer(document.querySelector('#box'),data,{account:'1',id:1,version:1,product:'hosting',stage:'expiring',expires},false,()=>Promise.resolve(Response.json({...data,held:!!window.hold})))
   })
   const text=p.locator('.contact textarea'),permission=p.locator('[data-permission]'),prepare=p.locator('[data-prepare]'),link=p.locator('[role=status] a')
   const subject=p.locator('[data-subject] input')
   assert.match(await subject.inputValue(),/demo.example/)
   await subject.fill('Updated & ready')
   await text.fill('Salam, sizə kömək edək?')
   await prepare.click()
   assert.equal(await link.count(),0)
   for(const channel of ['whatsapp','call','email']){
     await p.locator('[data-channel='+channel+']').click()
     assert.equal(await permission.isChecked(),false)
     assert.equal(await subject.isVisible(),channel==='email')
     await permission.check()
     await prepare.click()
     const url=new URL(await link.getAttribute('href'))
     if(channel==='email'){
       assert.equal(url.searchParams.get('subject'),'Updated & ready')
       assert.equal(url.searchParams.get('body'),'Salam, sizə kömək edək?')
     }else if(channel==='call')assert.equal(url.protocol,'tel:')
     else assert.equal(url.hostname,'wa.me')
     await permission.uncheck()
     assert.equal(await link.count(),0)
   }
   await p.evaluate(()=>window.hold=true)
   await permission.check()
   await prepare.click()
   await p.getByText(/Could not verify/).waitFor()
   assert.equal(await link.count(),0)
   assert.deepEqual(errors,[])
   console.log(width,'contact drafts, channel links, permission and hold checks passed without dispatch')
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.log(e.message.slice(0,220));process.exitCode=1})
