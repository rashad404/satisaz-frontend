const {chromium}=require('../../../sayt/site-frontend/node_modules/playwright')
const assert=require('node:assert/strict')
const origin='http://127.0.0.1:3913'
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  const now=1800000000
  const line={kind:'new',stage:'abandoned',checkout:now-3700,cartPeriod:12,cartRevision:3,cartPhase:'active',account:'101',
    due:now-1900,opened:now-3700,last:now-3700,status:'open',history:[{event:'cart_active',at:now-3700}],followups:[]}
  const rows=[{...line,id:1,product:'hosting'},{...line,id:2,product:'email'},
    {...line,id:3,product:'support',status:'closed',cartPhase:'pending',stage:'payment_pending'}]
  try{
    for(const width of [390,1280]){
      const page=await browser.newPage({viewport:{width,height:840},colorScheme:width===390?'dark':'light'})
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.route('**/*',route=>{
        const req=route.request(),url=new URL(req.url())
        if(url.origin!==origin||req.method()!=='GET')return route.abort()
        if(url.pathname==='/api/sales')return route.fulfill({json:{sample:true,manager:true,workspace:'Fixture',rows,now,names:{101:'Fixture'},agents:{},reviews:[],drafts:[],visitors:[]}})
        return route.continue()
      })
      page.setDefaultTimeout(5000)
      await page.goto(origin+'/sales',{waitUntil:'domcontentloaded'})
      await page.locator('#stats [data-tab="abandoned"]').click()
      await page.getByText('Abandoned cart',{exact:true}).first().waitFor()
      assert.equal(await page.locator('#stats [data-tab="abandoned"] b').innerText(),'1')
      assert.equal(await page.locator('#results [data-id]').count(),2)
      assert.equal(await page.locator('#results [data-id="3"]').count(),0)
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
      assert.deepEqual(errors,[])
      console.log(width,'one cart, two abandoned service lines, no pending order')
      await page.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
