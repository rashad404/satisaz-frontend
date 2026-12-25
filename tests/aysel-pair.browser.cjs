// Browser contract: both live Next apps, simulated API delivery. No provider calls.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const tenant=Number(process.env.NEXT_PUBLIC_SAYT_SALES_TENANT_ID||5)
const web='http://127.0.0.1:3001',desk='http://127.0.0.1:3113'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1500,height:850}})
  const customer=await browser.newPage({viewport:{width:1360,height:850}})
  let activeGen=0,command,delivery,revision=0,panel,turn,human=false,generation=1
  const errors=[]
  for(const page of [p,customer]){
    page.setDefaultTimeout(18000)
    await page.addInitScript(()=>window.addEventListener('unhandledrejection',e=>console.warn('Rejected',e.reason?.target?.constructor?.name,e.reason?.type)))
    page.on('console',msg=>{if(msg.text().startsWith('Rejected'))console.log(page.url(),msg.text())})
    page.on('pageerror',e=>{console.warn(page.url(),e.stack?.slice(0,180));errors.push(e.message)})
  }
  const state=()=>({turn,generation,human,pending:[],messages:[],revision,command})
  await customer.addInitScript(()=>{sessionStorage.setItem('aysel.claude','on');localStorage.setItem('sayt.aysel.muted','true')})
  await customer.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.pathname==='/api/aysel/live'){
    const data=r.request().postDataJSON()
    if(data.action==='ask'){
      turn=data.requestId
      return r.fulfill({json:{state:state(),result:{status:'ready',view:'hosting',language:'en',plan:'none',cycle:'year',guide:[],reply:'Hosting plans',parameters:{domain:'',service:'none',controlPanel:'none',line:0,nameservers:[]}}}})
    }
    if(data.action==='panel'){
      console.log('panel',data.generation,data.revision,data.outcome,data.panel.component)
      activeGen=data.generation
      if(JSON.stringify(data.panel)!==JSON.stringify(panel)){panel=data.panel;revision++}
      if(command&&data.ack===command.id){delivery=data.outcome;command=null}
    }
    return r.fulfill({json:state()})
   }
   if([web,'http://127.0.0.1:8001'].includes(u.origin)&&r.request().method()==='GET')return r.continue()
   return r.abort()
  })
  await customer.goto(web+'/aysel',{waitUntil:'domcontentloaded',timeout:30000})
  await customer.locator('[data-provider=claude]').waitFor({timeout:6500}).catch(async e=>{console.log((await customer.locator('body').innerText()).slice(0,180));throw e})
  const input=customer.locator('textarea[data-chat]')
  await input.fill('Show hosting');await input.press('Enter')
  await customer.locator('[data-plan-key="hosting:13"]').waitFor()
  const row={id:2,status:'active',tenant_id:tenant,updated_at:new Date().toISOString(),created_at:new Date().toISOString(),
    visitor:{id:2,name:'Agent Test'},metadata:{channel:'aysel'},handler_type:'ai',messages:[],last_message:{sender_type:'visitor',content:'Hosting'}}
  await p.addInitScript(()=>localStorage.setItem('token','fixture'))
  await p.route('**/*',r=>{
   const req=r.request(),url=new URL(req.url()),path=url.pathname
   if([desk,web].includes(url.origin)&&req.method()==='GET')return r.continue()
   if(url.hostname!=='127.0.0.1')return r.abort()
   const headers={'Access-Control-Allow-Origin':desk,'Access-Control-Allow-Headers':'authorization,content-type,accept,x-requested-with','Access-Control-Allow-Methods':'GET,POST,OPTIONS'}
   if(req.method()==='OPTIONS')return r.fulfill({headers,status:204})
   const reply=data=>r.fulfill({headers,json:{status:'success',data}})
   if(path.endsWith('/tenants/'+tenant))return reply({id:tenant,name:'Sayt.az',slug:'sayt-az',role:'admin',is_owner:true})
   if(path.endsWith('/conversations'))return reply({data:[row],current_page:1,last_page:1})
   if(path.endsWith('/conversations/2'))return reply(row)
   if(path.endsWith('/aysel-web')){
    const data=req.postDataJSON()
    if(data.action==='take'||data.action==='release'){human=data.action==='take';generation++}
    if(data.action==='guide'){console.log('guide',data.command);assert(human);delivery='pending';command={...data.command,id:crypto.randomUUID(),revision}}
    return r.fulfill({headers,json:{generation,human,mine:human,workspace:{connection:!human||activeGen===generation?'live':'offline',history:panel?[{panel,revision,at:Date.now()/1000}]:[],delivery},messages:[{id:1,type:'visitor',text:'Show hosting',at:Date.now()/1000}]}})
   }
   return reply([])
  })
  await p.goto(desk+'/en/workspaces/'+tenant+'/inbox',{waitUntil:'domcontentloaded',timeout:45000})
  await p.getByRole('button',{name:/Agent Test/}).click()
  const view=p.frameLocator('iframe[title="Customer workspace"]')
  await view.locator('[data-plan-key="hosting:14"]').waitFor()
  const btn=name=>p.getByRole('button',{name,exact:true})
  assert.equal(await p.locator('.satis-top:visible').count(),0)
  await btn('Take over').click()
  await btn('Show tools').click()
  await view.locator('[data-plan-key="hosting:14"] h2').click()
  await p.getByPlaceholder('Write a tip').fill('Two sites fit here')
  await btn('Show tip').click()
  await customer.getByText('Two sites fit here').waitFor()
  await p.getByText('Applied',{exact:true}).waitFor()
  await p.getByLabel('Second plan').selectOption('hosting:13')
  await btn('Compare').click()
  await customer.locator('[data-compare=true]').first().waitFor()
  assert.equal(await customer.locator('[data-compare=true]').count(),2)
  await btn('Domain').click()
  await customer.locator('input[name=label]').waitFor()
  await p.getByPlaceholder('example.az').fill('example.az')
  await btn('Prefill domain').click()
  await customer.waitForFunction(()=>document.querySelector('input[name=label]')?.value==='example.az')
  assert(!JSON.stringify(panel).includes('example.az'))
  await btn('Return to Aysel').click()
  await btn('Take over').waitFor()
  assert.deepEqual(errors,[])
  console.log('Customer and staff pages, shared picker, bubble, comparison, acknowledgement and handback passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,500));process.exitCode=1})
