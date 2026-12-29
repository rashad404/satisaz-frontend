'use client'

import {useEffect,useRef,useState} from 'react'
import {MicrophoneButton} from './AyselControls'
import {speechTurn} from './speech.mjs'

const copy={
  insecure:['Mikrofon üçün HTTPS lazımdır.','The microphone needs HTTPS.','Для микрофона нужен HTTPS.'],
  unsupported:['Bu brauzerdə mikrofon dəstəklənmir.','This browser does not support voice input.','Браузер не поддерживает голосовой ввод.'],
  starting:['Mikrofon açılır...','Starting microphone...','Включаем микрофон...'],
  test:['Səsli yazmaq üçün sınaq rejimini söndürün.','Turn off test mode to dictate.','Для диктовки выключите тестовый режим.'],
  silent:['Səsinizi eşitmədim. Bir də cəhd edin.','No speech detected. Try again.','Не слышно голоса. Попробуйте ещё раз.'],
  denied:['Brauzerdə mikrofona icazə verin.','Allow microphone access in your browser.','Разрешите доступ к микрофону в браузере.'],
  limited:['30 saniyə tamam oldu. Mesaj göndərilmədi. Mətni tamamlayıb göndərin.','The 30-second limit was reached. Your message was not sent. Finish it below and send.','Прошло 30 секунд. Сообщение не отправлено. Допишите текст и отправьте его.'],
  interrupted:['Səs yazısı kəsildi. Mesaj göndərilmədi. Mətni tamamlayıb göndərin.','Recording stopped. Your message was not sent. Finish it below and send.','Запись прервалась. Сообщение не отправлено. Допишите текст и отправьте его.'],
  truncated:['Yalnız ilk 4000 simvol sığdı. Mətni yoxlayın.','Only the first 4000 characters fit. Check your message.','Поместились только первые 4000 символов. Проверьте текст.'],
  open:['Səsli yaz','Voice input','Голосовой ввод'],
  heard:['Mətni yoxlayın, sonra göndərin.','Check the text before sending.','Проверьте текст перед отправкой.'],
  listening:['Dinləyirəm...','Listening...','Слушаю...'],
  unclear:['Sözlərinizi aydın eşitmədim. Bir də deyə bilərsiniz?','I could not make that out. Please try again.','Не удалось разобрать слова. Повторите, пожалуйста.'],
  processing:['Səs mətnə çevrilir...','Transcribing...','Распознаю речь...'],
  unavailable:['Səsi mətnə çevirmək alınmadı. Mesajınızı yazın.','Voice input is unavailable. Please type your message.','Голосовой ввод недоступен. Напишите сообщение.'],
  stop:['Dayandır','Stop','Остановить'],
}

