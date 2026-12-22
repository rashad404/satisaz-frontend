const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const now=1800000000
const rows=['hosting','email'].map((product,i)=>({id:i+1,account:String(i+1),product,stage:'abandoned',checkout:now-4000,status:'open',opened:now-5000,due:now-300,history:[],followups:[],version:1}))
const board={rows,now,manager:true,agents:{},ledger:[],visitors:[],workspace:'Sample',names:{1:'Example A',2:'Example B'},priorities:[
 {deal:1,account:'1',stage:'abandoned',state:'checkout',product:'hosting',at:now-4000,facts:{topics:['hosting']},analysis:{intent:'hosting',why:'Compared hosting.',likelihood:'high',draft:'Salam, hostinq seçimi ilə bağlı kömək lazımdır?',action:'Review the order first.'}},
 {deal:2,account:'2',stage:'abandoned',state:'support',product:'email',at:now-5000,facts:{unanswered:true}},
 {account:'3',stage:'expiring',state:'renewal',product:'domain',at:1797864482,expires:Date.parse('2026-12-21T20:00:00Z')/1000}
]}
rows.push({...rows[0],id:3,account:'3',product:'domain',kind:'renewal',stage:'expiring',checkout:null,expires:board.priorities[2].expires})
Object.assign(board.priorities[2],{deal:3,facts:{recentOrders:['domain:renew','domain:renew','domain:renew'],recentTopUp:true},
 analysis:{likelihood:'high',why:'Repeated renewals',draft:'Example reminder',action:'Verify payment first.'}})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 for(const width of [1360,390]){
  const p=await b.newPage({viewport:{width,height:800}})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',route=>{
    const file=new URL(route.request().url()).pathname.slice(1)
     if(!file)return route.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="/dashboard.css"><div id="app"></div><script type="module">import {mountSales} from "/dashboard.mjs";mountSales(document.querySelector("#app"),()=>new Promise(resolve=>window.finishLoad=()=>resolve(Response.json('+JSON.stringify(board)+'))))</script>'})
    if(!/^[a-z]+\.(css|mjs)$/.test(file))return route.abort()
    return route.fulfill({contentType:file.endsWith('css')?'text/css':'application/javascript',body:fs.readFileSync(path.join(__dirname,'../components/sales',file))})
  })
  await p.goto('http://localhost/')
  assert(await p.locator('.salesSkeleton').isVisible())
  assert.equal(await p.locator('select:visible').count(),0)
  await p.evaluate(()=>window.finishLoad())
  const queue=p.locator('button.priorityRow')
  await queue.first().waitFor()
  assert(!await p.locator('.salesSkeleton').isVisible())
  await p.locator('#refresh').click()
  assert(await queue.first().isVisible())
  await p.evaluate(()=>window.finishLoad())
  assert.match(await queue.first().innerText(),/Support first/)
  const renewal=await queue.filter({hasText:'Review renewal'}).innerText()
  assert.match(renewal,/22 Dec 2026/)
  assert.doesNotMatch(renewal,/08:48|14:00/)
  assert.match(renewal,/No customer activity recorded/)
  await queue.filter({hasText:'Review renewal'}).click()
  const card=p.locator('.priorityBrief')
  assert.match(await card.innerText(),/22 Dec 2026/)
  assert.match(await card.innerText(),/High/)
  assert.equal(await card.locator('.briefMetrics b').last().innerText(),'3')
  assert(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  assert.doesNotMatch(await card.innerText(),/Repeated renewals|Example reminder/)
  await card.locator('summary').click()
  assert.match(await card.innerText(),/Domain renewal ×3/)
  await p.keyboard.press('Escape')
  assert(await queue.evaluateAll(items=>items.every(el=>el.scrollWidth<=el.clientWidth+1)))
  await p.locator('#status').selectOption('checkout')
  assert.equal(await queue.count(),1)
  await queue.first().click()
  await p.locator('.priorityBrief').waitFor()
  assert.equal(await p.getByText(/Suggested wording/).count(),0)
  assert(!await p.getByText('Compared hosting.').isVisible())
  await p.locator('.priorityBrief summary').click()
  assert(await p.getByText('Compared hosting.').isVisible())
  await p.keyboard.press('Escape')
  await p.locator('nav [data-tab=activity]').click()
  await p.locator('nav [data-tab=priority]').click()
  assert.equal(await queue.count(),3)
  assert.deepEqual(errors,[])
  console.log(width,'priority order, search filter, details, draft and navigation passed')
  await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.log(e.message.slice(0,360));process.exitCode=1})
