'use client'

import {useEffect,useRef,useState} from 'react'
import {flushSync} from 'react-dom'
import {VoiceInput} from './AyselRecorder'
import {barClass,SendButton} from './AyselControls'
import {useSpokenReplies,SpeechControl} from './AyselPlayback'
import {VoiceSignal} from './VoiceSignal'
import {maskCredentials} from './privacy.mjs'
import ui from './Aysel.module.css'

export {SpeechControl}

// Both full-screen workspaces and embedded editors use the same session.
// Products supply the request handlers and can restore their own saved turns.
/**
 * @template Turn
 * @param {{initialWriting?:boolean,initialTurns?:Turn[]}} options
 */
export function useAyselAssistant({initialWriting=false,initialTurns=[]}={}){
  const [draft,setDraft]=useState('')
  const [writing,setWriting]=useState(initialWriting)
  const [voiceMode,setVoiceMode]=useState(false)
  const [micPhase,setMicPhase]=useState('')
  const [micKey,resetMic]=useState(0)
  const [activity,setActivity]=useState(initialTurns)
  const [pending,setPending]=useState('')
  const [busy,setBusy]=useState(false)
  const [expanded,expand]=useState(false)
  const input=useRef(null)
  const transcript=useRef(null)
  const atBottom=useRef(true)
  const request=useRef(null)
  useEffect(()=>()=>request.current?.abort(),[])
  function cancel(){
    request.current?.abort()
    request.current=null
    setPending('')
    setBusy(false)
  }
  async function run(question,action,onError){
    if(request.current)return
    const controller=request.current=new AbortController()
    setPending(question)
    setBusy(true)
    expand(true)
    try{
      await action(controller.signal)
    }catch(error){
      if(!controller.signal.aborted){setDraft(question);onError(error)}
    }finally{
      if(request.current===controller){
        request.current=null
        setBusy(false)
        setPending('')
      }
    }
  }
  // Keep a bounded request context without discarding longer visible histories.
  /** @param {string|undefined} brief @param {(turn:Turn)=>string} describe */
  function history(brief,describe){
    const entries=activity.flatMap(turn=>[turn.question,describe(turn)])
    return [...(brief?[brief]:[]),...entries].filter(Boolean).slice(-12)
      .map(value=>maskCredentials(value.slice(0,4000)))
  }
  /** @param {Turn} turn @param {{limit?:number,show?:boolean}} options */
  function complete(turn,{limit,show=true}={}){
    setActivity(previous=>{
      const next=[...previous,turn]
      return limit?next.slice(-limit):next
    })
    setDraft('')
    expand(show)
  }
  function write(){
    flushSync(()=>{
      resetMic(key=>key+1)
      setVoiceMode(false)
      setWriting(true)
    })
    input.current?.focus({preventScroll:true})
  }
  return {draft,setDraft,writing,setWriting,voiceMode,setVoiceMode,micPhase,setMicPhase,micKey,
    activity,setActivity,pending,setPending,busy,setBusy,expanded,expand,input,transcript,atBottom,
    run,cancel,write,history,complete}
}

/** @param {any} options */
export function useAyselVoice(options){
  const voice=useSpokenReplies(options)
  const {session,entering}=options
  const {micPhase,busy,setVoiceMode}=session
  useEffect(()=>{
    if(voice.notice==='failed'||!voice.enabled)setVoiceMode(false)
  },[voice.notice,voice.enabled,setVoiceMode])
  const phase=micPhase==='starting'||micPhase==='listening'?'listening':
    entering||micPhase||busy||voice.phase==='loading'?'waiting':voice.phase||'idle'
  return {...voice,displayPhase:phase,transport:options.transport,language:options.language,configured:options.configured}
}

/** @param {any} props */
export function AyselConversation({session,classes:s,label,working,open,header,renderReply,afterTurn,children,portrait='/aysel-portrait-448.webp'}){
  const {busy,pending,activity,transcript,atBottom}=session
  const turns=busy&&pending?[...activity,{question:pending,typing:true}]:activity
  useEffect(()=>{
    const el=transcript.current
    if(el&&atBottom.current)el.scrollTop=el.scrollHeight
  },[activity,pending,open,transcript,atBottom])
  return <section className={s.thread} data-open={open} aria-label={label} ref={transcript}
    onScroll={({currentTarget:el})=>{atBottom.current=el.scrollHeight-el.clientHeight-el.scrollTop<18}}
    role="log" aria-live="polite">
    {header}
    {turns.map((turn,i)=>{
      const {question,reply,typing,staff,notice,replyTo}=turn
      if(notice)return <small key={i}>{reply}</small>
      return <div className={s.turn} key={i}>
        {question&&<p className={s.bubble}>{question}</p>}
        {staff&&replyTo&&<blockquote className={s.quotedQuestion}>{replyTo}</blockquote>}
        {(reply||typing)&&<p><strong className={s.author||ui.author}>{staff||<><img src={portrait} alt="" width="24" height="24"/>Aysel</>}</strong>{' '}
          {typing?<span className={s.typing||ui.typing} role="status" aria-label={working}><i/><i/><i/></span>:
            renderReply?renderReply(reply):reply}
        </p>}
        {!typing&&afterTurn?.(turn,i)}
      </div>
    })}
    {children}
  </section>
}

