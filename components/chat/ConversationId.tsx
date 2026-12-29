'use client'

import {useEffect,useState} from 'react'
import {useLocale} from 'next-intl'
import {Check,Copy} from 'lucide-react'

export function ConversationId({id,className}:{id:number;className:string}){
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
  return (
      <button type="button" className={className} onClick={copyId}
        title={copied?copiedLabel:copyLabel} aria-label={copyLabel+' '+id}>
        #{id}{copied?<Check size={15}/>:<Copy size={15}/>}
        <span className="sr-only" role="status">{copied?copiedLabel:''}</span>
      </button>
  )
}
