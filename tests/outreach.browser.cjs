const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
 for(const width of [390,1360]){
  const p=await browser.newPage({viewport:{width,height:850}})
  p.setDefaultTimeout(3500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',route=>{
    const file=new URL(route.request().url()).pathname.slice(1)
    if(!file)return route.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style><link rel="stylesheet" href="/dashboard.css"><div class="salesdesk"><div id="root"></div></div>
      <script type="module">import {mountOutreach} from '/outreach.mjs'
      const data={plans:[],pending:[],history:[],recent:[],library:[],offsets:{domain:[7,1],hosting:[3,1]},owner:true}
      window.show=tab=>mountOutreach(document.querySelector('#root'),async(path,options)=>{
        const {action,plan}=JSON.parse(options.body||'{}')
        if(action==='save')data.plans.push({id:1,definition:plan,status:'draft'})
        if(action==='preview')return Response.json({accounts:1,counts:{email:1,sms:1},excluded:{}})
        if(action==='scheduled')data.plans[0].status='scheduled'
        return Response.json(data)
      },tab,{})
      show('automations')</script>`})
    if(!/^[a-z]+\.(css|mjs)$/.test(file))return route.abort()
    return route.fulfill({contentType:file.endsWith('css')?'text/css':'application/javascript',body:fs.readFileSync(path.join(__dirname,'../components/sales',file))})
  })
  await p.goto('http://localhost/')
  const cmd=x=>p.locator('[data-cmd='+x+']').click()
  await cmd('simulate')
  assert.equal(await p.getByText('Automatic',{exact:true}).count(),2)
  assert.equal(await p.locator('[data-cmd=approve]').count(),0)
  await p.evaluate(()=>window.show('growth'))
  await cmd('create')
  for(const [name,value] of Object.entries({title:'<Test>',subject:'Welcome',body:'Salam',start:'2027-05-01T12:00'}))await p.locator('[name='+name+']').fill(value)
  await p.locator('[name=smsOn]').check()
  await p.locator('[name=sms]').fill('Salam')
  assert(await p.locator('dialog').evaluate(x=>x.scrollWidth<=x.clientWidth+1))
  await cmd('preview')
  await p.getByText(/1 eligible/).waitFor()
  await cmd('save')
  await p.getByText('<Test>').waitFor()
  await cmd('scheduled')
  await p.getByText(/scheduled · Email/).waitFor()
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log(width,'automatic expiry, campaign preview, save, schedule passed')
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