/** @param {any} props */
export function AyselAssistant({session,voice,classes:s,living=true,collapsible=true,singleLine=false,
  disabled=false,readOnly=false,identity='',rows=1,autoFocus=false,label,placeholder,sendLabel,closeLabel,closeIcon,
  controls,beforeInput,afterInput,onSend,onKeyboard,onListen,onChange,onFailure,inlineSignal=false}){
  const {draft,setDraft,writing,setWriting,setVoiceMode,micKey,setMicPhase,input,busy,write,micPhase}=session
  const {language,configured,transport,displayPhase}=voice
  const compact=living&&collapsible&&!writing&&!draft
  const [review,setReview]=useState('')
  useEffect(()=>{if(!draft)setReview('')},[draft])
  useEffect(()=>{
    if(!review||!input.current)return
    const field=input.current
    field.setSelectionRange(field.value.length,field.value.length)
    field.scrollTop=field.scrollHeight
  },[review,input])
  const Field=singleLine&&!review?'input':'textarea'
  function send(value,spoken){
    if(disabled||busy||!value.trim())return
    setVoiceMode(spoken)
    onSend(maskCredentials(value),spoken)
  }
  function listen(){
    voice.stop()
    if(living){
      voice.resume()
      setWriting(false)
      setVoiceMode(true)
    }
    onListen?.()
  }
  return <form className={[s.talk,living&&barClass].filter(Boolean).join(' ')}
    data-compact={living?compact:undefined} data-filled={living&&!!draft||undefined}
    onSubmit={event=>{event.preventDefault();if(!micPhase)send(draft,false)}}>
    {controls?.(compact,()=>{onKeyboard?.();write()})}
    {living&&collapsible&&writing&&!draft&&<button type="button" className={s.fold} aria-label={closeLabel}
      onClick={()=>setWriting(false)}>{closeIcon}</button>}
    {beforeInput}
    {review&&draft&&<span className={s.caption} role="status">{review}</span>}
    {inlineSignal&&voice.phase==='speaking'&&<div className={ui.mini}>
      <VoiceSignal phase="speaking" analyser={voice.analyser} hue={215}/>
      <SpeechControl voice={voice} language={language} classes={s}/>
    </div>}
    <Field ref={input} hidden={compact} autoFocus={autoFocus} className={review?ui.reviewDraft:undefined} rows={review?4:singleLine?undefined:rows} data-chat="" autoComplete="off" autoCapitalize="none" spellCheck="false" maxLength={4000}
      onKeyDown={event=>{
        if(living&&event.key==='Escape'){setWriting(false);event.currentTarget.blur();return}
        if(event.key!=='Enter'||event.shiftKey||event.nativeEvent.isComposing||event.keyCode===229)return
        event.preventDefault()
        if(!event.repeat)event.currentTarget.form.requestSubmit()
      }}
      aria-label={label} placeholder={placeholder} value={draft}
      onFocus={()=>{if(living)setWriting(true)}} onChange={e=>{onChange?.();setDraft(e.target.value)}} readOnly={readOnly||!!micPhase}/>
    {(!living||!draft.trim())&&<VoiceInput living={living} key={identity+':'+micKey}
      classes={s} transport={transport} onPhase={setMicPhase} onTranscript={living?text=>send(text,true):undefined}
      onReview={message=>{setReview(message);setVoiceMode(false);setWriting(true)}}
      configured={configured} language={language} busy={busy||disabled} draft={draft} setDraft={setDraft} onListen={listen} onFailure={onFailure}/>}
    {afterInput}
    {(!living||draft.trim())&&<SendButton className={s.send} label={sendLabel} disabled={!draft.trim()||busy||disabled||!!micPhase}/>}
  </form>
}

// Keep the session above this boundary. Removing the recorder releases its
// microphone without submitting a partial turn. The preference is per origin.
/** @param {any} props */
export function AyselPanel({children,voice,portrait='/aysel-portrait-448.webp',
  minimizeLabel,restoreLabel,defaultExpanded=true,preference='default',enabled=true,onMinimize,openRequest}){
  const key='satis.aysel.panel.'+preference
  const [open,setOpen]=useState(null)
  const toggle=useRef(null)
  const panel=useRef(null)
  const moved=useRef(false)
  useEffect(()=>{
    let saved
    try{saved=localStorage.getItem(key)}catch{/* Storage is optional. */}
    setOpen(saved==='open'||saved!=='minimized'&&defaultExpanded)
  },[key,defaultExpanded])
  useEffect(()=>{
    if(!openRequest)return
    moved.current=true
    setOpen(true)
    try{localStorage.setItem(key,'open')}catch{/* Storage is optional. */}
  },[key,openRequest])
  const collapsed=enabled&&open===false
  const muted=voice?.minimized
  useEffect(()=>{
    if(!muted)return
    muted.current=collapsed
    return ()=>{muted.current=false}
  },[muted,collapsed])
  useEffect(()=>{
    if(!moved.current)return
    moved.current=false
    toggle.current?.focus({preventScroll:true})
    if(open)panel.current?.scrollIntoView?.({block:'nearest',behavior:'instant'})
  },[open])
  function change(next){
    moved.current=true
    if(!next){voice?.stop();onMinimize?.()}
    try{localStorage.setItem(key,next?'open':'minimized')}catch{/* Keep in-memory state. */}
    setOpen(next)
  }
  const dock=typeof children==='function'
  if(!enabled)return dock?children(null):children
  if(open===null&&(!dock||!defaultExpanded))return null
  if(collapsed)return <button type="button" ref={toggle} className={ui.restore} data-aysel-restore=""
    aria-label={restoreLabel} title={restoreLabel} aria-expanded="false" onClick={()=>change(true)}>
    <img src={portrait} alt="" width="50" height="50"/>
  </button>
  const button=<button type="button" ref={toggle} className={ui.minimize} data-dock-control={dock||undefined} data-aysel-minimize=""
      aria-expanded="true" title={minimizeLabel} onClick={()=>change(false)}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 9l7 7 7-7"/>
      </svg>{minimizeLabel}
    </button>
  if(dock)return children(button)
  return <div ref={panel} className={ui.panel} data-aysel-panel="" data-reopened={moved.current}>
    {button}
    {children}
  </div>
}
