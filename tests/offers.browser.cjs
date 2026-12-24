const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const product={key:'hosting',monthly:true,price:1000,totalCost:350,loss:350,why:'Active domain, no active hosting here',basis:'Repeat renewals',value:1000,pay:0,percent:100}
const rows=Array.from({length:16},(_,i)=>({id:String(i+1),name:i?'Demo customer '+(i+1):'Novruzova Gunay',status:'policy',options:[product,{key:'voucher',value:500}],channels:['email','sms'],verified:[],facts:{active:['domain'],renewals:3,spent:140,days:35,views:[],topics:[]},reason:product.why}))
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    for(const width of [1360,390]){
      const page=await browser.newPage({viewport:{width,height:880},colorScheme:width===390?'dark':'light'})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      let calls=0,last
      await page.route('**/*',async route=>{
        const url=new URL(route.request().url())
        if(url.origin!=='http://127.0.0.1:3013')return route.abort()
        if(url.pathname==='/sales/api/board')return route.fulfill({json:{local:true}})
        if(!url.pathname.startsWith('/sales/api'))return route.continue()
        last=route.request().postDataJSON()
        if(last.action!=='offerLab')return route.abort()
        if(last.ask){
          calls++
          if(calls===2)return route.fulfill({status:503})
          return route.fulfill({json:{choice:1,writing:{email:'Yeni yaşınız sizə uğur gətirsin!',sms:'Gözəl günlər arzulayırıq!'},reason:'Flexible gift',row:rows[0]}})
        }
        return route.fulfill({json:{preview:true,value:16000,left:84000,counts:{policy:16,skip:0,greeting:0,budget:0,review:0},rows:last.solo?[rows[0]]:rows}})
      })
      page.setDefaultTimeout(5000)
      await page.goto('http://127.0.0.1:3013/sales/offers')
      await page.waitForSelector('#ask')
      assert.equal(calls,0)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(process.env.OFFER_CAPTURE)await page.screenshot({path:process.env.OFFER_CAPTURE+width+'.png'})
      await page.getByText('Ad gününüz mübarək, Günay!',{exact:true}).first().waitFor()
      await page.click('[data-channel="sms"]')
      assert.match(await page.locator('.offerSms').innerText(),/Gunay/)
      await page.click('[data-channel="email"]')
      await page.fill('#search','Gunay')
      await page.click('#solo')
      await page.waitForSelector('#batch')
      assert.equal(last.solo,'1')
      await page.selectOption('#assume','mobile')
      await page.waitForSelector('#ask')
      assert.equal(last.assume,'mobile')
      await page.click('#ask')
      await page.getByText('Flexible gift').waitFor()
      await page.getByText('Yeni yaşınız sizə uğur gətirsin!').waitFor()
      await page.click('#ask')
      await page.getByText(/Aysel is unavailable/).waitFor()
      await page.click('#edit')
      await page.fill('[name=voucher]','3')
      await page.fill('[name="mobile.price"]','800')
      await page.click('button[type=submit]')
      await page.waitForSelector('#ask')
      assert.equal(last.rules.voucher,3)
      assert.equal(last.rules.mobile.price,800)
      await page.reload()
      await page.waitForSelector('#ask')
      assert.equal(last.rules.voucher,3)
      assert.equal(calls,2)
      assert.deepEqual(errors,[])
      console.log(width,'OK')
      await page.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
