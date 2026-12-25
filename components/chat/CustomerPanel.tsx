'use client'
import {useEffect,useRef,useState} from 'react'
import {connectFrame} from '../../public/sdk/v1.mjs'
import {developmentSaytOrigin} from './localOrigins.mjs'
import GuideCopilot from './GuideCopilot'
import {apiClient} from '@/lib/api/client'
import s from './WebThread.module.css'
type Basket={visible:boolean;phase:string;unit:string;total:number|null;discount:number;issues:string[];lines:{service:string;plan:string;period:number;cents:number|null;needsDns:boolean}[]}
type Checkout={ready:boolean;type?:string;period:number;total?:number;currency?:string;needsFunds?:boolean;needsProfile?:boolean;eligibility?:string}
type Entry={revision:number;at:number;panel:{component:string;domainInput?:string;step:string;cycle:string;targets:string[];plan?:string;years:number;prices:number[];checkout?:Checkout;cart?:Basket;order?:{reference:string;currency:string;total:number;service:string};signed?:boolean}}
export type Site={name:string;assistant:string;url:string;components:Record<string,string>;targets:Record<string,string>;actions:Record<string,string>}
export type Workspace={canOrder?:boolean;site?:Site;connection:string;delivery?:string;resumable?:boolean;replaceable?:boolean;history:Entry[]}
export type Command={type:string;target?:string;other?:string;text?:string;selection?:Record<string,unknown>}
type Props={path:string;workspace?:Workspace;control:boolean;busy:boolean;guide:(cmd:Command,revision:number)=>void;t:(az:string,en:string,ru:string)=>string}
const saytOrigin=process.env.NODE_ENV==='development'?developmentSaytOrigin:'https://sayt.az'

