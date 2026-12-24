import {smsText} from './offer-messages.mjs'
export const reasons={
 support_interest:['Possible technical support interest','Saytınızda hansı işləri mütəmadi görmək lazımdır?'],
 repeat_support:['Several resolved requests in 90 days','Saytınıza mütəmadi baxan bir mütəxəssis varmı?'],
 email_interest:['Business email interest','Şirkətiniz üçün neçə e-poçt ünvanı lazımdır?'],
 domain_only:['Domain without Sayt hosting','Domeniniz üçün artıq hostinqiniz var, yoxsa seçimdə kömək edək?'],
 established_hosting:['Hosting for at least 90 days','Saytınızın yenilənməsini və ehtiyat nüsxələrini kim idarə edir?'],
 hosting_only:['Hosting without Sayt business email','Hazırda şirkətinizin domeni ilə e-poçtdan istifadə edirsiniz?']
}
export const planNames={esas:'Əsas',biznes:'Biznes',premium:'Premium'}

// These are editable planning dates. Movable holidays need the operator's confirmed date.
export const occasions=[
 ['newyear','New Year','01-01','Yeni iliniz mübarək!','Yeni ildə sizə və yaxınlarınıza sağlamlıq, işlərinizdə uğurlar arzulayırıq.'],
 ['novruz','Novruz',null,'Novruz bayramınız mübarək!','Evinizə ruzi-bərəkət, süfrənizə bolluq arzulayırıq.'],
 ['ramadan','Ramadan holiday',null,'Ramazan bayramınız mübarək!','Allah orucunuzu qəbul etsin. Sizə və ailənizə can sağlığı arzulayırıq.'],
 ['qurban','Qurban holiday',null,'Qurban bayramınız mübarək!','Allah qurbanlarınızı qəbul etsin. Bayramınızı sevdiklərinizlə birgə keçirəsiniz.'],
 ['independence','Independence Day','05-28','28 May, Müstəqillik Günü','Müstəqillik Günümüz mübarək!'],
 ['victory','Victory Day','11-08','8 Noyabr, Zəfər Günü','Zəfər Günümüz mübarək!'],
 ['solidarity','Solidarity Day','12-31','31 Dekabr','Dünya Azərbaycanlılarının Həmrəyliyi Gününüz mübarək!'],
 ['christmas','Christmas','12-25','Milad bayramınız mübarək!','Sizə və ailənizə xoş günlər arzulayırıq.'],
 ['blackfriday','Black Friday',null,'Qara cümə üçün nə planlaşdırırsınız?','Yeni sayt açmaq istəyirsiniz, yoxsa hazırkı saytınızı yeniləmək? Bizə yazın, ehtiyacınıza uyğun variantı birlikdə seçək.'],
 ['birthday','Birthday',null,'Ad gününüz mübarək!','Sizə can sağlığı və ürəyinizdən keçən arzuların gerçəkləşməsini diləyirik.'],
 ['anniversary','Account anniversary',null,'Birlikdə daha bir il','Bizi seçdiyiniz üçün təşəkkür edirik.'],
 ['launch','Product launch',null,'Saytınız üçün texniki dəstək','Saytınızın yenilənməsinə və ehtiyat nüsxələrinin saxlanmasına kömək edə bilərik.'],
 ['season','Seasonal offer',null,'Saytınız üçün xidmətlər','Saytınızda nəyi dəyişmək istəyirsiniz?']
]
export function campaignCalendar(now){
 const today=new Date(now*1000+14400000).toISOString().slice(0,16)
 return occasions.map(([occasion,title,day,subject,body])=>{
   let year=Number(today.slice(0,4))
   if(day&&year+'-'+day+'T10:00'<=today)year++
   const holiday=['novruz','ramadan','newyear'].includes(occasion)
   const message=holiday?subject+'\n\n'+body:body
   return {occasion,title,subject,body:message+'\n\nSayt.az komandası',sms:smsText(message+' Sayt.az'),channels:['email'],start:day?year+'-'+day+'T10:00':'',
     schedule:day?'annual':'once',lacks:occasion==='launch'?'support':''}
 }).sort((a,b)=>(a.start||'z').localeCompare(b.start||'z'))
}
export function winbackDraft(){
  const body='Əvvəl Sayt.az xidmətlərindən istifadə etmisiniz. İndi saytınızla bağlı nəyə ehtiyacınız var? Bizə yazın, uyğun variantı birlikdə seçək.'
  return {title:'Win back former customers',segment:'winback',inactiveDays:90,channels:['email'],schedule:'once',
    subject:'Saytınızla bağlı köməyə ehtiyacınız var?',body:'Salam!\n\n'+body+'\n\nSayt.az komandası',sms:smsText(body+' Sayt.az')}
}
export function supportCampaign(kind){
  const modern=kind==='modernization'
  const subject=modern?'Saytınızda nəyi dəyişmək istərdiniz?':'Saytınızın gündəlik qayğıları'
  const body=modern
    ?'Saytınız telefonda rahat açılır? Dizaynı yeniləmək, köhnə proqram təminatını dəyişmək və ya yeni funksiya əlavə etmək istəyirsinizsə, bizə yazın. Görüləcək işləri və qiyməti əvvəlcədən razılaşdıraq.'
    :'Saytınızın yenilənməsinə və ehtiyat nüsxələrinə vaxt ayırmaq çətindirsə, bu işləri bizə həvalə edə bilərsiniz. Saytınızın ünvanını yazın, sizə uyğun texniki dəstək paketini seçməyə kömək edək.'
  const sms=modern?'Saytinizin dizaynini ve ya proqram teminatini yenilemek isteyirsiniz? Gorulecek isleri birlikde planlasdiraq. Sayt.az':
    'Saytinizin yenilenmesi ve ehtiyat nusxeleri ucun texniki destek lazimdir? Size uygun paketi secmeye komek edek. Sayt.az'
  return {title:modern?'Website modernization':'Ongoing maintenance',subject,body:'Salam!\n\n'+body+'\n\nSayt.az komandası',sms,
    target:modern?'general':'support',channels:['email'],has:'hosting',lacks:'support',minimumAge:modern?365:90,schedule:'once'}
}

export function offerDraft(offer){
 const question=reasons[offer.reason][1]
 const subject={support:'Sayta texniki dəstək',email:'Korporativ e-poçt',hosting:'Hostinq seçimi'}[offer.product]
 return {title:subject,channels:['email'],subject,body:'Salam!\n\n'+question+'\n\nSayt.az komandası',sms:smsText(question+' Sayt.az'),
   include:[String(offer.account)],lacks:offer.product,target:offer.product}
}
