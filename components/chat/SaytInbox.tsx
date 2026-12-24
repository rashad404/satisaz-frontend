'use client'

import {useEffect,useRef,useState} from 'react'
import {useLocale} from 'next-intl'
import {usePathname,useRouter,useSearchParams} from 'next/navigation'
import {Inbox,Mail,MessageCircle,Reply,Search,Volume2,VolumeX,X,RefreshCw} from 'lucide-react'
import {useChat} from '@/contexts/ChatContext'
import type {Conversation,DeskTab,InboxTab} from '@/lib/types/chat'
import {AnswerReview} from './AnswerReview'
import {ChatWindow} from './ChatWindow'
import s from './SaytInbox.module.css'

const channels:DeskTab[]=['desk','desk_email','desk_web']
// conversation.new can arrive before either the first message or updated_at.
function activityTime(c:Conversation){
  for(const raw of [c.last_message?.created_at,c.updated_at,c.created_at]){
    if(!raw)continue
    const time=Date.parse(raw)
    if(Number.isFinite(time))return time
  }
  return null
}
function needsReply(c:Conversation){
  if(c.status!=='closed'&&c.pending_questions)return true
  return c.status!=='closed' && c.last_message?.sender_type==='visitor'
    && (c.metadata?.channel==='email'||c.handler_type==='human')
}

