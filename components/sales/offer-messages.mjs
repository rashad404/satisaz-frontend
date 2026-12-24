const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const names='Günay Rəşad Əli Vidadi Elmin İsmayıl Aysel İdrak Leyla Nigar Orxan Elvin Nurlan Fərid Tural Murad Emin Nərmin Ayan Aynur Samir Kənan Kamran Anar Sevinc Zəhra Aydın Fuad Vüqar Ülvi Rauf Elnur Cavid Günel Elçin Zaur Həsən Aytən Nicat İlkin Könül Ruslan İlqar Ramin Fidan Nərgiz Nəsimi Səbinə Rüfət Xəyal Aygün Nihad Rəvan Səid Səadət Ehtiram Əhməd'.split(' ')
const fold=s=>s.toLocaleLowerCase('az').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i').replaceAll('ə','e')
const aliases=new Map(names.map(name=>[fold(name),name]))
aliases.set('rashad','Rəşad')
aliases.set('reshad','Rəşad')
aliases.set('ismayil','İsmayıl')
export function givenName(raw){
  const parts=String(raw||'').trim().split(/\s+/)
  if(parts.length>4||parts.some(s=>!/^\p{L}{2,30}$/u.test(s)||/^(mmc|asc|lll|ltd|llc|company|test|studio|group|shop|admin|design|holding|agency|media)$/i.test(s)))return ''
  const [a,b]=parts
  const surname=s=>/(?:ov|ova|yev|yeva|zadə|zade|soy|li|lu)$/iu.test(s)
  const candidate=b&&surname(a)&&!aliases.has(fold(a))?b:a
  return aliases.get(fold(candidate))||''
}
const azAmount=n=>(n/100).toLocaleString('az-AZ',{maximumFractionDigits:2})+' manat'
const products={email:'Korporativ e-mail',hosting:'Hostinq',support:'Texniki dəstək',website:'Sayt hazırlanması',mobile:'Mobil tətbiqin hazırlanması',domain:'Domenin yenilənməsi',voucher:'Hədiyyə kodu'}

export function smsText(text){
  return text.replaceAll('ə','e').replaceAll('Ə','E').replaceAll('ı','i')
    .normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\x20-\x7e]/g,' ')
    .replace(/\s+/g,' ').trim()
}

