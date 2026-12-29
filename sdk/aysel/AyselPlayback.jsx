'use client'

import {useCallback,useEffect,useRef,useState} from 'react'
import {speechPlayer,speechKey,voiceOn,saveVoice,takeSpeechContext} from './speechPreference.mjs'

const words={
  on:['Cavabları səsləndir','Speak replies','Озвучивать ответы'],
  off:['Səsi söndür','Turn voice off','Отключить озвучивание'],

  missing:['Səs hələ qoşulmayıb.','Voice is not configured yet.','Озвучивание ещё не настроено.'],
  enabled:['Aysel yeni cavabları səsləndirəcək.','Aysel will speak new replies.','Айсель озвучит новые ответы.'],
  failed:['Cavabı səsləndirmək alınmadı.','Could not play this reply.','Не удалось озвучить ответ.'],
  stop:['Dayandır','Stop reading','Остановить чтение'],
  loading:['Səs hazırlanır...','Preparing audio...','Подготовка аудио...']
}

export function useSpokenReplies({configured,owner,language,chime,transport}){
  const preference=speechKey(owner)
  const [enabled,enable]=useState(true)
  const [notice,show]=useState('')
  const [phase,setPhase]=useState('')
  const minimized=useRef(false)
  const state=useRef({active:false,serial:0})
  function remember(value){
    state.current.active=value
    enable(value)
    saveVoice(preference,value)
  }
  const resume=useCallback(()=>{
    const audio=state.current
    if(!audio.active)return
    // A refresh discards the audio context. Recreate it during the user's send gesture.
    try{
      audio.context??=takeSpeechContext()||new (window.AudioContext||window.webkitAudioContext)()
      if(audio.context.state!=='running')audio.context.resume().catch(()=>show('failed'))
    }catch{show('failed')}
  },[])
  const stop=useCallback(()=>{
    const audio=state.current
    audio.serial++
    audio.analyser=null
    audio.abort?.abort()
    if(audio.source){audio.source.onended=null;audio.source.stop();audio.source=null}
    setPhase('')
    show('')
  },[])
  useEffect(()=>{
    const leave=()=>{if(document.hidden)stop()}
    document.addEventListener('visibilitychange',leave)
    return ()=>{document.removeEventListener('visibilitychange',leave);stop()}
  },[stop])
  useEffect(()=>{
    stop()
    const saved=voiceOn(preference)
    const sync=event=>{
      if(event.key!==preference)return
      const active=voiceOn(preference)
      if(!active)stop()
      state.current.active=active
      enable(active)
    }
    window.addEventListener('storage',sync)
    state.current.active=saved
    enable(saved)
    return ()=>{
      const audio=state.current
      window.removeEventListener('storage',sync)
      audio.active=false
      audio.context?.close().catch(()=>{})
      audio.context=null
    }
  },[preference,configured,stop])
  useEffect(()=>{
    // A reply can select its language and start playback in the same turn.
    if(state.current.locale!==['az','en','ru'][language])stop()
  },[language,stop])
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>show(''),4500)
    return ()=>clearTimeout(timer)
  },[notice])
  const play=useCallback(async (id,text,locale,onClipReady)=>{
    if(minimized.current)return
    const audio=state.current
    if(!audio.active){chime?.();return}
    const clip=text&&locale?transport.cachedSpeech?.(locale,text):null
    if(document.hidden||(!clip&&(!configured||!id)))return
    stop()
    audio.locale=locale
    const serial=audio.serial
    const abort=audio.abort=new AbortController()
    setPhase('loading')
    try{
      const blob=clip?await fetch(clip,{signal:abort.signal}).then(response=>{
        if(!response.ok)throw Error()
        return response.blob()
      }):await transport.speech(id,locale,abort.signal)
      if(serial!==audio.serial||!audio.active||document.hidden)return
      onClipReady?.()
      resume()
      // Media elements stretch speech without raising the voice's pitch.
      const url=URL.createObjectURL(blob)
      const player=speechPlayer(url)
      // Keep playback independent of the meter when Web Audio is unavailable.
      let media
      if(audio.context?.state==='running'&&audio.context.createMediaElementSource){
        try{
          const analyser=audio.context.createAnalyser()
          media=audio.context.createMediaElementSource(player)
          media.connect(audio.context.destination)
          media.connect(analyser)
          audio.analyser=analyser
        }catch{audio.analyser=null}
      }
      let released=false
      const release=()=>{
        if(released)return
        released=true
        media?.disconnect()
        if(audio.source===player)audio.analyser=null
        player.onended=player.onerror=null
        player.pause()
        URL.revokeObjectURL(url)
        if(audio.source===player)audio.source=null
      }
      player.stop=release
      audio.source=player
      player.onended=()=>{release();setPhase('')}
      player.onerror=()=>{release();setPhase('');show('failed')}
      try{
        await player.play()
        if(audio.source===player)setPhase('speaking')
        return
      }catch(error){
        release()
        if(serial!==audio.serial||error.name!=='NotAllowedError')throw error
      }
      // Some mobile browsers only permit the context unlocked by the send gesture.
      const buffer=await audio.context.decodeAudioData(await blob.arrayBuffer())
      if(serial!==audio.serial||!audio.active||document.hidden)return
      if(audio.context.state!=='running')throw Error()
      const source=audio.source=audio.context.createBufferSource()
      source.buffer=buffer
      source.connect(audio.context.destination)
      const analyser=audio.context.createAnalyser()
      source.connect(analyser)
      audio.analyser=analyser
      source.onended=()=>{if(audio.source===source){audio.analyser=null;audio.source=null;setPhase('')}}
      setPhase('speaking')
      source.start()
    }catch{
      if(serial===audio.serial){setPhase('');show('failed')}
    }
  },[stop,chime,configured,resume,transport])
  // play resolves on actual playback, including the unlocked AudioContext fallback.
  // Never let a stalled media element hold the workspace or speak a late reply.
  async function playWithView(id,text,locale){
    // Generating a longer answer can take several seconds. Only start the
    // media startup deadline once the browser has the audio.
    let timer,release
    const deadline=new Promise(resolve=>{release=resolve})
    function arm(ms){
      clearTimeout(timer)
      timer=setTimeout(()=>{
        if(state.current.serial===serial){stop();show('failed')}
        release()
      },ms)
    }
    const playback=play(id,text,locale,()=>arm(4500))
    const {serial,abort}=state.current
    const cancelled=()=>release()
    abort?.signal.addEventListener('abort',cancelled,{once:true})
    arm(15000)
    try{await Promise.race([playback,deadline])}
    finally{
      clearTimeout(timer)
      abort?.signal.removeEventListener('abort',cancelled)
    }
  }
  async function toggle(){
    const audio=state.current
    stop()
    if(audio.active){remember(false);return}

    const serial=audio.serial
    try{
      audio.context??=new (window.AudioContext||window.webkitAudioContext)()
      await audio.context.resume()
      if(configured&&transport.status&&process.env.NODE_ENV==='development'){
        const response=await transport.status()
        if(!(await response.json()).voice){if(serial===audio.serial)show('missing');return}
      }
      if(serial!==audio.serial)return
      remember(true);show('')
    }catch{if(serial===audio.serial)show('failed')}
  }
  return {enabled,toggle,phase,notice,play,playWithView,stop,resume,minimized,analyser:state.current.analyser}
}

export function SpeechControl({voice,language,classes:s}){
  const label=words[voice.phase?'stop':voice.enabled?'off':'on'][language]
  return <>
    <button type="button" aria-label={label} aria-pressed={voice.enabled} title={label} className={s.mic}
      aria-description={voice.phase==='loading'?words.loading[language]:voice.enabled?words.enabled[language]:undefined}
      onClick={voice.phase?voice.stop:voice.toggle}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {voice.phase?<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>:
          <><path d="M3 9v6h4l5 4V5L7 9z"/><path d={voice.enabled?'M15 8q4 4 0 8M18 5q7 7 0 14':'M16 9l6 6m0-6-6 6'}/></>}
      </svg>
    </button>
    {voice.notice&&<span role="status" className={s.caption}>{words[voice.notice][language]}</span>}
  </>
}
