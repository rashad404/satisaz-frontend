'use client'
import {useEffect,useRef,useState} from 'react'
import {useLocale} from 'next-intl'
import {X,Sparkles,RotateCw,Check,Send} from 'lucide-react'
import {apiClient} from '@/lib/api/client'
type Target={thread:number;message:number;question:string;visitor:string}
type Group='ready'|'clarify'|'human'
type Draft={text:string;group:Group;proof:string;generation:number;domain?:string}
type Item=Target&{draft?:Draft;error?:string;sent?:boolean;busy?:boolean;value?:string}
export function AnswerReview({tenant,target,disabled=false}:{tenant:number;target?:Target;disabled?:boolean}){
 const lang=useLocale()
 const t=(az:string,en:string,ru:string)=>lang==='az'?az:lang==='ru'?ru:en
 const dialog=useRef<HTMLDialogElement>(null)
 const job=useRef<AbortController|null>(null)
 const [items,setItems]=useState<Item[]>([])
 const [loading,load]=useState(false)
 const [error,fail]=useState('')
 const [sending,send]=useState(false)
 const base='/tenants/'+tenant
 const path=(row:Target)=>base+'/conversations/'+row.thread+'/aysel-web'
 const title=target?t('Ayseldən yenidən soruş','Ask Aysel again','Переспросить Айсель'):t('Bütün suallara yenidən bax','Re-evaluate all pending questions','Пересмотреть все вопросы')
 const groups:Record<Group,string>={ready:t('Göndərməyə hazırdır','Ready to send','Готово к отправке'),clarify:t('Dəqiqləşdirmək lazımdır','Needs more information','Нужно уточнение'),human:t('Əməkdaş yoxlamalıdır','Needs a person','Нужен сотрудник')}
 const stale=t('Söhbət dəyişib. Son mesajı yoxlayın.','Conversation changed. Check the latest message.','Чат изменился. Проверьте сообщения.')
 function update(row:Item,patch:Partial<Item>){
   setItems(old=>old.map(i=>i.message===row.message?{...i,...patch}:i))
 }
 useEffect(()=>()=>job.current?.abort(),[])
 async function run(single?:Item){
   if(job.current||sending)return
   const handle=new AbortController()
   job.current=handle
   const signal=handle.signal
   load(true);fail('')
   try{
     let rows:Item[]
     if(single)rows=[single]
     else{
       setItems([])
       rows=(await apiClient.get<{items:Item[]}>(base+'/aysel-web/pending',{signal})).data.items
       setItems([...rows])
     }
     const retried=new Set<number>()
     for(const row of rows){
       if(signal.aborted)break
       update(row,{busy:true,error:undefined})
       try{
         const {data}=await apiClient.post<Draft>(path(row),{action:'redraft',message:row.message},{signal,timeout:65000})
         if(!signal.aborted)update(row,{draft:data,busy:false,value:data.text})
       }catch(e:any){
         if(signal.aborted)break
         const status=e.response?.status
         update(row,{busy:false,error:status===409?stale:status===429?
           t('Bir az sonra yenidən yoxlayın.','Busy. Retry shortly.','Повторите чуть позже.'):
           t('Cavab hazırlamaq alınmadı.','Could not prepare this answer.','Не удалось подготовить ответ.')})
         if(status===429&&!single&&!retried.has(row.message)){
           retried.add(row.message)
           fail(t('Bir dəqiqəyə davam edəcəyik.','Resuming in one minute.','Продолжим через минуту.'))
           await new Promise<void>(done=>{
             const id=setTimeout(done,61000)
             signal.addEventListener('abort',()=>{clearTimeout(id);done()},{once:true})
           })
           if(!signal.aborted){rows.push(row);fail('')}
         }
       }
     }
   }catch{
     if(!signal.aborted)fail(t('Suallar açılmadı.','Could not load pending questions.','Не удалось загрузить вопросы.'))
   }finally{
     if(job.current===handle){job.current=null;load(false)}
   }
 }
 async function approve(row:Item){
   if(!row.draft||sending||row.error||row.busy||row.sent)return
   send(true)
   try{
     await apiClient.post(path(row),{action:'approve',generation:row.draft.generation,proof:row.draft.proof,
       requestId:crypto.randomUUID(),text:row.value?.trim()})
     setItems(old=>old.map(i=>i.message===row.message?{...i,sent:true}:
       i.thread===row.thread&&!i.sent&&i.draft?{...i,error:stale}:i))
     window.dispatchEvent(new Event('sayt:questions'))
   }catch{
     update(row,{error:t('Göndərilməni yoxlayın. Yenidən cavab hazırlayın.','Check the conversation before regenerating. Delivery could not be confirmed.','Проверьте чат перед повторной попыткой.')})
   }finally{send(false)}
 }
 const done=items.filter(i=>i.draft||i.error).length
 return <>
   <button type="button" disabled={disabled} title={title} aria-label={title}
     className="inline-flex items-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-purple-700 disabled:opacity-50 dark:text-purple-300"
     onClick={()=>{dialog.current?.showModal();setItems(target?[target]:[]);void run(target)}}>
     <Sparkles size={14}/>{title}
   </button>
   <dialog ref={dialog} className="m-auto max-h-[88dvh] w-[min(94vw,620px)] rounded-2xl bg-white text-gray-900 shadow-2xl backdrop:bg-black/40 dark:bg-gray-900 dark:text-white"
     aria-label={title} onCancel={e=>{if(sending)e.preventDefault()}} onClose={()=>{job.current?.abort();job.current=null;load(false);setItems([])}}
     onClick={e=>{if(e.target===dialog.current&&!sending)dialog.current.close()}}>
    <div className="flex max-h-[88dvh] flex-col">
     <div className="flex items-center justify-between gap-2 border-b p-4 dark:border-gray-700">
       <div><strong>{title}</strong>
         <p className="text-xs opacity-70" role="status">{loading?done+' / '+items.length+' · ':''}
          {t('Yalnız təsdiqlədiyiniz cavab göndərilir.','Only answers you approve are sent.','Отправляются только одобренные ответы.')}</p>
       </div>
       <button disabled={sending} onClick={()=>dialog.current?.close()} aria-label={t('Bağla','Close','Закрыть')}><X size={20}/></button>
     </div>
     <div className="space-y-4 overflow-y-auto p-4">
       {error&&<p role="alert">{error}</p>}
       {!loading&&!error&&!items.length&&<p>{t('Gözləyən sual yoxdur.','No pending questions.','Нет ожидающих вопросов.')}</p>}
       {(['ready','clarify','human','waiting'] as const).map(group=>{
         const rows=items.filter(i=>(i.error?'human':i.draft?.group||'waiting')===group)
         if(!rows.length)return null
         return <section className="space-y-2" key={group}>
           <h3 className={'text-sm font-semibold '+(group==='ready'?'text-emerald-600':group==='human'?'text-amber-600':'')}>
           {group==='waiting'?t('Hazırlanır','Preparing','Подготовка'):groups[group]} · {rows.length}</h3>
           {rows.map(row=><article key={row.message} className="space-y-2 rounded-xl border p-3 text-sm dark:border-gray-700">
             <strong>{row.visitor} · #{row.thread}</strong>
             <p className="whitespace-pre-wrap break-words opacity-80">{row.question}</p>
             {row.sent?<span className="flex items-center gap-1 text-emerald-600"><Check size={16}/>{t('Göndərildi','Sent','Отправлено')}</span>:<>
             {row.error&&<p role="alert">{row.error}</p>}
             {row.draft&&!row.error&&<>
               {row.draft.group==='human'&&<p className="text-xs text-amber-600">{t('Cavabı yoxlayıb düzəliş edin.','Check the facts and edit before sending.','Проверьте и исправьте ответ.')}</p>}
               <textarea className="w-full rounded-lg bg-gray-50 p-3 dark:bg-gray-800" rows={4} maxLength={2400}
                 disabled={sending||row.busy} aria-label={t('Cavabı redaktə et','Edit answer','Изменить ответ')} value={row.value??''}
                 onChange={e=>update(row,{value:e.target.value})}/>
             </>}
             <div className="flex flex-wrap items-center justify-between gap-2">
               {(row.busy||row.draft||row.error)&&<button disabled={loading||sending} className="flex items-center gap-1 disabled:opacity-60" onClick={()=>run(row)}>
                 <RotateCw className={row.busy?'animate-spin':''} size={14}/>{row.busy?t('Hazırlanır','Preparing','Подготовка'):t('Yenidən hazırla','Regenerate','Создать заново')}
               </button>}
               {row.draft&&!row.error&&<button className="flex items-center gap-2 rounded-lg bg-purple-600 px-3 py-2 text-white disabled:opacity-40"
                 disabled={sending||row.busy||!row.value?.trim()||(row.draft.group==='human'&&row.value.trim()===row.draft.text.trim())}
                 onClick={()=>approve(row)}><Send size={14}/>{t('Ayselin adından göndər','Send as Aysel','Отправить от Айсель')}</button>}
             </div></>}
           </article>)}
         </section>
       })}
     </div>
    </div>
   </dialog>
 </>
}
