// Older transcripts have no stored domain name. New answers already contain the domain.
// They are scoped to a single answer, so never guess from a later account snapshot.
export function inboxAnswer(text:string, locale:string) {
  const names = locale==='az'
    ? {site:'Domen adı saxlanmayıb',name:'Ad',email:'E-poçt',phone:'Telefon',company:'Şirkət',balance:'Balans',paid:'Ödəniş',ns:'Ad serveri'}
    : locale==='ru'
    ? {site:'Имя домена не сохранено',name:'Имя',email:'Почта',phone:'Телефон',company:'Компания',balance:'Баланс',paid:'Платёж',ns:'DNS-сервер'}
    : {site:'Domain name not recorded',name:'Name',email:'Email',phone:'Phone',company:'Company',balance:'Balance',paid:'Payment',ns:'Nameserver'}
  return text.replace(/\[(site|paid)(\d+)\]|\[(name|email|phone|company|balance)\]|\[(?:domain|hosting)\d+ns([12])\]/g,
    (_, group:'site'|'paid', index:string, field:keyof typeof names, ns:string) => {
      if (field) return '('+names[field]+')'
      if (ns) return '('+names.ns+' '+ns+')'
      if (group==='site') return '('+names.site+')'
      return '('+names[group]+' '+(Number(index)+1)+')'
    })
}
