// Browser contract: both live Next apps, simulated API delivery. No provider calls.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const tenant=Number(process.env.NEXT_PUBLIC_SAYT_SALES_TENANT_ID||5)
const {localHost}=require('../components/chat/localOrigins.mjs')
const host=localHost(process.env.SAYTAZ_HOST)
const web='http://'+host+':3001',desk='http://'+host+':3113'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--unsafely-treat-insecure-origin-as-secure='+web+','+desk]})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:850}})
  const customer=await browser.newPage({viewport:{width:1360,height:850}})
  let activeGen=0,command,delivery,revision=0,panel,turn,human=false,generation=1
  let cartPanel,removals=0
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
   if([web,'http://'+host+':8001'].includes(u.origin)&&r.request().method()==='GET')return r.continue()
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
   if(url.hostname==='fonts.googleapis.com'&&req.resourceType()==='stylesheet')return r.fulfill({contentType:'text/css',body:''})
   if(url.hostname!==host)return r.abort()
   const headers={'Access-Control-Allow-Origin':desk,'Access-Control-Allow-Headers':'authorization,content-type,accept,x-requested-with','Access-Control-Allow-Methods':'GET,POST,OPTIONS'}
   if(req.method()==='OPTIONS')return r.fulfill({headers,status:204})
   const reply=data=>r.fulfill({headers,json:{status:'success',data}})
   if(path.endsWith('/tenants/'+tenant))return reply({id:tenant,name:'Sayt.az',slug:'sayt-az',role:'admin',is_owner:true})
   if(path.endsWith('/conversations'))return reply({data:[row],current_page:1,last_page:1})
   if(path.endsWith('/conversations/2'))return reply(row)
   if(path.endsWith('/aysel-web')){
    const data=req.postDataJSON()
    if(data.command?.type==='cartRemove')removals++
    if(data.action==='take'||data.action==='release'){human=data.action==='take';generation++}
    if(data.action==='guide'){console.log('guide',data.command);assert(human);delivery='pending';command={...data.command,id:crypto.randomUUID(),revision}}
    return r.fulfill({headers,json:{generation,human,mine:human,workspace:{connection:!human||activeGen===generation?'live':'offline',history:panel?[{panel:cartPanel||panel,revision,at:Date.now()/1000}]:[],delivery},messages:[{id:1,type:'visitor',text:'Show hosting',at:Date.now()/1000}]}})
   }
   return reply([])
  })
  await p.goto(desk+'/en/workspaces/'+tenant+'/inbox',{waitUntil:'domcontentloaded',timeout:45000})
  await p.getByRole('button',{name:/Agent Test/}).click()
  const view=p.frameLocator('iframe[title="Customer workspace"]')
  await view.locator('[data-plan-key="hosting:14"]').waitFor()
  const btn=name=>p.getByRole('button',{name,exact:true})
  assert.equal(await p.getByRole('searchbox').count(),0)
  assert.equal(await p.getByRole('link',{name:'Dashboard'}).count(),0)
  await btn('Take over').click()
  await btn('Show tools').click()
  await view.locator('[data-plan-key="hosting:14"] h2').click()
  await p.getByPlaceholder('Write a tip').fill('Two sites fit here')
  await btn('Show tip').click()
  await customer.getByText('Two sites fit here').waitFor()
  await p.getByText('Applied',{exact:true}).waitFor()
  if(process.env.PREVIEW_DIR)await p.addStyleTag({content:'nextjs-portal{display:none!important}'})
  if(process.env.PREVIEW_DIR){
    await btn('Hide tools').click()
    for(const width of [1440,375]){
      await p.setViewportSize({width,height:900})
      await p.waitForTimeout(700)
      await p.screenshot({path:process.env.PREVIEW_DIR+'/thread-'+width+'.png'})
    }
    await p.setViewportSize({width:1440,height:900})
    await btn('Show tools').click()
  }
  await p.getByLabel('Second plan').selectOption('hosting:13')
  await btn('Compare').click()
  await customer.locator('[data-compare=true]').first().waitFor()
  assert.equal(await customer.locator('[data-compare=true]').count(),2)
  await btn('Domain').click()
  await customer.locator('input[name=label]').waitFor()
  const label=view.locator('input[name=label]')
  await btn('Expand').click()
  await btn('Hide tools').click()
  await label.fill('temporary')
  await customer.waitForFunction(()=>document.querySelector('input[name=label]')?.value==='temporary')
  await label.fill('')
  await customer.waitForFunction(()=>document.querySelector('input[name=label]')?.value==='')
  await btn('Show tools').click()
  await btn('Collapse').click()
  await label.fill('example')
  await view.locator('select[name=extension]').selectOption('.com')
  await customer.waitForFunction(()=>document.querySelector('input[name=label]')?.value==='example'&&document.querySelector('select[name=extension]')?.value==='.com')
  assert(!JSON.stringify(panel).includes('example'))
  await p.getByLabel('Target',{exact:true}).selectOption('domainSearch')
  await btn('Pick target').click()
  await label.click()
  await btn('Arrow').click()
  await customer.locator('input[name=label][data-guided=arrow]').waitFor()
  await btn('Highlight').click()
  await customer.locator('input[name=label][data-guided]').waitFor()
  const styles=await customer.locator('input[name=label]').evaluate(el=>{
    const css=getComputedStyle(el);return [css.outlineStyle,parseFloat(css.borderRadius),parseFloat(css.paddingLeft)]
  })
  assert.equal(styles[0],'solid')
  assert.ok(styles[1]>=8&&styles[2]>=8)
  await customer.setViewportSize({width:375,height:810})
  assert.ok(await customer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await btn('Website').click()
  await view.locator('input[type=range]').waitFor()
  await view.locator('input[type=range]').evaluate(el=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'13')
    el.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await customer.waitForFunction(()=>document.querySelector('[data-step=calculator] input[type=range]')?.value==='13')
  // The cross-origin frame cannot open native confirmation dialogs.
  cartPanel={...panel,component:'cart',step:'cart',targets:['cartLine1'],cart:{visible:true,phase:'cart',unit:'AZN',
    total:1000,discount:0,issues:[],lines:[{service:'hosting',plan:'13',period:1,cents:1000}]}}
  revision++
  const remove=view.locator('[data-cue=cartLine1] button')
  await remove.waitFor()
  const decide=async accept=>{
    const handled=p.waitForEvent('dialog').then(dialog=>accept?dialog.accept():dialog.dismiss())
    await Promise.all([handled,remove.click()])
  }
  await decide(false)
  assert.equal(removals,0)
  const removed=p.waitForResponse(r=>r.url().endsWith('/aysel-web')&&r.request().method()==='POST'&&r.request().postDataJSON().command?.type==='cartRemove')
  await Promise.all([removed,decide(true)])
  assert.equal(removals,1)
  await btn('Return to Aysel').click()
  await btn('Take over').waitFor()
  assert.deepEqual(errors,[])
  console.log('Customer and staff pages, shared picker, bubble, comparison, acknowledgement and handback passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,500));process.exitCode=1})
