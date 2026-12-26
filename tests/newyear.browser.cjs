const {chromium}=require('playwright')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const templates=JSON.parse(execFileSync('php',['-r',String.raw`
require 'vendor/autoload.php';
foreach(['hosting','email','support'] as $service){
    $result[$service]=['copy'=>App\Services\Sales\NewYearCampaign::copy($service,'email'),
    'sms'=>App\Services\Sales\NewYearCampaign::copy($service,'sms')['body']];
}
echo json_encode($result);`],{cwd:__dirname+'/../../backend'}))
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(const width of [375,1280]){
   const page=await b.newPage({viewport:{width,height:820}})
   page.setDefaultTimeout(4500)
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.route('**/*',async r=>{
     const u=new URL(r.request().url())
     if(u.origin==='http://127.0.0.1:3001'&&u.pathname.startsWith('/campaigns/2027/'))return r.continue()
     if(u.origin!=='http://127.0.0.1:3913'||r.request().method()!=='GET')return r.abort()
     if(u.pathname!=='/campaign-test.mjs')return r.continue()
     const resp=await r.fetch()
     const body=(await resp.text()).replace("if(action==='growth')",`if(action==='newYearPreview')return Response.json(${JSON.stringify(templates)}[JSON.parse(opt.body).target]);if(action==='growth')`)
     await r.fulfill({response:resp,body})
   })
   await page.goto('http://127.0.0.1:3913/campaign-test')
   await page.locator('[data-cmd=ny]').click()
   for(const [key,amount] of [['hosting',73],['email',153],['support',1021]]){
      await page.locator('[name=target]').selectOption(key)
      await page.getByText('See festive email',{exact:false}).click()
      await page.frameLocator('iframe').getByText(RegExp(amount+' ₼')).last().waitFor()
      assert(await page.locator('dialog[open]').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   }
   assert.deepEqual(errors,[])
   console.log(width,'holiday editor and three real HTML templates verified')
 }
 }finally{await b.close()}
})()