export function SaytInbox(){
  const lang=useLocale()
  const t=(az:string,en:string,ru:string)=>lang==='az'?az:lang==='ru'?ru:en
  const router=useRouter(),path=usePathname(),params=useSearchParams()
  const {tenant,activeConversation:active,conversations,isLoadingMessages,isLoadingConversations,conversationError,
    selectConversation,setConversationTab,setConversationSearch,loadConversations,
    loadMoreConversations,hasMoreConversations,isMuted,toggleMute,messages}=useChat()
  const [channel,setChannel]=useState<DeskTab>(params.get('tab')==='aysel'?'desk_web':'desk')
  const [pending,setPending]=useState(false)
  const [query,setQuery]=useState('')
  const [more,setMore]=useState(false)
  const list=useRef<HTMLDivElement>(null)
  const link=params.get('conversation')
  const selected=useRef<string|null>(null)
  const tab:InboxTab=pending?`${channel}_reply`:channel
  useEffect(()=>{setConversationTab(tab);list.current?.scrollTo(0,0)},[tab,setConversationTab])
  useEffect(()=>{
    setConversationSearch(query)
    list.current?.scrollTo(0,0)
  },[query,setConversationSearch])
  useEffect(()=>{
    if(!link){selected.current=null;return}
    if(link===selected.current||!/^\d+$/.test(link))return
    selected.current=link
    selectConversation(Number(link))
    router.replace(path,{scroll:false})
  },[link,path,router,selectConversation])
  const latest=messages.at(-1)
  useEffect(()=>{
    if(latest?.sender_type==='agent')loadConversations()
  },[latest?.id,latest?.sender_type,loadConversations])
  useEffect(()=>{
    const refresh=()=>{if(!document.hidden&&!list.current?.scrollTop)loadConversations()}
    const changed=()=>loadConversations()
    window.addEventListener('sayt:questions',changed)
    const timer=setInterval(refresh,20000)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{clearInterval(timer);window.removeEventListener('sayt:questions',changed);document.removeEventListener('visibilitychange',refresh)}
  },[loadConversations])
  const rows=conversations.filter(c=>{
    const source=c.metadata?.channel
    return (source==='email'||source==='aysel')&&(channel==='desk'||(channel==='desk_email'?source==='email':source==='aysel'))&&(!pending||needsReply(c))
  }).sort((a,b)=>Number(!!b.overdue)-Number(!!a.overdue)||Number(!!b.pending_questions)-Number(!!a.pending_questions)||(activityTime(b)??0)-(activityTime(a)??0)||b.id-a.id)
  const labels={desk:t('Hamısı','All','Все'),desk_email:t('E-poçt','Email','Почта'),desk_web:'Aysel'}
  const waiting=t('Cavab gözləyir','Needs reply','Ждут ответа')
  const mute=isMuted?t('Səsi aç','Unmute','Включить звук'):t('Səsi söndür','Mute','Выключить звук')
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',hour:'2-digit',minute:'2-digit'})
  const stamp=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',day:'numeric',month:'short',year:'numeric'})
  const today=stamp.format(new Date())
  const first=rows.find(needsReply)
  return <div className={s.inbox} data-open={!!active||isLoadingMessages}>
    <section className={s.list}>
      <header className={s.head}>
        <div className={s.title}>
          <h1>{t('Gələnlər','Inbox','Входящие')}</h1>
          <button className={s.icon} title={mute} aria-label={mute} onClick={toggleMute}>{isMuted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button>
          <button className={s.icon} aria-label={t('Yenilə','Refresh','Обновить')} disabled={isLoadingConversations} onClick={()=>loadConversations()}><RefreshCw size={17} className={isLoadingConversations?'animate-spin':''}/></button>
        </div>
        <label className={s.search}><Search size={17}/>
          <input type="search" value={query} maxLength={100} aria-label={t('Axtar','Search','Поиск')}
            placeholder={t('Ad, e-poçt və ya mövzu','Name, email or subject','Имя, почта или тема')} onChange={e=>setQuery(e.target.value)}/>
        </label>
        <div className={s.filters}>
          <div className={s.tabs}>{channels.map(k=><button key={k} aria-pressed={k===channel} onClick={()=>setChannel(k)}>{labels[k]}</button>)}</div>
          <button className={s.waiting} aria-pressed={pending} onClick={()=>setPending(!pending)}>{pending?<X size={14}/>:<Reply size={14}/>}{waiting}</button>
        </div>
        {pending&&channel!=='desk_email'&&tenant&&<AnswerReview tenant={tenant.id}/>}
      </header>
      <div className={s.rows} ref={list} aria-busy={isLoadingConversations}>
        {conversationError&&<div role="alert" className="p-4">{t('Mesajları yükləmək olmadı.','Could not load conversations.','Не удалось загрузить сообщения.')}</div>}
        {rows.map(c=>{
          const web=c.metadata?.channel==='aysel'
          const sales=c.metadata?.mailbox==='sales@sayt.az'
          const name=c.visitor?.name||c.visitor?.email||t('Ziyarətçi','Visitor','Посетитель')
          const when=activityTime(c)
          const day=when===null?'':stamp.format(when)
          const due=needsReply(c)
          const status=c.status==='closed'?t('Bağlı','Closed','Закрыто'):due?(c.overdue?t('Gecikir','Overdue','Просрочено')+' · '+c.pending_questions:c.pending_questions?waiting+' · '+c.pending_questions:waiting):
            web?(c.handler_type==='human'?c.assigned_agent?.name||t('Komanda','Team','Команда'):t('Aysel cavab verir','Handled by Aysel','Отвечает Айсель')):
            t('Cavab verilib','Replied','Отвечено')
          return <button key={c.id} className={s.row} aria-current={active?.id===c.id} onClick={()=>selectConversation(c.id)}>
            <span className={s.person}>{!!c.unread_count&&<i className={s.dot}/>}<strong>{name}</strong>
              {when!==null&&<time title={day+' · '+clock.format(when)+' Baku'}>{day===today?clock.format(when):day.slice(0,-5)}</time>}</span>
            {!web&&<span className={s.subject}>{String(c.metadata?.subject||t('Mövzusuz','No subject','Без темы'))}</span>}
            <span className={s.snippet}>{c.last_message?.content?.trim().split('\n')[0]}</span>
            <span className={s.meta}>
              <span className={s.tag} data-channel={web?'web':sales?'sales':'support'}>
                {web?<MessageCircle size={13}/>:<Mail size={13}/>}
                {web?'Aysel':sales?t('Satış','Sales','Продажи'):t('Dəstək','Support','Поддержка')}
              </span>
              <span className={c.overdue?s.overdue:due?s.due:undefined}>{status}</span>
            </span>
          </button>
        })}
        {!rows.length&&!conversationError&&<div className={s.empty} role="status">
          {isLoadingConversations?t('Yüklənir…','Loading…','Загрузка…'):query?t('Nəticə tapılmadı','No matches','Ничего не найдено'):
            pending?t('Cavab gözləyən yoxdur','No replies needed','Нет ожидающих ответа'):t('Hələ mesaj yoxdur','No messages yet','Сообщений пока нет')}
        </div>}
        {hasMoreConversations&&<button className={s.more} disabled={more||isLoadingConversations} onClick={async()=>{
          setMore(true);try{await loadMoreConversations()}finally{setMore(false)}
        }}>{t('Daha çox göstər','Load more','Показать ещё')}</button>}
      </div>
    </section>
    <section className={s.detail}>
      {active?<ChatWindow compactMail onBack={()=>selectConversation(null)}/>:<div className={s.empty}>
        <Inbox size={36} strokeWidth={1.5}/>
        <strong>{isLoadingMessages?t('Yüklənir…','Loading…','Загрузка…'):t('Söhbəti seçin','Select a conversation','Выберите переписку')}</strong>
        {!isLoadingMessages&&first&&<button onClick={()=>selectConversation(first.id)}>{t('Cavab gözləyən mesajı aç','Open a message awaiting reply','Открыть ожидающее сообщение')}</button>}
      </div>}
    </section>
  </div>
}
