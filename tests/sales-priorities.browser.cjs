const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const now=Date.parse('2026-12-21T09:00:00Z')/1000
const rows=['hosting','email'].map((product,i)=>({id:i+1,account:String(i+1),product,stage:'abandoned',checkout:now-4000,status:'open',opened:now-5000,due:now-300,history:[],followups:[],version:1}))
const board={rows,now,manager:true,canApprove:true,approvalStats:{approved:2,skipped:1,accepted:2,uncertain:0},agents:{},ledger:[],visitors:[],workspace:'Sample',names:{1:'Example A',2:'Example B'},priorities:[
 {deal:1,account:'1',stage:'abandoned',state:'checkout',product:'hosting',at:now-4000,facts:{topics:['hosting']},analysis:{intent:'hosting',why:'Compared hosting.',likelihood:'high',draft:'Salam, hostinq seçimi ilə bağlı kömək lazımdır?',action:'Review the order first.'}},
 {deal:2,account:'2',stage:'abandoned',state:'support',product:'email',at:now-5000,facts:{unanswered:true}},
 {account:'3',stage:'expiring',state:'renewal',product:'domain',at:1797864482,expires:Date.parse('2026-12-21T20:00:00Z')/1000}
]}
rows.push({...rows[0],id:3,account:'3',product:'domain',kind:'renewal',stage:'expiring',checkout:null,expires:board.priorities[2].expires})
Object.assign(board.priorities[2],{deal:3,decision:{state:'renewal',code:'ready',renewals:3,funded:false},facts:{recentOrders:['domain:renew','domain:renew','domain:renew'],recentTopUp:true},
 analysis:{likelihood:'high',why:'Repeated renewals',draft:'Example reminder',action:'Verify payment first.'}})
