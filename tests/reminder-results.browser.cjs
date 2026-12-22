const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(const width of [390,1360]){
   const p=await b.newPage({viewport:{width,height:820},colorScheme:width===390?'dark':'light'})
   p.setDefaultTimeout(4000)
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:3913'?r.continue():r.abort())
   await p.goto('http://127.0.0.1:3913/automation-test')
   await p.locator('[data-view=results]').click()
   const metric=k=>p.locator('[data-cmd=metric][data-key='+k+']')
   for(const [k,total] of Object.entries({all:'7',sent:'6',delivered:'4',unique:'3',clicks:'6',renewed:'1',revenue:'120.00 AZN'}))
     assert.equal(await metric(k).locator('strong').innerText(),total)
   await metric('revenue').click()
   assert.equal(await p.locator('.journeyEntry').count(),1)
   await p.locator('.journeyEntry').click()
   await p.locator('dialog').getByText('Renewed · 120.00 AZN').waitFor()
   await p.locator('dialog').getByText(/Salam!/).waitFor()
   await p.keyboard.press('Escape')
   await p.locator('[data-cmd=medium][data-key=sms]').click()
   assert.equal(await metric('all').locator('strong').innerText(),'3')
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert.deepEqual(errors,[])
   console.log(width,'email and SMS metrics, revenue details and saved copy passed')
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1})