export function offerMessages(row,o,birthday,days,writing){
  const name=givenName(row.name)
  const who=name?', '+name:''
  const title=birthday?'Ad gününüz mübarək'+who+'!':'Salam'+who+'!'
  const f=row.facts||{},domain=f.exampleDomain
  const address=domain&&/^[a-z0-9.-]+$/i.test(domain)&&domain.length<58?'info@'+domain:null
  const repeat=f.renewals>=2
  const subject=birthday?title:(name?name+', ':'')+(products[o?.key]||'Sayt.az')+' üzrə təklifimiz'
  const wish=birthday?(repeat?'Bu gün sevdiklərinizlə bol-bol gülün, ürəyinizcə vaxt keçirin. Bizi yenidən seçdiyiniz üçün çox sağ olun!':'Yeni yaşınızda ürəyinizdən keçənlər bir-bir gerçəkləşsin. Bu günün dadını çıxarın!'):''
  const lead=writing?.email||wish
  const smsWish=writing?.sms||(birthday&&!o?'Yeni yaşınız sizə sevinc gətirsin!':'')
  const voucher=o?.key==='voucher'
  const valid=voucher?30:days
  const service=products[o?.key]
  const benefit=!o?'':voucher?azAmount(o.value):o.percent===100?'İlk ay bizdən':o.percent+'% endirim'
  const detail=!o?'':voucher?'Yeni xidmət alanda bu koddan bir dəfə istifadə edə bilərsiniz.':({
    email:address?'Öz domeninizlə '+address+' kimi bir e-mail ünvanı yarada bilərsiniz.':'Öz domeninizlə iş üçün ayrıca e-mail ünvanı yarada bilərsiniz.',
    hosting:'Saytınızı yerləşdirmək üçün yeni hostinq paketi seçə bilərsiniz.',
    support:'Saytınızda düzəltmək istədiyiniz bir şey varsa, texniki komandamız sizə kömək edə bilər.',
    domain:'Domeninizin müddətini uzadanda bu endirimdən yararlana bilərsiniz.',
    website:'Hazırlatmaq istədiyiniz saytdan danışın, birlikdə planlaşdıraq.',
    mobile:'Mobil tətbiq fikriniz varsa, gəlin ilk versiyada nələrin olacağını birlikdə dəqiqləşdirək.'
  })[o.key]
  const label=service+(o?.monthly&&o.percent!==100?' · ilk ay üçün':'')
  const gift=birthday&&o&&!voucher?'Bizdən də sizə bir hədiyyə var. ':''
  let smsOffer=''
  if(voucher)smsOffer='Yeni xidmət üçün '+azAmount(o.value)+' hədiyyəniz var.'
  else if(o?.percent===100){
    smsOffer=o.key==='email'&&address?domain+' üçün korporativ e-mailin ilk ayı pulsuzdur!':service+' üçün ilk ay ödəniş etməyəcəksiniz.'
  }else if(o?.monthly&&birthday)smsOffer=service+' üçün ilk ay '+o.percent+'% az ödəyəcəksiniz.'
  else if(o)smsOffer=service+(o.monthly?' üçün ilk aya ':' üçün ')+benefit+'.'
  const term=o?valid+' gün ərzində yararlana bilərsiniz.':''
  const sms=smsText([title,smsWish,gift+smsOffer,term,'Sayt.az'].filter(Boolean).join(' '))
  const button=voucher?'Hədiyyədən yararlan':o?.key==='domain'?'Domeni yenilə':o?.monthly?'Paketlərə bax':'Layihəni müzakirə edək'
  const card=o?`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#e6faef;color:#103b31;border-radius:18px">
    <tr><td style="padding:22px 22px 18px"><div style="font-size:14px;font-weight:bold">${birthday?'Ad günü hədiyyəniz<br>':''}${escape(label)}</div>
    <div style="font-size:32px;font-weight:800;letter-spacing:-1px;margin:6px 0">${escape(benefit)}</div>
    <div style="font-size:15px;line-height:1.55">${escape(detail)}</div></td></tr>
    <tr><td style="padding:16px 22px;border-top:1px dashed #94c5af"><span style="display:inline-block;background:#123d34;color:white;padding:12px 17px;border-radius:10px;font-weight:bold;font-size:14px">${button}</span>
    <div style="margin-top:10px;font-size:13px">${escape(term)}</div></td></tr></table>`:''
  const html=`<table lang="az" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family:Arial,sans-serif;color:#153237;background:white;overflow:hidden;border-radius:18px;table-layout:fixed;text-align:left">
   <tr><td style="background:#0d302e;color:white;padding:24px 22px 28px">
    <div style="font-size:25px;letter-spacing:-1px;font-weight:800">sayt<span style="color:#7ef0af">.</span>az<span aria-hidden="true" style="float:right;color:#89f1bb;letter-spacing:5px">${birthday?'✦ · ✧':''}</span></div>
    <div style="margin-top:26px;font-size:31px;letter-spacing:-1px;font-weight:700;line-height:1.14">${escape(title)}</div></td></tr>
   <tr><td style="padding:22px;line-height:1.6;font-size:16px">
   ${lead?'<div style="margin-bottom:20px">'+escape(lead)+'</div>':''}${card}
   <div style="margin-top:22px;font-size:14px;color:#45605b">${birthday?'Sevgilərlə,':'Hörmətlə,'}<br><b>Sayt.az komandası</b></div></td></tr></table>`
  return {subject,html,sms}
}

export function messagePreview(row,o,birthday,valid,writing){
  const {html,subject,sms}=offerMessages(row,o,birthday,valid,writing)
  const email=row.channels.includes('email'),both=row.channels.length===2
  const source=key=>writing?.[key]?'Aysel + template':'Local template'
  return `<section class="offerPreview">
    <div class="switches">${row.channels.map(key=>`<button type="button" data-channel="${key}" aria-pressed="${key===row.channels[0]}">${key==='email'?'Email':'SMS'}</button>`).join('')}</div>
    ${email?`<div data-panel="email"><p>${source('email')} · Subject</p><strong lang="az">${escape(subject)}</strong><div class="offerMail">${html}</div></div>`:''}
    ${row.channels.includes('sms')?`<div data-panel="sms" ${both?'hidden':''}><p>${source('sms')} · ${sms.length} characters</p><div class="offerSms" lang="az">${escape(sms)}</div></div>`:''}
  </section>`
}
