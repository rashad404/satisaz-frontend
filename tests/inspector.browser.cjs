// Synthetic responses only. No admin credentials, account data or provider access.
const {chromium}=require('../../../sayt/site-frontend/node_modules/playwright')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:3013'
async function check(browser,width){
  const page=await browser.newPage({viewport:{width,height:820}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const turn={id:crypto.randomUUID(),chat:'demo',at:Date.now(),question:'Hello',recovery:'corrected',status:'ready',action:'stay',outcome:'displayed',ms:10,flagged:0}
  const detail={metrics:{status:'ready',action:'stay',ms:10,recovery:'corrected',attempts:2,reviewCodes:['unsupported_action']},retry:{reply:'Hi'},retryReview:'ok',question:'Hello',model:'test',reply:'Hi',
    prompt:{question:'Hello'},original:{reply:'Hi'},followUp:{text:'What can I help with?',delaySeconds:25}}
  await page.route('**/*',route=>{
    const r=route.request(),url=new URL(r.url())
    if(url.origin!==base)return route.abort()
    const path=url.pathname
    if(path==='/sales/api/board')return route.fulfill({json:{workspace:'Test',manager:true,inspectable:true,rows:[],reviews:[],drafts:[],agents:{},now:Date.now()/1000}})
    if(path.endsWith('/inspector'))return route.fulfill({json:{turns:[turn]}})
    if(path.endsWith('/'+turn.id)){
      if(r.method()==='POST')turn.flagged=Number(r.postDataJSON().flagged)
      return route.fulfill({json:{turn:{...turn,detail}}})
    }
    if(r.method()==='GET'&&['/sales','/dashboard.css','/local.mjs','/customer.mjs','/dashboard.mjs','/report.mjs','/priorities.mjs','/birthdays.mjs','/growth.mjs','/outreach.mjs','/timing.mjs','/contact.mjs','/approvals.mjs','/preview.mjs','/offer-code.mjs','/offer-messages.mjs','/offers.mjs','/offers.css'].includes(path))return route.continue()
    return route.abort()
  })
  page.setDefaultTimeout(4000)
  await page.goto(base+'/sales')
  const btn=name=>page.getByRole('button',{name,exact:true})
  await btn('Aysel inspector').click()
  await btn('Review issues').click()
  await page.locator('[data-turn]').filter({hasText:'Corrected'}).click()
  await page.getByText('unsupported_action',{exact:true}).waitFor()
  await page.getByText('Correction attempt',{exact:true}).click()
  await page.getByText(/What can I help/).waitFor()
  await btn('Flag for review').click()
  await btn('Remove flag').waitFor()
  assert.equal(turn.flagged,1)
  await btn('View conversation').click()
  await page.locator('[data-turn]').waitFor()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(errors,[])
  await page.close()
  console.log(width,'inspector, thread and flag checks passed')
}
;(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true})
  try{for(const width of [1360,390])await check(b,width)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
