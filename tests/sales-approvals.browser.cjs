const assert=require('node:assert/strict')
const {chromium}=require('../../../sayt/site-frontend/node_modules/playwright')
const fs=require('node:fs'),path=require('node:path')
const base='http://127.0.0.1:3913'
async function run(){
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const [width,owner] of [[1280,false],[390,true],[1280,true]]){
   const page=await browser.newPage({viewport:{width,height:860},colorScheme:width===390?'dark':'light'})
   const now=1800000000
   const board={workspace:'Sayt.az',manager:true,canApprove:owner,rows:[],visitors:[],priorities:[],ledger:[],now,agents:{},drafts:[],reviews:[]}
   const row={id:'a',account:'20',name:'Sample customer',kind:'cart',channel:'email',priority:'high',eligible:true,products:['hosting','email'],due:now-50,reason:'Two items left in the cart.'}
   let rows=[row,{...row,id:'b',account:'21',name:'Sample B',kind:'signup',eligible:false,block:'No verified channel'},{...row,id:'c',account:'22',name:'Sample C',kind:'recovery',channel:'whatsapp'},{...row,id:'d',account:'23',name:'Sample D',kind:'cross_sell',channel:'call'}]
   let conflict=false,deny=false
   const history=[],requests=[],errors=[],external=[]
   page.setDefaultTimeout(3500)
   page.on('pageerror',e=>errors.push(e.message))
   await page.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url())
    if(url.origin!==base){external.push(url.hostname);return r.abort()}
    const file=url.pathname.slice(1)
    if(!file)return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/dashboard.css"><div id="sales"></div><script type="module" src="/preview.mjs"></script>'})
    if(/^[a-z]+\.(mjs|css)$/.test(file))return r.fulfill({contentType:file.endsWith('mjs')?'application/javascript':'text/css',body:fs.readFileSync(path.join(__dirname,'../components/sales',file))})
    if(file==='api/sales')return r.fulfill({json:board})
    if(file!=='api/sales/outreach')return r.abort()
    const body=req.postDataJSON()
    requests.push(body)
    if(deny)return r.fulfill({status:403})
    if(body.action==='followups')return r.fulfill({json:{owner:true,rows,history,now,live:history.length>0}})
    const item=rows.find(x=>x.id===body.id)
    const channel=body.channel||item.channel
    const recipient=channel==='email'?'demo@example.invalid':'+994500000000'
    if(body.action==='followupDraft')return r.fulfill({json:{...item,channel,recipient,subject:channel==='email'?'A helpful subject':'',body:'A personal note',mode:!item.eligible?'blocked':['call','whatsapp'].includes(channel)?'manual':'preview',stamp:'abc',source:'template',channels:['email','call','whatsapp','sms'].map(k=>({channel:k,eligible:item.eligible,block:item.block,recipient}))}})
    if(body.action==='followupDecision'){
      if(conflict)return r.fulfill({status:409})
      const status=body.decision==='skip'?'skipped':body.mode==='manual'?'prepared':'preview'
      history.push({...item,status,at:now})
      rows=rows.filter(x=>x.id!==item.id)
      return r.fulfill({json:{status}})
    }
    return r.abort()
   })
   await page.goto(base)
   await page.locator('#areas [data-tab=priority]').waitFor()
   const tab=page.locator('#areas [data-tab=approvals]')
   if(!owner){assert.equal(await tab.count(),0);assert.equal(requests.length,0);await page.close();continue}
   await tab.click()
   const queue=page.locator('.approvalQueue')
   const dialog=page.locator('dialog[open]')
   const rowFor=name=>queue.locator('[data-proposal]').filter({hasText:name})
   await rowFor('Sample customer').waitFor()
   assert.equal(requests.length,1)
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await rowFor('Sample customer').click()
   await dialog.getByText('demo@example.invalid',{exact:true}).waitFor()
   assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth))
   await dialog.locator('textarea').fill('Edited body')
   await dialog.locator('[name=subject]').fill('Edited subject')
    await dialog.locator('[data-medium=sms]').click()
    await dialog.getByText('+994500000000',{exact:true}).waitFor()
    assert.equal(await dialog.locator('[name=subject]').count(),0)
    await dialog.locator('textarea').fill('Gün')
    assert(await dialog.locator('[data-approve]').isDisabled())
    await dialog.locator('textarea').fill('Gun')
    assert(await dialog.locator('[data-approve]').isEnabled())
    await dialog.locator('[data-medium=email]').click()
    assert.equal(await dialog.locator('[name=subject]').inputValue(),'Edited subject')
   await page.evaluate(()=>document.querySelector('#refresh').click())
   assert.equal(await dialog.locator('textarea').inputValue(),'Edited body')
   conflict=true
   await dialog.locator('[data-approve]').click()
   await dialog.locator('[data-reload]').waitFor()
   assert.equal(await dialog.locator('textarea').inputValue(),'Edited body')
   assert(await dialog.locator('[data-approve]').isDisabled())
    const submitted=requests.findLast(r=>r.action==='followupDecision')
    assert.equal(submitted.subject,'Edited subject')
    assert.equal(submitted.body,'Edited body')
   conflict=false
   await dialog.locator('[data-reload]').click()
   await dialog.locator('[data-approve]:enabled').waitFor()
   await dialog.locator('[data-approve]').evaluate(b=>{b.click();b.click()})
   await dialog.getByText(/Preview recorded/).waitFor()
   assert.equal(requests.filter(r=>r.action==='followupDecision').length,2)
   await page.keyboard.press('Escape')
   await queue.locator('[data-scope=blocked]').click()
   await rowFor('Sample B').click()
   await dialog.locator('textarea').waitFor()
   assert.equal(await dialog.locator('[data-approve]:enabled').count(),0)
   await dialog.locator('[data-skip-approval]').click()
   await dialog.getByText(/Skipped/).waitFor()
   await page.keyboard.press('Escape')
   await queue.locator('[data-scope=ready]').click()
   await rowFor('Sample C').click()
   await dialog.locator('textarea').fill('Approved text')
   assert.equal(await dialog.locator('a').count(),0)
   await dialog.locator('[data-approve]').click()
   const link=dialog.getByRole('link',{name:'Open WhatsApp'})
   await link.waitFor()
   assert.equal(new URL(await link.getAttribute('href')).searchParams.get('text'),'Approved text')
   assert.deepEqual(external,[])
   await page.keyboard.press('Escape')
   await rowFor('Sample D').click()
   await dialog.locator('[data-approve]').click()
   await dialog.getByText(/Call guide approved/).waitFor()
   assert.equal(await dialog.locator('a').count(),0)
   await page.keyboard.press('Escape')
   await queue.locator('[data-scope=history]').click()
   await queue.getByText(/Preview recorded/).first().waitFor()
    await queue.locator('select').selectOption('cart')
    assert.equal(await queue.locator('.approvalRow').count(),1)
    await queue.locator('input').fill('#22')
    await queue.getByText('No matches.').waitFor()
   deny=true
   await page.locator('#refresh').click()
   await page.getByText(/access unavailable/i).waitFor()
   assert.deepEqual(errors,[])
   assert.deepEqual(external,[])
   console.log(width,'OK')
   await page.close()
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
