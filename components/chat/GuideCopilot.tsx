'use client'
import {useState} from 'react'
import {apiClient} from '@/lib/api/client'
import type {Command} from './CustomerPanel'
import {Sparkles} from 'lucide-react'
import s from './WebThread.module.css'
type Suggestion={revision:number;command:Command|null;reason:string}
export default function GuideCopilot({path,revision,apply,t,names}:{path:string;revision:number;apply:(cmd:Command)=>void;t:(a:string,b:string,c:string)=>string;names:Record<string,string>}){
 const [note,write]=useState('')
 const [draft,show]=useState<Suggestion>()
 const [busy,setBusy]=useState(false)
 const [error,warn]=useState(false)
 async function ask(){
   if(!note.trim()||busy)return
   setBusy(true);warn(false);show(undefined)
   try{
     const result=await apiClient.post<Suggestion>(path,{action:'copilot',revision,instruction:note.trim()},{timeout:42000})
     if(result.data.revision!==revision)throw Error()
     show(result.data)
   }catch{warn(true)}
   finally{setBusy(false)}
 }
 const cmd=draft?.command
 return <details className={s.copilot}>
   <summary><Sparkles size={15}/> {t('Ayseldən məsləhət al','Private copilot','Подсказка для агента')}</summary>
   <div><input value={note} maxLength={1200} placeholder={t('Nə göstərək?','What should we show?','Что показать?')}
      onChange={e=>{write(e.target.value);show(undefined)}} disabled={busy} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)ask()}}/>
    <button disabled={busy||!note.trim()} onClick={ask}>{busy?'…':t('Təklif al','Suggest','Предложить')}</button></div>
   {error&&<p role="alert">{t('Təklif hazırlamaq alınmadı.','No suggestion available. Try again.','Не удалось подготовить предложение.')}</p>}
   {draft&&<p>{draft.reason}</p>}
   {cmd&&<><b>{[cmd.type,names[cmd.target]||cmd.target,names[cmd.other]||cmd.other].filter(Boolean).join(' · ')}</b>
    {cmd.text&&<blockquote>{cmd.text}</blockquote>}
    <div><button onClick={()=>show(undefined)}>{t('İmtina et','Dismiss','Отмена')}</button>
     <button data-picked="true" onClick={()=>{apply(cmd);show(undefined)}}>{t('Təsdiqlə və göstər','Approve and show','Подтвердить и показать')}</button></div></>}
 </details>
}