export default function CustomerPanel({path,workspace,control,busy,guide,t}:Props){
 const site=workspace?.site
 const url=site?.url||saytOrigin+'/aysel/workspace'
 const origin=new URL(url).origin
 const [expanded,expand]=useState(false)
 const [tools,showTools]=useState(false)
 useEffect(()=>{
   if(!expanded)return
   const exit=(event:KeyboardEvent)=>{if(event.key==='Escape')expand(false)}
   window.addEventListener('keydown',exit)
   return ()=>window.removeEventListener('keydown',exit)
 },[expanded])
 const frame=useRef<HTMLIFrameElement>(null)
 const [revision,history]=useState(0)
 const [selected,pick]=useState('')
 const [other,pair]=useState('')
 const [text,write]=useState('')
 const [pointing,point]=useState(false)
 const [connected,ready]=useState(false)
 const [delayed,delay]=useState(false)
 const [attempt,retry]=useState(0)
 const entries=workspace?.history||[]
 const entry=revision?entries.find(e=>e.revision===revision):entries[0]
 const panel=entry?.panel

 const [names,rename]=useState<Record<string,string>>({})
 const basket=panel?.cart
 const checkout=panel?.checkout
 const [profile,account]=useState<any>(null)
 const [line,selectLine]=useState(1)
 const activeLine=basket?.lines[line-1]
 useEffect(()=>{
   if(site||!panel?.signed||!(panel.component==='account'||panel.checkout)||revision){account(null);return}
   let active=true
   const refresh=()=>apiClient.post(path,{action:'account'}).then(({data})=>{if(active)account(data)}).catch(()=>{if(active)account(null)})
   refresh()
   const timer=setInterval(()=>{if(!document.hidden)refresh()},30000)
   return ()=>{active=false;clearInterval(timer)}
 },[path,revision,panel?.signed,panel?.component,panel?.step])
 const plans=panel?.step==='plans'&&panel.targets.filter(k=>k.startsWith(panel.component+':'))||[]
 const targets=panel?.targets||[]
 const target=targets.includes(selected)?selected:plans[0]||targets[0]
 const live=workspace?.connection==='live'
 const editing=control&&!revision&&(live||(!site&&!!workspace?.resumable))
 const allowed=connected&&editing&&!busy&&(workspace?.delivery!=='pending'||!!workspace?.replaceable)
 useEffect(()=>{
   if(!entry||connected){delay(false);return}
   const reconnect=()=>{if(!document.hidden&&navigator.onLine)retry(n=>n+1)}
   const timer=setTimeout(()=>{delay(true);reconnect()},attempt?20000:8000)
   window.addEventListener('online',reconnect)
   document.addEventListener('visibilitychange',reconnect)
   return ()=>{
     clearTimeout(timer)
     window.removeEventListener('online',reconnect)
     document.removeEventListener('visibilitychange',reconnect)
   }
 },[!!entry,connected,attempt])
 useEffect(()=>{if(revision&&!entry)history(0)},[revision,entry])
 const balance=profile?.balance!=null&&profile.currency===checkout?.currency?Math.round(Number(profile.balance)*100):null
 const confirmRemoval=()=>window.confirm(t('Seçilmiş xidməti səbətdən çıxaraq?','Remove the selected service from the cart?','Убрать услугу?'))
 const latest=useRef({entry,target,other,allowed,guide,site,pointing})
 latest.current={entry,target,other,allowed,guide,site,pointing}
 const bridge=useRef<ReturnType<typeof connectFrame>|null>(null)
 useEffect(()=>{
   if(!frame.current?.contentWindow)return
   const link=connectFrame(frame.current.contentWindow,origin,(type:string,value:any)=>{
     const state=latest.current
     if(type==='guide'&&state.site){
       if(!state.allowed||state.pointing||value?.revision!==state.entry?.revision)return
       const {type:action,target,text}=value.command||{}
       const registered=action==='open'?state.site.components:action==='invoke'?state.site.actions:null
       if(!registered||typeof target!=='string'||!Object.hasOwn(registered,target))return
       if(text!==undefined&&(action!=='invoke'||typeof text!=='string'||!text.trim()||text.length>220))return
       state.guide(text===undefined?{type:action,target}:{type:action,target,text},value.revision)
       return
     }
     if(type==='guide'&&state.pointing)return
     if(type==='guide'&&value?.command?.type==='cartRemove'){
       const line=value.command.target
       const cart=state.entry?.panel.cart
       if(state.allowed&&state.entry&&value.revision===state.entry.revision&&cart?.visible&&cart.phase==='cart'&&
          typeof line==='string'&&/^[1-9][0-9]?$/.test(line)&&cart.lines[Number(line)-1]&&confirmRemoval())
         state.guide({type:'cartRemove',target:line},value.revision)
       return
     }
     if(type==='guide'&&latest.current.allowed&&!latest.current.site&&value?.revision===latest.current.entry?.revision&&value.command?.type==='confirmOrder'){
       const order=latest.current.entry?.panel.order
       if(order&&value.command.target===order.reference&&window.confirm(t('Sifarişi müştərinin adından təsdiqləyirsiniz?', 'Confirm this order on behalf of the customer?', 'Подтвердить заказ от имени клиента?')+'\n'+order.service+' · '+order.total.toFixed(2)+' '+order.currency))
         latest.current.guide({type:'confirmOrder',target:order.reference},value.revision)
       return
     }
     if(type==='guide'&&latest.current.allowed&&value?.revision===latest.current.entry?.revision&&!latest.current.site&&['draftNs','calculate','open','account','extension','clearDomain','editDomain','searchDomain','emailPlan','cycle','select','years','hostCycle','hostPanel','checkoutCycle','prepare','funding','configure','resume','directory','explore','cartPeriod','cartClose'].includes(value?.command?.type)){
       latest.current.guide(value.command,value.revision)
     }
     if(type==='ready'){
       ready(true)
       if(latest.current.entry)link.send('state',{...latest.current.entry,target:latest.current.target,control:latest.current.allowed,pointing:latest.current.pointing})
     }
     if(type==='target'&&value?.labels&&value.revision===latest.current.entry?.revision){
       const labels:Record<string,string>={}
       for(const [key,name] of Object.entries(value.labels))if(typeof name==='string')labels[key]=name
       rename(labels);return
     }
     if(type==='target'&&value?.revision===latest.current.entry?.revision&&
       latest.current.entry.panel.targets.includes(value.value)){
       pick(value.value);pair('');point(false)
     }
   })
   bridge.current=link
   return ()=>{link.close();bridge.current=null;ready(false)}
 },[!!entry,origin,attempt])
 useEffect(()=>{
   if(connected&&entry)bridge.current?.send('state',{...entry,target:selected,other,control:allowed,editing,pointing,
     ...(site?{}:{balance,delivery:workspace?.delivery,canOrder:live&&workspace?.canOrder===true})})
 },[connected,entry?.revision,entry?.panel.domainInput,live,selected,other,allowed,editing,pointing,balance,workspace?.delivery,workspace?.canOrder])
 useEffect(()=>{pick('');pair('');write('');point(false)},[entry?.revision])
 const sections=['overview','domains','hosting','email','subscriptions','renewals','balance','profile','settings','notifications','vps','servers','reseller']
 const serviceKey=({domains:'domain',subscriptions:'support'} as Record<string,string>)[panel?.step||'']||panel?.step
 const services=profile?.services?.[serviceKey||'']?.items
 const run=(cmd:Command)=>{if(allowed&&entry)guide(cmd,entry.revision)}
 const buttons:Record<string,string>=site?.components||{hosting:t('Hostinq','Hosting','Хостинг'),domain:t('Domen','Domain','Домен'),email:t('E-poçt','Email','Почта'),support:t('Dəstək','Support','Поддержка'),website:t('Sayt','Website','Сайт')}
 const labels:Record<string,string>={applied:t('Göstərildi','Applied','Показано'),pending:t('Göndərilir','Sending','Отправляется'),expired:t('Vaxt bitdi','Expired','Истекло'),rejected:t('Tətbiq olunmadı','Not applied','Не применено')}
 const status=revision?t('Tarixçə','History','История'):workspace?.connection==='live'?t('Canlı','Live','В сети'):t('Son görünüş','Last view','Последний вид')
 return <section className={s.work} data-tools={tools} data-expanded={expanded}>
  <div className={s.controls}>
   <span>{status}</span>
   {!!entries.length&&<select aria-label={t('Addım','View step','Экран')} value={revision} onChange={e=>history(+e.target.value)}>
    <option value={0}>{t('Cari ekran','Current screen','Текущий экран')}</option>
    {entries.map(r=><option key={r.revision} value={r.revision}>{new Date(r.at*1000).toLocaleTimeString('en-GB',{timeZone:'Asia/Baku'})} · {buttons[r.panel.component]||r.panel.component} / {r.panel.step}</option>)}
   </select>}
   {!revision&&workspace?.delivery&&<small role="status">{labels[workspace.delivery]}</small>}
   {entry&&control&&!revision&&<button type="button" aria-pressed={tools} onClick={()=>{point(false);showTools(!tools)}}>
    {tools?t('Alətləri gizlət','Hide tools','Скрыть инструменты'):t('Alətləri göstər','Show tools','Показать инструменты')}
   </button>}
   {entry&&<button type="button" aria-pressed={expanded} onClick={()=>expand(!expanded)}>
    {expanded?t('Kiçilt','Collapse','Свернуть'):t('Genişləndir','Expand','Развернуть')}
   </button>}
  </div>
  {panel?.component==='account'&&profile?.name&&<details className={s.profile} open>
    <summary>{profile.name} {profile.balance!=null?' · '+profile.balance+' '+profile.currency:''}</summary>
    {panel.step==='profile'&&<p>{profile.email} · {profile.phone}</p>}
    {services?.map((item:any,i:number)=><p key={i}>{item.label} · {item.status} {item.expiry?new Date(item.expiry*1000).toLocaleDateString('en-GB'):''}</p>)}
    {panel.step==='balance'&&profile.purchases?.map((item:any,i:number)=><p key={i}>{item.service} · {item.amount} {item.currency}</p>)}
    {!services&&<p>{Object.entries(profile.services||{}).map(([key,item]:[string,any])=>buttons[key]+' × '+item.total).join(' · ')}</p>}
  </details>}
  {delayed&&<p className={s.empty} role="status">{t('Ekrana yenidən qoşuluruq. Söhbətə davam edə bilərsiniz.','Reconnecting to the workspace. You can keep chatting.','Восстанавливаем подключение к экрану. Чат работает.')}</p>}
  {entry?<iframe key={attempt} title={t('Müştərinin ekranı','Customer workspace','Экран клиента')} ref={frame} sandbox="allow-scripts allow-same-origin" src={url} referrerPolicy="no-referrer"/>:
    <p className={s.empty}>{t('Bu söhbət üçün ekran məlumatı yoxdur.','No saved view for this conversation.','Для этого чата нет сохранённого экрана.')}</p>}
  {entry&&control&&!revision&&tools&&<fieldset disabled={!allowed} className={s.tools}>
    {!site&&<GuideCopilot path={path} revision={entry.revision} key={entry.revision} apply={run} t={t} names={names}/>}
    {panel.component!=='cart'&&<>
    {!site&&<button onClick={()=>run({type:'directory'})}>{t('Xidmətlər','Explore services','Услуги')}</button>}
    {Object.entries(buttons).map(([key,label])=><button key={key} data-picked={panel.component===key} onClick={()=>run({type:'open',target:key})}>{label}</button>)}
    {site&&Object.entries(site.actions).map(([key,label])=><button key={key} onClick={()=>run({type:'invoke',target:key})}>{label}</button>)}
    {!site&&basket&&<button onClick={()=>run({type:'open',target:'cart'})}>{t('Səbət','Cart','Корзина')} · {basket.lines.length}</button>}
    {!site&&<select aria-label={t('Hesab','Account','Аккаунт')} value="" onChange={e=>{if(e.target.value)run({type:'account',target:e.target.value})}}>
      <option value="">{t('Hesab','Account','Аккаунт')}</option>
      {sections.map(key=><option key={key} value={key}>{names['section:'+key]||key}</option>)}
    </select>}
    </>}
    {panel.component==='cart'&&basket&&<>
      {basket.phase==='cart'&&!!basket.lines.length&&<>
        <select aria-label={t('Xidmət','Cart item','Услуга')} value={line} onChange={e=>selectLine(+e.target.value)}>
          {basket.lines.map((item,i)=><option key={i} value={i+1}>{i+1}. {buttons[item.service]} · {item.plan}</option>)}
        </select>
        {activeLine&&<select aria-label={t('Müddət','Period','Период')} value={activeLine.period} onChange={e=>run({type:'cartPeriod',target:String(line),other:activeLine.service==='domain'?e.target.value:+e.target.value===1?'month':'year'})}>
          {(activeLine.service==='domain'?[1,2,3,4]:[1,12]).map(n=><option value={n} key={n}>{n} {activeLine.service==='domain'?t('il','yr','г.'):t('ay','mo','мес.')}</option>)}
        </select>}
        <button disabled={!activeLine} onClick={()=>{if(confirmRemoval())run({type:'cartRemove',target:String(line)})}}>{t('Çıxar','Remove','Убрать')}</button>
      </>}
      <button onClick={()=>run({type:'cartClose'})}>{t('Səbəti bağla','Close cart','Закрыть корзину')}</button>
    </>}
    <hr/>
    {!!targets.length&&<button type="button" data-picked={pointing} aria-pressed={pointing} onClick={()=>point(!pointing)}>{pointing?t('Elementə klikləyin','Click a control','Нажмите на элемент'):t('Element seç','Pick target','Выбрать элемент')}</button>}
    {!!targets.length&&<select aria-label={t('Element','Target','Элемент')} value={target} onChange={e=>{pick(e.target.value);pair('')}}>
     {targets.map(k=><option key={k} value={k}>{site?.targets[k]||names[k]||k.replace(/([A-Z])/g,' $1')}</option>)}
    </select>}
    {target&&[['highlight',t('Vurğula','Highlight','Выделить')],['arrow',t('Ox','Arrow','Стрелка')],['lift',t('Önə çək','Lift','Приподнять')]].map(([type,name])=><button key={type} onClick={()=>run({type,target})}>{name}</button>)}
    <button onClick={()=>{run({type:'clear'});pair('')}}>{t('Təmizlə','Clear','Убрать')}</button>
    {!site&&!!plans.length&&<>
      <hr/>
      <button onClick={()=>run({type:'cycle',target:panel.cycle==='year'?'month':'year'})}>{panel.cycle==='year'?t('Aylıq','Monthly','На месяц'):t('İllik','Yearly','На год')}</button>
      {plans.includes(target)&&<>
        <button onClick={()=>run({type:'recommend',target})}>{t('Tövsiyə et','Recommend','Рекомендовать')}</button>
        <button onClick={()=>run({type:'select',target})}>{t('Seç','Select','Выбрать')}</button>
        <select aria-label={t('İkinci paket','Second plan','Второй тариф')} value={other} onChange={e=>pair(e.target.value)}>
         <option value="">{t('İkinci paket','Second plan','Второй тариф')}</option>
         {plans.filter(k=>k!==target).map(k=><option key={k} value={k}>{names[k]||k}</option>)}
        </select>
        <button disabled={!other} onClick={()=>run({type:'compare',target,other})}>{t('Müqayisə et','Compare','Сравнить')}</button>
      </>}
    </>}
    {target&&<><hr/><input placeholder={t('İpucu yazın','Write a tip','Подсказка')} maxLength={220} value={text} onChange={e=>write(e.target.value)}/>
    <button disabled={!text.trim()} onClick={()=>run({type:'bubble',target,text:text.trim()})}>{t('Göstər','Show tip','Показать')}</button></>}
    {!site&&panel.component==='domain'&&['period','available','configuration'].includes(panel.step)&&<>
      <select value={panel.years} aria-label={t('Müddət','Registration years','Срок')} onChange={e=>run({type:'years',target:e.target.value})}>
      {[1,2,3,4].map(n=><option key={n} value={n}>{n} {t('il','yr','г.')}</option>)}</select>
      {panel.step==='period'&&<button onClick={()=>run({type:'configure'})}>{t('Davam et','Configure','Настроить')}</button>}
    </>}
    {checkout&&<>
      {panel.step==='hostConfig'&&<select aria-label="Hosting panel" value={checkout.type||'cpanel'} onChange={e=>run({type:'hostPanel',target:e.target.value})}>
       <option value="cpanel">cPanel</option><option value="directadmin">DirectAdmin</option></select>}
      {['hostConfig','checkout'].includes(panel.step)&&<button onClick={()=>run({type:panel.step==='hostConfig'?'hostCycle':'checkoutCycle',target:checkout.period===12?'month':'year'})}>{checkout.period===12?t('Aylıq','Monthly','На месяц'):t('İllik','Yearly','На год')}</button>}
      {checkout.ready&&<button onClick={()=>run({type:'prepare'})}>{t('Səbətə əlavə et','Add to cart','В корзину')}</button>}
    </>}
  </fieldset>}
 </section>
}
