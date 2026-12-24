// Public product information only. Do not use browser headers, cookies or identity here.
const cache=new Map()
async function read(api,path,language){
  const key=[api,path,language].join('/')
  const entry=cache.get(key)
  if(entry?.until>Date.now())return entry.promise
  const promise=fetch(api+'/api/'+path,{headers:{Language:language,Currency:'AZN',Accept:'application/json'},
    redirect:'error',credentials:'omit',signal:AbortSignal.timeout(1100)})
    .then(async r=>{
      if(!r.ok)throw Error('Catalogue unavailable')
      const data=await r.json()
      if(!data.body)throw Error('Missing catalogue')
      return data.body
    }).catch(()=>{cache.delete(key);return null})
  cache.set(key,{until:Date.now()+300000,promise})
  return promise
}

const number=x=>Number.isFinite(Number(x))&&Number(x)>0?Number(x):undefined
function name(value){
  return typeof value==='string'&&/^[\p{L}\d ._-]{1,48}$/u.test(value)?value:undefined
}
export function catalogueFacts(hosting,email,vps,language){
  const facts={}
  if(Array.isArray(hosting?.hosting_packages))facts.hosting=hosting.hosting_packages
    .filter(p=>[13,14,15].includes(p.id)).map(p=>{
      const option=id=>p.package_options?.find(o=>o.id===id)?.value
      return {packageId:p.id,monthlyAZN:number(p.cost),yearlyAZN:number(p.cost_yearly),name:name(p.name),sites:number(option(1)),storageGB:number(parseFloat(option(2))),
        emailAccounts:number(option(4))||name(option(4)),ssl:option(8)===true,backup:option(12)===true,
        cPanel:option(16)===true,traffic:name(option(13)),premiumSupport:option(7)===true}
    })
  if(Array.isArray(email))facts.businessEmail=email.filter(p=>Number(p.status)===1).map(p=>({
    packageId:p.id,monthlyAZN:number(p.cost),yearlyAZN:number(p.cost_yearly),id:name(p.name?.en),label:name(p.name?.[language]),mailboxes:number(p.mailbox_limit),
    messagesPerMailboxPerDay:number(p.default_daily_limit),messagesPerPlanPerMonth:number(p.monthly_send_cap)
  }))
  if(Array.isArray(vps))facts.vps=vps.slice(0,12).map(p=>({name:name(p.name),cpu:number(p.cpu),ramGB:number(p.ram),diskGB:number(p.space)}))
  return facts
}
export async function publicKnowledge(internal,language){
  if(!['az','en','ru'].includes(language))return {}
  const api=internal?'https://api.websiteca.com':'http://127.0.0.1:8001'
  const [hosting,email,vps,faq]=await Promise.all(['hosting/packages','email/packages','vps/packages','faq']
    .map(path=>read(api,path,path==='faq'?language:'az')))
  const clean=x=>typeof x==='string'?x.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim():''
  const entries=Array.isArray(faq)?faq.map(x=>({source:'site',lang:language,title:clean(x.title),description:clean(x.description)}))
    .filter(x=>x.title&&x.description&&x.title.length<=150&&x.description.length<=360&&
      !/[\d₼$@]|https?:|www\.|[<>]|\b(AZN|USD|discount|guarantee)\b/i.test(x.description)): []
  return {catalogue:catalogueFacts(hosting,email,vps,language),entries}
}
