// Local Next build with intercepted requests. No credentials or outbound activity.
const assert=require('node:assert/strict')
const tenant=Number(process.env.NEXT_PUBLIC_SAYT_SALES_TENANT_ID||5)
const {chromium}=require('playwright')
const host=require('../components/chat/localOrigins.mjs').localHost(process.env.SAYTAZ_HOST)
const origin='http://'+host+':3113'
const now=Date.now()
function thread(id,name,box,subject,content,waiting=false){
 const at=new Date(now-id*65000).toISOString()
 return {id,status:'active',tenant_id:tenant,created_at:at,updated_at:at,unread_count:waiting?1:0,
  visitor:{id,name,email:box?'customer'+id+'@example.invalid':null,metadata:{}},
  metadata:box?{channel:'email',mailbox:box+'@sayt.az',subject,matched_account:'92',matched_name:name,reply_enabled:true}:{channel:'aysel'},
  handler_type:box?'human':'ai',last_message:{created_at:at,content,sender_type:waiting?'visitor':box?'agent':'ai'},
  messages:[{id:100+id,content,created_at:at,sender_type:'visitor',content_type:'text'}]}
}
const rows=[
 {id:5,status:'active',handler_type:'ai',visitor:{id:5,name:'Fresh chat'},metadata:{channel:'aysel'},created_at:'2026-12-24T18:13:50Z'},
 {id:6,status:'active',handler_type:'ai',visitor:{id:6,name:'No date'},metadata:{channel:'aysel'},updated_at:'invalid'},

 thread(1,'Leyla Əliyeva','support','Hosting renewal','Can I renew for another year?',true),
 thread(2,'Murad Abbasov',null,'','The Starter plan includes five mailboxes.'),
 thread(3,'Aysu Quliyeva','sales','Business email for our team','We need ten mailboxes.',true),
 {...thread(4,'Elvin Vəliyev','support','Domain transfer','We received your documents.'),pending_questions:1,overdue:true}
]
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--unsafely-treat-insecure-origin-as-secure='+origin]})
 try{
 for(const width of [1440,375]){
  const p=await browser.newPage({viewport:{width,height:840},colorScheme:width===375?'dark':'light'})
  p.setDefaultTimeout(8500)
  const errors=[]
  const commands=[]
  let taken=false, snapshots=0, domainInput='test', suffix='.com.az'
  let answered=false,approved=0,prepared=0,guidance
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    localStorage.setItem('token','local-inbox-fixture')
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copiedThread=text}}})
  })
  await p.route('**/*',r=>{
   const req=r.request(),url=new URL(req.url()),path=url.pathname
   if(/analytics|gtag|collect|pixel|beacon|doubleclick|facebook/i.test(url.href))return r.abort()
   if(url.origin==='http://'+host+':3001'&&req.method()==='GET'&&!path.startsWith('/api/'))return r.continue()
   if(url.origin===origin&&req.method()==='GET')return r.continue()
   if(url.hostname==='fonts.googleapis.com')return r.fulfill({contentType:'text/css',body:''})
   if(url.hostname!==host)return r.abort()
   const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Credentials':'true'}
   if(req.method()==='OPTIONS')return r.fulfill({headers:{...headers,'Access-Control-Allow-Headers':'authorization,content-type,accept,x-requested-with'},status:204})
   const reply=data=>r.fulfill({headers,json:{status:'success',data}})
   if(path.endsWith('/tenants/'+tenant))return reply({id:tenant,name:'Sayt.az',slug:'sayt-az',role:'admin',is_owner:true})
   if(path.endsWith('/conversations')){
    const tab=url.searchParams.get('tab')||''
    const search=url.searchParams.get('search')||''
    const filtered=rows.filter(x=>(!tab.includes('_email')||x.metadata.channel==='email')&&(!tab.includes('_web')||x.metadata.channel==='aysel')&&(!tab.endsWith('_reply')||x.unread_count)&&JSON.stringify(x).includes(search))
    return reply({data:filtered,current_page:1,last_page:1})
   }
   if(/conversations\/\d+$/.test(path))return reply(rows.find(x=>x.id===Number(path.split('/').at(-1))))
   if(path.endsWith('/aysel-web/pending'))return r.fulfill({headers,json:{items:[1,2,3].map(message=>({thread:2,message,question:'Question '+message,visitor:'Murad'}))}})
   if(path.endsWith('/aysel-web')){
     const body=req.postDataJSON()
     if(body.action==='take'||taken){
       taken=true
       if(body.action==='guide')commands.push(body.command)
       const panel={component:'domain',domain:'test.com.az',domainInput,availability:'taken',step:'domain',suffix,
         cycle:'year',targets:['domainSearch'],years:1,language:'az',theme:'light',prices:[]}
       const history=snapshots++>=2?[{panel,revision:suffix==='.net'?8:7,at:Math.floor(now/1000)}]:[]
       return r.fulfill({headers,json:{generation:2,human:true,mine:true,messages:[],pending:[],
         workspace:{connection:'offline',resumable:true,history,delivery:commands.length?'pending':null,
           replaceable:commands.at(-1)?.type==='editDomain'}}})
     }
     if(body.action==='redraft'){
       guidance=body.guidance
       prepared++
       return r.fulfill({headers,json:{group:['ready','clarify','human'][body.message-1],text:'Draft '+prepared,generation:1,proof:'preview'}})
     }
     if(body.action==='approve'){
       assert.equal(body.guidance,undefined)
       assert.equal(body.proof,'preview')
       assert.equal(body.text,'Updated answer')
       approved++
       return r.fulfill({headers,json:{}})
     }
     if(body.action==='resolve'){
       assert.equal(body.question,21)
       assert.equal(body.text,'Specific reply')
       answered=true
     }else assert.equal(body.action,'status')
     return r.fulfill({headers,json:{lead:{name:'Murad',email:'guest@example.invalid',interest:'hosting'},generation:1,human:false,pending:answered?[]:[{id:21,message:1,team:'technical',text:'Domain transfer?'}],
       messages:[{id:1,type:'ai',text:'example.com expires on 2027-06-20.',at:Math.floor(now/1000)}]}})
   }
   if(path.endsWith('/messages')&&req.method()==='POST')throw Error('Unexpected send')
   return reply([])
  })
  await p.goto(origin+'/en/workspaces/'+tenant+'/inbox',{waitUntil:'domcontentloaded',timeout:30000})
  const btn=name=>p.getByRole('button',{name,exact:true})
  const person=name=>p.getByRole('button',{name:new RegExp(name)})
  await person('Leyla').waitFor()
  if(process.env.CHECK_TAKEOVER){
   await person('Murad').click()
   await btn('Take over').click()
   await p.getByText(/Waiting for the customer/).waitFor()
   const view=p.frameLocator('iframe[title="Customer workspace"]')
   await view.getByText('test.com.az',{exact:true}).waitFor({timeout:25000})
   await view.locator('main[data-living] img[src="/aysel-portrait.webp"]').waitFor({state:'visible',timeout:2500})
   assert.equal(await view.locator('select[name=extension]').inputValue(),'.com.az')
   assert.equal(await view.locator('input[name=label]').inputValue(),'test')
   domainInput='next'
   await view.locator('input[name=label]').evaluate(async el=>{
     for(let i=0;i<80&&el.value!=='next';i++)await new Promise(resolve=>setTimeout(resolve,100))
   })
   assert.equal(await view.locator('input[name=label]').inputValue(),'next')
   suffix='.net'
   await view.locator('select[name=extension] option:checked').filter({hasText:/^\.net$/}).waitFor({state:'attached'})
   assert.equal(await view.locator('select[name=extension]').inputValue(),'.net')
   if(process.env.PREVIEW_DIR)await view.locator('main').screenshot({path:process.env.PREVIEW_DIR+'/mirror-'+width+'.png'})
   await view.locator('input[name=label]').fill('test1')
   for(let i=0;i<40&&!commands.length;i++)await p.waitForTimeout(100)
   assert.deepEqual(commands[0],{type:'editDomain',target:'test1',other:'.net'})
   if(width===375)await view.locator('input[name=label]').press('Enter')
   else await view.getByRole('button',{name:'Domeni yoxla'}).click()
   for(let i=0;i<40&&commands.length<2;i++)await p.waitForTimeout(100)
   assert.deepEqual(commands[1],{type:'searchDomain',target:'test1.net'})
   assert.deepEqual(errors,[])
   console.log(width,'offline takeover sends edit then search while waiting for delivery')
   await p.close()
   continue
  }
  const checkPointers=async()=>{
    const missed=await p.locator('a[href]:visible,button:enabled:visible,select:enabled:visible,summary:visible,[role=button]:visible').evaluateAll(nodes=>
      nodes.filter(el=>el.getAttribute('aria-disabled')!=='true'&&getComputedStyle(el).cursor!=='pointer').map(el=>el.getAttribute('aria-label')||el.tagName))
    assert.deepEqual(missed,[])
  }
  await checkPointers()
  const order=await p.getByRole('button',{name:/Leyla|Murad|Aysu|Elvin/}).allTextContents()
  assert.ok(order.findIndex(row=>row.includes('Leyla'))<order.findIndex(row=>row.includes('Elvin')))
  assert.match(await person('Fresh chat').locator('../..').locator('time').getAttribute('title'),/22:13 Baku/)
  assert.match(await person('Fresh chat').locator('../..').locator('time').innerText(),/22:13/)
  for(const id of [1,2]){
    const copy=btn('Copy conversation ID '+id)
    assert.equal(await copy.innerText(),'#'+id)
    await copy.click()
    assert.equal(await p.evaluate(()=>window.copiedThread),String(id))
    assert.ok(await p.getByRole('searchbox').isVisible())
  }
  await p.evaluate(()=>{window.copiedThread=null})
  assert.equal(await person('No date').locator('../..').locator('time').count(),0)
  if(process.env.PREVIEW_DIR)await p.addStyleTag({content:'nextjs-portal{display:none!important}'})
  if(process.env.PREVIEW_DIR)await p.screenshot({path:process.env.PREVIEW_DIR+'/satis-list-'+width+'.png'})
  await btn('Needs reply').click()
  await btn('Re-evaluate all pending questions').click()
  const dialog=p.getByRole('dialog')
  await dialog.getByText('Needs a person',{exact:false}).waitFor()
  assert.equal(await dialog.locator('textarea').count(),3)
  assert.equal(approved,0)
  await p.keyboard.press('Escape')
  await person('Murad').waitFor({state:'hidden'})
  assert.equal(await person('Aysu').count(),1)
  await btn('Needs reply').click()
  await btn('Email').click()
  await p.getByRole('searchbox').fill('Hosting')
  await person('Aysu').waitFor({state:'hidden'})
  await person('Leyla').click()
  await p.locator('a[href$="/admin/users/92"]').waitFor()
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  if(process.env.PREVIEW_DIR)await p.screenshot({path:process.env.PREVIEW_DIR+'/satis-inbox-'+width+'.png'})
  assert(!await p.getByRole('searchbox').isVisible())
  await btn('Back to conversations').click()
  assert.equal(await p.getByRole('searchbox').inputValue(),'Hosting')
  await p.getByRole('searchbox').fill('')
  await btn('Aysel').first().click()
  await person('Murad').click()
  await btn('Take over').waitFor()
  await p.getByRole('link',{name:'guest@example.invalid'}).waitFor()
  if(process.env.LEAD_CAPTURE)await p.screenshot({path:process.env.LEAD_CAPTURE+width+'.png'})
  await btn('Copy conversation ID 2').click()
  assert.equal(await p.evaluate(()=>window.copiedThread),'2')
  const transcript=await p.getByRole('log').innerText()
  assert.match(transcript,/example\.com expires/)
  assert.doesNotMatch(transcript,/\[site0\]/)
  assert(!await p.getByRole('searchbox').isVisible())
  assert.equal(await p.getByRole('link',{name:'Dashboard'}).count(),0)
  assert.equal((await btn('Back to conversations').boundingBox()).y<80,true)
  const prior=prepared
  await btn('Guide Aysel').last().click()
  await dialog.locator('textarea').fill('Check the transfer stage first')
  assert.equal(prepared,prior)
  await btn('Draft reply').click()
  await btn('Send as Aysel').waitFor()
  assert.equal(guidance,'Check the transfer stage first')
  assert.equal(approved,0)
  await btn('Close').click()
  await btn('Ask Aysel again').last().click()
  await btn('Regenerate').click()
  await dialog.locator('textarea').fill('Updated answer')
  assert.equal(approved,0)
  await btn('Send as Aysel').click()
  await dialog.getByText('Sent',{exact:true}).waitFor()
  assert.equal(approved,1)
  await btn('Close').click()
  await btn('Answer').click()
  await p.getByRole('textbox').last().fill('Specific reply')
  await btn('Send').click()
  await btn('Answer').waitFor({state:'hidden'})
  assert(answered)

  assert(await btn('Take over').isVisible())
  await btn('Back to conversations').click()
  await person('Murad').waitFor()
  if(width===375)await p.locator('[aria-controls="workspace-menu"]').click()
  await p.getByRole('link',{name:'Dashboard',exact:true}).click()
  await p.getByRole('link',{name:/Reply to the next message/}).click()
  await btn('Back to conversations').waitFor()
  assert.equal(await p.locator('.satis-top').count(),0)
  await btn('Back to conversations').click()

  await p.goto(origin+'/workspaces/'+tenant+'/inbox',{waitUntil:'domcontentloaded',timeout:30000})
  await person('Murad').click()
  await btn('Söhbətlərə qayıt').waitFor()
  await checkPointers()
  assert.equal(await p.locator('.satis-top').count(),0,'Azerbaijani URL must also hide navigation')
  await p.goto(origin+'/en',{waitUntil:'networkidle',timeout:30000})
  await p.getByRole('button',{name:/Solo/}).click()
  await p.getByText(/If you work solo/).waitFor()
  await p.getByRole('button',{name:/Team 10/}).click()
  await p.getByText(/For your team/).waitFor()
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log(width,'filtered inbox, email account, search and Aysel takeover control passed')
  await p.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1})
