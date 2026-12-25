'use client'
import {useEffect,useRef,useState} from 'react'
import {useLocale} from 'next-intl'
import {apiClient} from '@/lib/api/client'
import CustomerPanel,{type Workspace,type Command} from './CustomerPanel'
import s from './WebThread.module.css'
import {AnswerReview} from './AnswerReview'
import {inboxAnswer} from './privateReferences'
import {ArrowLeft,Check,Copy,Send} from 'lucide-react'

type State={lead?:{name:string;email?:string;phone?:string;callback?:boolean;interest?:string};workspace?:Workspace;pending?:Array<{id:number;message:number;team:string;text:string}>;generation:number;turn:string;agent?:string;human:boolean;mine:boolean;messages:Array<{id:number;type:string;author?:string;text:string;at:number;replyTo?:string}>}

export function WebThread({tenant,id,visitor,onBack}:{tenant:number;id:number;visitor:string;onBack?:()=>void}){
  const lang=useLocale()
  const t=(az:string,en:string,ru:string)=>lang==='az'?az:lang==='ru'?ru:en
  const [copied,setCopied]=useState(false)
  const copyLabel=t('Söhbət nömrəsini kopyala','Copy conversation ID','Скопировать номер чата')
  const copiedLabel=t('Kopyalandı','Copied','Скопировано')
  useEffect(()=>{
    if(!copied)return
    const timer=setTimeout(()=>setCopied(false),2000)
    return ()=>clearTimeout(timer)
  },[copied])
  async function copyId(){
    try{
      await navigator.clipboard.writeText(String(id))
      setCopied(true)
    }catch{
      window.prompt(copyLabel,String(id))
    }
  }
  const [state,setState]=useState<State>()
  const [chatOnly,showChat]=useState(false)
  const [draft,setDraft]=useState('')
  const [selected,setSelected]=useState<number|null>(null)
  const target=state?.pending?.find(q=>q.id===selected)
  const composer=useRef<HTMLTextAreaElement>(null)
  const site=state?.workspace?.site
  const canAnswer=!site&&!!state&&(!state.human||state.mine)
  const [busy,setBusy]=useState(false)
  const [changed,setChanged]=useState(false)
  const [failed,setFailed]=useState(false)
  const lock=useRef(false)
  const version=useRef(0)
  const log=useRef<HTMLDivElement>(null)
  const path='/tenants/'+tenant+'/conversations/'+id+'/aysel-web'
  async function action(name:string,command?:Command,revision?:number){
    if(lock.current||!state||failed)return
    lock.current=true;setBusy(true);setChanged(false);version.current++
    try{
      const data=await apiClient.post<State>(path,{action:name,command,revision,generation:state.generation,...(['reply','resolve'].includes(name)?{
        requestId:crypto.randomUUID(),turn:state.turn,text:draft.trim(),question:selected??undefined}: {})})
      setState(data.data)
      if(name==='take')showChat(false)
      if(!command){setDraft('');setSelected(null)}
      window.dispatchEvent(new Event('sayt:questions'))
    }catch(error:any){
      if(command&&error.response?.status===409){
        setChanged(true)
        try{setState((await apiClient.post<State>(path,{action:'status'})).data)}
        catch{setFailed(true)}
      }else setFailed(true)
    }
    finally{setBusy(false);lock.current=false}
  }
  useEffect(()=>{
    let ended=false,refreshing=false
    async function refresh(){
      if(ended||document.hidden||lock.current||refreshing)return
      refreshing=true
      const key=++version.current
      try{
        const data=await apiClient.post<State>(path,{action:'status'})
        if(ended||key!==version.current)return
        setState(data.data);setFailed(false)
      }catch{if(!ended&&key===version.current)setFailed(true)}
      finally{refreshing=false}
    }
    refresh()
    const timer=setInterval(refresh,state?.mine?1000:2000)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('online',refresh)
    return ()=>{
      ended=true;clearInterval(timer)
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('online',refresh)
    }
  },[path,state?.mine])
  useEffect(()=>{
    if(log.current)log.current.scrollTop=log.current.scrollHeight
  },[state?.messages.at(-1)?.id])
  return <section className={s.desk}>
    <header className={s.header}>
      {onBack&&<button className={s.back} aria-label={t('Söhbətlərə qayıt','Back to conversations','К списку чатов')} onClick={onBack}><ArrowLeft size={18}/><span>{t('Söhbətlər','Conversations','Чаты')}</span></button>}
      <div className="min-w-0 flex-1"><strong className="block truncate">{visitor}</strong>
        <small>{site?.name||'Sayt.az'} / {site?.assistant||'Aysel'}{state?.human&&state.agent?' / '+state.agent:''}</small>
      </div>
      <button type="button" className={s.copyId} onClick={copyId}
        title={copied?copiedLabel:copyLabel} aria-label={copyLabel+' '+id}>
        #{id}{copied?<Check size={15}/>:<Copy size={15}/>}
        <span className="sr-only" role="status">{copied?copiedLabel:''}</span>
      </button>
      {!!state?.workspace?.history?.length&&<button className={s.switch} onClick={()=>showChat(!chatOnly)}>
        {chatOnly?t('Ekran','Workspace','Экран'):t('Söhbət','Chat','Чат')}{!chatOnly&&canAnswer&&!!state?.pending?.length&&' ('+state.pending.length+')'}
      </button>}
      {state&&(!state.human||state.mine)&&<button disabled={busy||failed} onClick={()=>action(state.human?'release':'take')}
        className={s.take}>
        {state.human&&site?t('Geri qaytar','Hand back','Вернуть'):state.human?t('Ayselə qaytar','Return to Aysel','Вернуть Айсель'):t('Söhbətə qoşul','Take over','Подключиться')}
      </button>}
    </header>
    {state?.mine&&!site&&!chatOnly&&!state.workspace?.history?.length&&
      <p className={s.syncNotice} role="status">{t('Müştərinin ekranına qoşuluruq. Söhbətə davam edə bilərsiniz.','Waiting for the customer\'s screen. You can keep chatting.','Ждём экран клиента. Вы можете продолжить чат.')}</p>}
    {changed&&<button role="alert" className="p-2 text-sm" onClick={()=>setChanged(false)}>{t('Müştərinin ekranı dəyişdi. Yeni görünüşü yoxlayın.','The customer\'s screen changed. Check the current step before trying again.','Экран клиента изменился. Проверьте текущий шаг.')}</button>}
    <div className={s.columns} data-chat-only={chatOnly||!state?.workspace?.history?.length}>
    <div className={s.chat}>
    {state?.lead&&<div className="flex flex-wrap items-center gap-x-3 border-b px-4 py-2 text-sm dark:border-gray-700">
      <strong>{state.lead.name}</strong>
      {state.lead.interest&&<span>{state.lead.interest}</span>}
      {state.lead.email&&<a className="break-all underline" href={'mailto:'+encodeURIComponent(state.lead.email)}>{state.lead.email}</a>}
      {state.lead.phone&&<a className="underline" href={'tel:'+state.lead.phone}>{state.lead.phone}</a>}
      {state.lead.callback&&<strong>{t('Zəng istəyir','Callback requested','Просит перезвонить')}</strong>}
      <small>{t('Qonaq','Guest','Гость')}</small>
    </div>}
    <div ref={log} className={s.log} role="log">
      {state?.messages.map(m=><article key={m.id} className={m.type==='visitor'?s.visitor:undefined}>
        {m.replyTo&&<blockquote>{m.replyTo}</blockquote>}
        <p>{m.type!=='visitor'&&<strong>{!site&&(!m.author||m.author==='Aysel')&&<img src="/aysel/aysel-portrait.webp" alt=""/>}{m.author||site?.assistant||'Aysel'}</strong>}{m.type==='ai'&&!site?inboxAnswer(m.text,lang):m.text}</p>
        <time>{new Date(m.at*1000).toLocaleTimeString('en-GB',{timeZone:'Asia/Baku',hour:'2-digit',minute:'2-digit'})}</time>
        {canAnswer&&m.type==='visitor'&&<AnswerReview tenant={tenant} target={{thread:id,message:m.id,question:m.text,visitor}} disabled={busy||failed}/>}
      </article>)}
    </div>
    {failed&&<p role="alert" className="p-3 text-sm">{t('Söhbət yenilənir. Son mesajı yoxlayın.','Refreshing. Check the last message before retrying.','Обновление. Проверьте последнее сообщение.')}</p>}
    {canAnswer&&!!state?.pending?.length&&<div className="max-h-[30%] overflow-y-auto border-t p-3 dark:border-gray-700">
      <strong className="text-sm">{t('Cavab gözləyən suallar','Pending questions','Вопросы без ответа')} · {state.pending.length}</strong>
      {state.pending.map(q=><div className="flex items-center justify-between gap-3 py-2" key={q.id}>
        <div className="min-w-0 break-words text-sm"><small className="block text-purple-700 dark:text-purple-300">{q.team==='sales'?t('Satış','Sales','Продажи'):t('Dəstək','Support','Поддержка')}</small>{q.text}<div><AnswerReview tenant={tenant} target={{thread:id,message:q.message,question:q.text,visitor}} disabled={busy||failed}/></div></div>
        <button className="shrink-0 rounded-xl border px-3 py-2 text-sm" disabled={busy||failed||!!draft.trim()&&selected!==q.id}
          aria-pressed={selected===q.id} onClick={()=>{setSelected(selected===q.id?null:q.id);setDraft('');setTimeout(()=>composer.current?.focus(),0)}}>
          {selected===q.id?t('Ləğv et','Cancel','Отмена'):t('Cavab yaz','Answer','Ответить')}</button>
      </div>)}
    </div>}
    {selected!==null&&!target&&<button className="p-3" onClick={()=>{setSelected(null);setDraft('')}}>{t('Artıq cavab verilib. Bağla','Already answered. Dismiss','Уже отвечено. Закрыть')}</button>}
    {(canAnswer||site&&state?.mine)&&(selected!==null?target:state?.mine)&&<form className="flex gap-2 border-t p-3 dark:border-gray-700" onSubmit={e=>{e.preventDefault();if(draft.trim())action(target?'resolve':'reply')}}>
      <textarea ref={composer} className="min-w-0 flex-1 rounded-xl bg-gray-100 p-3 dark:bg-gray-800" value={draft} maxLength={900} rows={2}
        disabled={busy} placeholder={t('Mesajınızı yazın...','Write your reply...','Ваш ответ...')} onChange={e=>setDraft(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}/>
      <button className={s.send} disabled={!draft.trim()||busy||failed} aria-label={t('Göndər','Send','Отправить')}><Send size={20}/></button>
    </form>}
    </div>
    <CustomerPanel path={path} t={t} workspace={state?.workspace} control={!!state?.mine} busy={busy||failed}
      guide={(command,revision)=>action('guide',command,revision)}/>
    </div>
  </section>
}