function release(session){
  session.recognition?.abort()
  clearTimeout(session.timer)
  clearTimeout(session.tail)
  if(session.node){
    session.node.port.onmessage=null
    session.node.disconnect()
  }
  session.stream?.getTracks().forEach(track=>track.stop())
  if(session.ctx?.state!=='closed')session.ctx?.close().catch(()=>{})
}
/** @param {any} options */
export function useAyselRecorder({language,busy,draft="",setDraft,onListen,configured,onActiveChange,onPhase,onTranscript,onReview,living=false,transport,onFailure}){
  const [supported,enable]=useState(false)
  const [status,setStatus]=useState('')
  const meter=useRef(null)
  const engine=useRef(null)
  const send=useRef(onTranscript)
  send.current=onTranscript
  const text=k=>copy[k][language]
  function transcript(session,value){
    const message=value.trim()
    if(!message)return setStatus('silent')
    const full=[draft.trim(),message].filter(Boolean).join(' ')
    const review=full.length>4000?'truncated':session.review
    if(!review&&send.current&&!draft.trim()){
      setStatus('')
      send.current(message)
      return
    }
    if(!setDraft){setStatus('unavailable');return}
    if(review)onReview?.(text(review))
    setDraft(full.slice(0,4000))
    setStatus(review||'heard')
  }
  function stop(){
    const session=engine.current
    engine.current=null
    if(!session)return
    session.abort.abort()
    release(session)
  }
  useEffect(()=>{
    enable(!!(navigator.mediaDevices?.getUserMedia&&window.AudioWorkletNode&&window.AudioContext&&window.isSecureContext))
    const leave=()=>{
      const session=engine.current
      if(!document.hidden||!session)return
      session.review='interrupted'
      if(session.node)finish(session)
      else if(session.recognition)session.recognition.stop()
      else{stop();setStatus('')}
    }
    document.addEventListener('visibilitychange',leave)
    return ()=>{document.removeEventListener('visibilitychange',leave);stop()}
  },[])
  useEffect(()=>{stop();setStatus('')},[language,busy,configured])
  useEffect(()=>{
    if(!status||engine.current)return
    const id=setTimeout(()=>setStatus(''),5000)
    return ()=>clearTimeout(id)
  },[status])
  async function finish(session,reason){
    if(engine.current!==session||session.finishing)return
    if(reason)session.review=reason
    session.finishing=true
    release(session)
    const frames=session.turn.frames()
    if(!frames.length){stop();setStatus('silent');return}
    setStatus('processing')
    try{
      let peak=0
      for(const frame of frames)for(const sample of frame)peak=Math.max(peak,Math.abs(sample))
      const gain=Math.min(8,24000/Math.max(1,peak))
      if(gain>1)for(const frame of frames)for(let i=0;i<frame.length;i++)frame[i]=Math.round(frame[i]*gain)
      const value=await transport.transcribe(new Blob(frames,{type:'application/octet-stream'}),session.abort.signal)
      if(engine.current!==session)return
      if(typeof value!=='string'||!value.trim())throw Error('Empty transcript')
      engine.current=null
      transcript(session,value)
    }catch(error){
      if(engine.current===session){stop();setStatus((error.status||error.response?.status)===422?'unclear':'unavailable')}
    }
  }
  async function toggle(){
    if(busy)return
    const previous=engine.current
    if(previous){
      if(previous.finishing||previous.tail)return
      if(previous.recognition){previous.recognition.stop();return}
      if(!previous.node){stop();setStatus('')}
      else{
        setStatus('processing')
        previous.tail=setTimeout(()=>finish(previous),350)
      }
      return
    }
    if(!configured){setStatus('test');return}
    if(!supported||!transport.transcribe){
      const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
      if(!transport.browserFallback||!window.isSecureContext||!Engine){
        setStatus(window.isSecureContext?'unsupported':'insecure')
        return
      }
      onListen?.()
      const session={abort:new AbortController()}
      engine.current=session
      try{
        const recognition=session.recognition=new Engine()
        recognition.lang=['az-AZ','en-US','ru-RU'][language]
        recognition.onresult=event=>{
          if(engine.current!==session)return
          const value=event.results[0][0].transcript.trim()
          stop()
          if(event.results[0].isFinal===false)session.review='interrupted'
          transcript(session,value)
        }
        recognition.onerror=()=>{if(engine.current===session){stop();setStatus('unavailable')}}
        recognition.onend=()=>{if(engine.current===session){engine.current=null;setStatus('')}}
        setStatus('listening')
        recognition.start()
      }catch{stop();setStatus('unavailable')}
      return
    }
    const session={abort:new AbortController(),turn:speechTurn(living?13:25)}
    engine.current=session
    setStatus('starting')
    try{
      onListen?.()
      const ctx=session.ctx=new AudioContext()
      await ctx.resume()
      if(engine.current!==session)return
      session.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
      if(engine.current!==session){release(session);return}
      for(const track of session.stream.getTracks()){
        track.onended=()=>finish(session,'interrupted')
        track.onmute=()=>finish(session,'interrupted')
      }
      await ctx.audioWorklet.addModule('/aysel-mic.js')
      if(engine.current!==session||session.finishing)return
      const node=session.node=new AudioWorkletNode(ctx,'aysel-mic')
      node.port.onmessage=({data})=>{
        if(engine.current!==session||session.finishing)return
        const {rms,done,limited}=session.turn.push(data)
        if(meter.current){
          const bars=meter.current.children
          for(let i=0;i<bars.length-1;i++)bars[i].style.transform=bars[i+1].style.transform
          bars[bars.length-1].style.transform='scaleY('+Math.min(1,.1+Math.max(0,rms-95)/1450)+')'
        }
        if(done)finish(session,limited?'limited':undefined)
      }
      ctx.createMediaStreamSource(session.stream).connect(node)
      node.connect(ctx.destination)
      session.timer=setTimeout(()=>finish(session,'limited'),30000)
      setStatus('listening')
    }catch(error){
      if(engine.current===session){stop();setStatus(error.name==='NotAllowedError'?'denied':'unavailable')}
    }
  }
  const active=['starting','listening','processing'].includes(status)
  useEffect(()=>{
    onActiveChange?.(active)
    return ()=>{if(active)onActiveChange?.(false)}
  },[active,onActiveChange])
  useEffect(()=>{
    onPhase?.(active?status:'')
    return ()=>onPhase?.('')
  },[active,status,onPhase])
  const failure=useRef(onFailure)
  failure.current=onFailure
  useEffect(()=>{
    if(status&&!active&&!['heard','truncated','limited','interrupted'].includes(status))failure.current?.()
  },[status,active])
  return {supported,status,active,meter,toggle,text,recording:!!engine.current&&status!=='processing'}
}

export function VoiceInput({classes:s,...props}){
  const {living,busy,draft}=props
  const {supported,status,meter,toggle,text,recording}=useAyselRecorder(props)
  if(!supported&&!living)return null
  const routine=['starting','listening','processing','heard'].includes(status)
  const processing=status==='processing'
  const label=text(processing?'processing':recording?'stop':'open')
  return <>
    {living&&status==='listening'&&<span ref={meter} className={s.micLevel} data-mic-level="" aria-hidden="true">
      {Array.from({length:21},(_,i)=><i key={i}/>)}
    </span>}
    <MicrophoneButton className={s.mic} recording={recording} processing={processing} label={label}
      onClick={toggle} disabled={busy||processing||(!recording&&draft.length===4000)}
      data-mic-state={status} aria-description={routine&&!processing?text(status):undefined}/>
    {status&&!routine&&<span className={s.caption} role="status">{text(status)}</span>}
  </>
}