board.inspectable=true
board.visitors=[{account:'1',at:now-60,page:'/domain',action:'page',product:'domain'}]
board.anonymous=[[{page:'/web-hosting',at:now-180}]]
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 for(const width of [1360,390]){
  const p=await b.newPage({viewport:{width,height:800},colorScheme:'dark'})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',route=>{
    const file=new URL(route.request().url()).pathname.slice(1)
     if(!file)return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><link rel="stylesheet" href="/dashboard.css"><div id="app"></div><script type="module">import {mountSales} from "/dashboard.mjs";window.previewBoard='+JSON.stringify(board)+';mountSales(document.querySelector("#app"),()=>new Promise(resolve=>window.finishLoad=()=>resolve(Response.json(window.previewBoard))))</script>'})
    if(!/^[a-z]+\.(css|mjs)$/.test(file))return route.abort()
    return route.fulfill({contentType:file.endsWith('css')?'text/css':'application/javascript',body:fs.readFileSync(path.join(__dirname,'../components/sales',file))})
  })
  await p.goto('http://localhost/')
  const theme=()=>p.locator('.salesdesk').evaluate(el=>getComputedStyle(el).colorScheme)
  assert.equal(await theme(),'dark')
  await p.getByRole('button',{name:'Switch to light mode'}).click()
  assert.equal(await theme(),'light')
  await p.reload()
  assert.equal(await theme(),'light')
  await p.getByRole('button',{name:'Switch to dark mode'}).click()
  await p.emulateMedia({colorScheme:'light'})
  assert.equal(await theme(),'dark')
  assert(await p.locator('.salesSkeleton').isVisible())
  assert.equal(await p.locator('select:visible').count(),0)
  await p.evaluate(()=>window.finishLoad())
  const queue=p.locator('button.priorityRow')
  await queue.first().waitFor()
  assert.equal(await p.locator('[data-queue=ready]').getAttribute('aria-pressed'),'true')
  if(process.env.SALES_PREVIEW_DIR){
    await p.evaluate(()=>{
      Object.assign(window.previewBoard.names,{'1':'Elvin Əhmədov','2':'Aytən Hüseynova','3':'Tural Əliyev'})
      const names=['Nigar Əliyeva','Rauf Məmmədov','Ayla Həsənli','Samir Quliyev','Fidan Rzayeva','Orxan İsmayılov']
      for(const [i,name] of names.entries()){
        const row={account:String(i+10),product:i%2?'domain':'hosting',stage:'expiring',state:'renewal',deal:i+10,at:1797864482,expires:1797969600+i*86400,facts:{},decision:{state:'renewal',code:'ready'}}
        window.previewBoard.priorities.push(row)
        window.previewBoard.names[row.account]=name
      }
    })
    await p.locator('#refresh').click()
    await p.evaluate(()=>window.finishLoad())
    await p.waitForFunction(()=>document.querySelectorAll('button.priorityRow').length===1)
    await p.screenshot({path:path.join(process.env.SALES_PREVIEW_DIR,'priorities-'+width+'.png'),fullPage:true})
    await p.close()
    continue
  }
  assert(!await p.locator('#stats').isVisible())
  for(const name of ['Visitors','Support review','Campaigns'])assert.equal(await p.getByRole('button',{name,exact:true}).count(),0)
  assert(await p.getByRole('button',{name:'Aysel inspector',exact:true}).isVisible())
  await p.locator('nav [data-tab=activity]').click()
  await p.locator('[data-visitor="1"]').waitFor()
  await p.locator('.guests summary').click()
  assert(await p.getByText('/web-hosting',{exact:false}).first().isVisible())
  await p.locator('nav [data-tab=priority]').click()
  assert.equal(await p.locator('nav [aria-pressed=true]').getAttribute('data-tab'),'priority')
  assert.equal(await p.locator('[data-queue=ready]').getAttribute('aria-pressed'),'true')
  assert(await queue.first().isVisible())
  assert.equal(await p.locator('.approvalHistory[open]').count(),0)
  await p.locator('.approvalHistory summary').click()
  await p.getByText(/2 approved/).waitFor()
  assert(!await p.locator('.salesSkeleton').isVisible())
  await p.locator('#refresh').click()
  assert(await queue.first().isVisible())
  await p.evaluate(()=>window.finishLoad())
  await p.locator('[data-queue=review]').click()
  assert.match(await queue.first().innerText(),/Support first/)
  assert.equal(await queue.count(),1)
  await p.locator('[data-queue=ready]').click()
  assert.equal(await queue.filter({hasText:"Domain renewal"}).count(),0)
  await p.locator('[data-queue=""]').click()
  const renewal=await queue.filter({hasText:'Domain renewal'}).innerText()
  assert.match(renewal,/Tomorrow/)
  assert.match(renewal,/Automatic reminder/)
  assert.doesNotMatch(renewal,/08:48|14:00/)
  assert.doesNotMatch(renewal,/No customer activity|Verify payment first|Unassigned|AI estimate|Top-up needed/)
  await queue.filter({hasText:'Domain renewal'}).click()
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
  assert.equal(await p.locator('[data-queue=ready]').getAttribute('aria-pressed'),'true')
  await p.locator('[data-queue=""]').click()
  assert.equal(await queue.count(),3)
  assert.equal(await p.locator('.mast > b').count(),1)
  await p.evaluate(async()=>{
    const {mountSales}=await import('/dashboard.mjs')
    const root=document.createElement('div')
    root.id='embedded'
    document.body.replaceChildren(root)
    mountSales(root,async()=>Response.json(window.previewBoard),{standalone:false})
  })
  assert.equal(await p.locator('#embedded .mast > b').count(),0)
  assert(await p.locator('#embedded #brand').isVisible())
  assert.equal(await p.locator('#embedded #brand').evaluate(el=>getComputedStyle(el).borderLeftWidth),'0px')
  assert(await p.locator('#embedded #refresh').isVisible())
  assert.deepEqual(errors,[])
  console.log(width,'priority order, search filter, details, draft and navigation passed')
  await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.log(e.message.slice(0,360));process.exitCode=1})
