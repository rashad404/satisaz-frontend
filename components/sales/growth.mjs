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
 ['blackfriday','Black Friday',null,'Qara cümə','Saytınız üçün hansı xidmətə ehtiyacınız var? Seçimdə kömək edə bilərik.'],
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
   return {occasion,title,subject,body,sms:body,channels:['email'],start:day?year+'-'+day+'T10:00':'',
     schedule:day?'annual':'once',lacks:occasion==='launch'?'support':''}
 }).sort((a,b)=>(a.start||'z').localeCompare(b.start||'z'))
}
export function offerDraft(offer){
 const question=reasons[offer.reason][1]
 const subject={support:'Sayta texniki dəstək',email:'Korporativ e-poçt',hosting:'Hostinq seçimi'}[offer.product]
 return {title:subject,channels:['email'],subject,body:'Salam!\n\n'+question+'\n\nSayt.az komandası',sms:question,
   include:[String(offer.account)],lacks:offer.product}
}
