export function dialNumber(value){
  const raw=String(value??'').replace(/[\s()-]/g,'')
  const number=/^994\d{9}$/.test(raw)?'+'+raw:raw.replace(/^00/,'+')
  return /^\+[1-9]\d{7,14}$/.test(number)?number:''
}

const titles={hosting:'Hostinq',domain:'Domen',email:'Korporativ e-poçt',support:'Texniki dəstək',website:'Sayt sifarişi'}
const months=['yanvar','fevral','mart','aprel','may','iyun','iyul','avqust','sentyabr','oktyabr','noyabr','dekabr']
const calendar=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'numeric',year:'numeric',timeZone:'Asia/Baku',numberingSystem:'latn',calendar:'gregory'})
export function expiryAz(seconds){
  const parts=Object.fromEntries(calendar.formatToParts(seconds*1000).map(p=>[p.type,Number(p.value)]))
  return [parts.day,months[parts.month-1],parts.year].join(' ')
}
export function contactDrafts(deal,profile,message){
  const sign='\n\nHörmətlə,\nSayt.az komandası'
  const greeting='Salam!'
  const help='Kömək lazımdırsa, bu məktuba cavab yazın.'
  const call='Salam, Sayt.az-dan zəng edirəm. Danışmaq üçün vaxtınız var?'
  if(!['expiring','lapsed'].includes(deal.stage)){
    const body=message.replace(/^Salam[.!]?\s*/iu,'')
    return {target:'',subject:(titles[deal.product]||'Sayt.az xidmətləri')+' ilə bağlı kömək',
      email:greeting+'\n\n'+body+'\n\n'+help+sign,whatsapp:message,call:call+'\n\n'+body}
  }
  const domain=deal.product==='domain'
  const list=profile.services?.[deal.product]
  const matching=list?.items.filter(x=>x.expiry===deal.expires)??[]
  const match=matching.length===1&&list.items.length===list.total?matching[0]:null
  const target=match&&!match.permit&&/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(match.label)?match.label:''
  const label=target?(domain?target+' domeninin':target+' üçün hostinqin'):(domain?'Domeninizin':'Hostinqinizin')
  const when=expiryAz(deal.expires)
  const lapsed=deal.stage==='lapsed'
  const detail=label+' müddəti '+when+' tarixində '+(lapsed?'bitib.':'bitir.')
  const link='https://sayt.az/dashboard/'+(domain?'my-domains':'my-hostings')
  const next=lapsed?'Yeniləmək istəyirsinizsə, bu məktuba cavab yazın. Mövcud imkanları yoxlayıb sizə məlumat verək.':
    'Müddəti şəxsi kabinetinizdə uzada bilərsiniz:\n'+link+'\n\n'+help
  return {target,subject:label+' yenilənməsi · '+when,
    email:greeting+'\n\n'+detail+'\n\n'+next+sign,
    whatsapp:greeting+' '+detail+' Yeniləməyə kömək edək?',
    call:call+'\n\n'+detail+' Xidmətdən istifadə etməyə davam etmək istəyirsiniz?'}
}

export function contactLink(channel,email,phone,subject,text){
  if(channel==='call'&&phone&&dialNumber(phone)===phone)return 'tel:'+phone
  if(!text.trim())throw Error('Missing text')
  if(channel==='whatsapp'&&phone&&dialNumber(phone)===phone)return 'https://wa.me/'+phone.slice(1)+'?text='+encodeURIComponent(text)
  if(channel!=='email'||!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email)||!subject.trim()||/[\r\n]/.test(subject))throw Error('Invalid draft')
  return 'mailto:'+email.replaceAll('%','%25')+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(text.replace(/\r?\n/g,'\r\n'))
}
