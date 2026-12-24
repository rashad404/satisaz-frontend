// Local language rules. Future providers return intents, never scripts or arbitrary destinations.
const words = [
  ['help',/operator|human|person\b|staff|idrak|сотрудник|оператор|человек/],
  ['support',/problem|islemir|xeta|error|broken|down\b|not working|destek|support|yer yoxdur|не работает|ошибк|поддержк/],
  ['logout',/logout|sign out|cixis|выйти/],
  ['login',/kimlik|login|sign in|daxil ol|войти|уже есть хостинг|already have hosting|hostinqim var/],
  ['renewal',/yenile|uzat|renew|expir|продл/],
  ['upgrade',/upgrad|kecir|kecmek|повыс|перейти/],
  ['stop',/stop|dayan|just browsing|sadece baxiram|стоп|просто смотрю/],
  ['thanks',/thank|tesekkur|sag ol|спасибо/],
  ['restaurant',/restoran|restaurant|ресторан|брон|rezerv/],
  ['email',/poct|e-?mail|mailbox|почт/],
]
const plans = [[13,/ekonom|econom|starter|эконом/],[14,/standar|стандарт/],[15,/profes|профес/]]
export function scripted(input, context = {}) {
  const value = input.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ə','e').replaceAll('ı','i').trim()
  const prior = context.topic
  if (/^(?:remember|yadda sax|запомни)/.test(value))return {topic:'remember'}
  if (/^(?:forget|unut|забудь)/.test(value))return {topic:'forget'}
  if (/\bstop\b|no[, ]+thank|(?:yox|xeyr)[, ]+(?:sag|tesekkur)|нет[, ]+спасибо|istemi[ry]|not interested|don't want|не надо/.test(value))return {topic:'stop'}
  if (/texniki xidmet|maintenance|support plan|тарифы поддержки/.test(value))return {topic:'supportPlans'}
  const match = words.find(([,pattern])=>pattern.test(value))
  if (match) return {topic:match[0]}
  if (prior==='domain'&&context.askingHosting){
    if(/^(no|yox|xeyr|нет|i don.t|yoxdur)[. !]*$/.test(value))return {topic:'hosting'}
    if(/^(yes|beli|he|var|да|уже есть)[. !]*$/.test(value))return {topic:'login'}
  }
  if (prior==='hosting'&&/^(yes|beli|he|ok|да|go ahead|choose it|that one|onu sec|bunu sec|secirem|беру)[. !]*$/.test(value))return {topic:'pick'}
  const domain=value.match(/(?:^|\s)([a-z0-9-]{1,63}\.(?:az|net|org|com))(?=\s|$|\?)/)?.[1]
  if (domain) return {topic:'domain',suggestion:domain}
  const prices=/cost|price|how much|qiymet|neceye|nece manat|сколько стоит|цен/.test(value)
  const wantCompare=/compare|versus| vs |difference|muqayise|ferq|сравн|разниц/.test(value)
  const ids=plans.filter(([,pattern])=>pattern.test(value)).map(([id])=>id)
  if(prior==='hosting'&&/third|ucuncu|трет/.test(value))ids.push(15)
  const count=value.match(/(\d+|bir|iki|uc|one|two|three|один|два|три)\s*(?:(?:small|little|kicik) )?(?:sayt|websites?|sites?|сайт)/)?.[1] ||
    (prior==='hosting'&&value.match(/(?:^| )(\d+|bir|iki|uc|one|two|three|один|два|три)(?:$|[.!?])/))?.[1]
  const sites=Number(count)||({bir:1,one:1,один:1,iki:2,two:2,два:2,uc:3,three:3,три:3})[count]
  const feature=/space|gb|disk|storage|места|yaddas/.test(value)?'storage':/niye|neden|why|ne ucun|почему|other one|diger|ikinci|second|друго/.test(value)?'why':null
  const hosting=/host|хост|paket|тариф|plans?/.test(value)
  const cycle=/year|annual|illik|год/.test(value)?'year':/month|ayliq|месяц/.test(value)?'month':null
  if(/domain|domen|домен|\.az\b/.test(value)&&!wantCompare&&!hosting)
    return {topic:prices?'domainPrice':'domain'}
  if(/sayt yarat|web ?site builder|build a|создать сайт|template|sablon/.test(value)&&!hosting&&!sites)return {topic:'website'}
  if(/checkout|sifaris|оформить|continue|davam et/.test(value))return {topic:'continue'}
  const budget=/ucuz|qenaet|cheap|budget|sav[eі]|дешев|выгод/.test(value)
  if(hosting||wantCompare||ids.length||sites||cycle||budget||(prior==='hosting'&&feature)||/yaxsi|recommend|better|hansi|лучше|предлож/.test(value)
    ||(prior==='hosting'&&/space|gb|disk|storage|места|yaddas|ikinci|second|друго/.test(value))) {
    return {topic:'hosting',ids:[...new Set(ids)],sites,cycle,budget,feature,wantCompare}
  }
  if(prices)return {topic:prior==='domain'?'domainPrice':'hosting'}
  if(/salam|hello|\bhi\b|привет|добры/.test(value))return {topic:'hello'}
  return {topic:'fallback'}
}
