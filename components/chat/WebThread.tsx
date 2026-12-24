'use client'
import {useEffect,useRef,useState} from 'react'
import {useLocale} from 'next-intl'
import {apiClient} from '@/lib/api/client'
import {ArrowLeft,Send} from 'lucide-react'

type State={pending?:Array<{id:number;team:string;text:string}>;generation:number;turn:string;agent?:string;human:boolean;mine:boolean;messages:Array<{id:number;type:string;author?:string;text:string;at:number;replyTo?:string}>}

export function WebThread({tenant,id,visitor,onBack}:{tenant:number;id:number;visitor:string;onBack?:()=>void}){
  const lang=useLocale()
  const t=(az:string,en:string,ru:string)=>lang==='az'?az:lang==='ru'?ru:en
  const [state,setState]=useState<State>()
  const [draft,setDraft]=useState('')
  const [selected,setSelected]=useState<number|null>(null)
  const target=state?.pending?.find(q=>q.id===selected)
  const composer=useRef<HTMLTextAreaElement>(null)
  const canAnswer=!!state&&(!state.human||state.mine)
  const [busy,setBusy]=useState(false)
  const [failed,setFailed]=useState(false)
  const lock=useRef(false)
  const version=useRef(0)
  const log=useRef<HTMLDivElement>(null)
  const path='/tenants/'+tenant+'/conversations/'+id+'/aysel-web'
  async function action(name:string){
    if(lock.current||!state||failed)return
    lock.current=true;setBusy(true);version.current++
    try{
      const data=await apiClient.post<State>(path,{action:name,generation:state.generation,...(['reply','resolve'].includes(name)?{
        requestId:crypto.randomUUID(),turn:state.turn,text:draft.trim(),question:selected??undefined}: {})})
      setState(data.data)
      setDraft('');setSelected(null)
      window.dispatchEvent(new Event('sayt:questions'))
    }catch{setFailed(true)}
    finally{setBusy(false);lock.current=false}
  }
  useEffect(()=>{
    let ended=false
    async function refresh(){
      if(document.hidden||lock.current)return
      const key=++version.current
      try{
        const data=await apiClient.post<State>(path,{action:'status'})
        if(ended||key!==version.current)return
        setState(data.data);setFailed(false)
      }catch{if(!ended&&key===version.current)setFailed(true)}
    }
    refresh()
    const timer=setInterval(refresh,3000)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{ended=true;clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
  },[path])
  useEffect(()=>{
    if(log.current)log.current.scrollTop=log.current.scrollHeight
  },[state?.messages.at(-1)?.id])
  return <section className="flex h-full min-w-0 flex-col bg-white dark:bg-gray-900">
    <header className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-4 dark:border-gray-700">
      {onBack&&<button aria-label={t('Geri','Back','Назад')} onClick={onBack}><ArrowLeft size={20}/></button>}
      <div className="min-w-0 flex-1"><strong className="block truncate">{visitor}</strong>
        <small>Sayt.az / Aysel · {state?(state.human?state.agent:'Aysel'):'…'}</small>
      </div>
      {state&&(!state.human||state.mine)&&<button disabled={busy||failed} onClick={()=>action(state.human?'release':'take')}
        className="rounded-xl bg-purple-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
        {state.human?t('Ayselə qaytar','Return to Aysel','Вернуть Айсель'):t('Söhbətə qoşul','Take over','Подключиться')}
      </button>}
    </header>
    <div ref={log} className="min-h-0 flex-1 space-y-4 overflow-auto p-4" role="log">
      {state?.messages.map(m=><div key={m.id} className={'w-fit max-w-[85%] rounded-2xl px-4 py-3 '+(m.type==='visitor'?'ml-auto bg-gray-100 dark:bg-gray-800':'bg-purple-50 dark:bg-purple-950')}>
        <small className="flex gap-3 opacity-70">{m.type==='visitor'?visitor:m.author||'Aysel'} <time>{new Date(m.at*1000).toLocaleTimeString('en-GB',{timeZone:'Asia/Baku',hour:'2-digit',minute:'2-digit'})}</time></small>
        {m.replyTo&&<blockquote className="my-1 border-l-2 border-purple-400 pl-2 text-sm opacity-80 break-words">{m.replyTo}</blockquote>}
        <p className="whitespace-pre-wrap break-words">{m.text}</p>
      </div>)}
    </div>
    {failed&&<p role="alert" className="p-3 text-sm">{t('Söhbət yenilənir. Son mesajı yoxlayın.','Refreshing. Check the last message before retrying.','Обновление. Проверьте последнее сообщение.')}</p>}
    {canAnswer&&!!state?.pending?.length&&<div className="max-h-[30%] overflow-y-auto border-t p-3 dark:border-gray-700">
      <strong className="text-sm">{t('Cavab gözləyən suallar','Pending questions','Вопросы без ответа')} · {state.pending.length}</strong>
      {state.pending.map(q=><div className="flex items-center justify-between gap-3 py-2" key={q.id}>
        <div className="min-w-0 break-words text-sm"><small className="block text-purple-700 dark:text-purple-300">{q.team==='sales'?t('Satış','Sales','Продажи'):t('Dəstək','Support','Поддержка')}</small>{q.text}</div>
        <button className="shrink-0 rounded-xl border px-3 py-2 text-sm" disabled={busy||failed||!!draft.trim()&&selected!==q.id}
          aria-pressed={selected===q.id} onClick={()=>{setSelected(selected===q.id?null:q.id);setDraft('');setTimeout(()=>composer.current?.focus(),0)}}>
          {selected===q.id?t('Ləğv et','Cancel','Отмена'):t('Cavab yaz','Answer','Ответить')}</button>
      </div>)}
    </div>}
    {selected!==null&&!target&&<button className="p-3" onClick={()=>{setSelected(null);setDraft('')}}>{t('Artıq cavab verilib. Bağla','Already answered. Dismiss','Уже отвечено. Закрыть')}</button>}
    {canAnswer&&(selected!==null?target:state?.mine)&&<form className="flex gap-2 border-t p-3 dark:border-gray-700" onSubmit={e=>{e.preventDefault();if(draft.trim())action(target?'resolve':'reply')}}>
      <textarea ref={composer} className="min-w-0 flex-1 rounded-xl bg-gray-100 p-3 dark:bg-gray-800" value={draft} maxLength={900} rows={2}
        disabled={busy} placeholder={t('Mesajınızı yazın…','Write your reply…','Ваш ответ…')} onChange={e=>setDraft(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}/>
      <button className="self-center rounded-xl bg-purple-600 p-3 text-white disabled:opacity-40" disabled={!draft.trim()||busy||failed} aria-label={t('Göndər','Send','Отправить')}><Send size={20}/></button>
    </form>}
  </section>
}
