'use client'

import {useEffect,useRef,useState} from 'react'
import {AyselAssistant,AyselConversation,AyselPanel,SpeechControl,useAyselAssistant,useAyselVoice} from './AyselAssistant'
import {AyselDock} from './AyselDock'
import {VoiceSignal} from './VoiceSignal'
import ui from './Aysel.module.css'

// Products supply localized copy, safe actions and their server transport.
/** @param {any} props */
export default function AyselSupport({preference,language,locale,transport,ask,labels,afterTurn,help,openRequest}){
  const session=useAyselAssistant({initialWriting:true})
  const voice=useAyselVoice({session,language,configured:true,transport,owner:preference})
  const [failed,setFailed]=useState(false)
  const container=useRef(null)
  const offset=useRef(null)
  function minimize(){
    container.current?.querySelector('[data-aysel-minimize]')?.click()
  }
  useEffect(()=>{
    function outside(event){
      if(container.current&&!container.current.contains(event.target))minimize()
    }
    document.addEventListener('pointerdown',outside)
    return ()=>document.removeEventListener('pointerdown',outside)
  },[])
  function send(value,spoken){
    const question=value.trim()
    voice.stop()
    setFailed(false)
    return session.run(question,async signal=>{
      const history=session.history(null,turn=>turn.reply)
      const answer=await ask({question,history,locale,spoken},signal)
      if(signal.aborted)return
      if(spoken&&answer.speech)await voice.playWithView(answer.speech,answer.reply,locale)
      if(!signal.aborted)session.complete({question,...answer},{limit:40})
    },()=>setFailed(true))
  }
  return <div data-living="" className={ui.support} ref={container}
    onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();minimize()}}}>
    <AyselPanel preference={preference} defaultExpanded={false} voice={voice}
      openRequest={openRequest} minimizeLabel={labels.minimize} restoreLabel={labels.restore}>
      {toggle=><AyselDock label={labels.move} offset={offset}>
        <section className={ui.supportBody} aria-label={labels.history}>
          <div className={ui.supportTop}>
            <VoiceSignal phase={voice.displayPhase} analyser={voice.analyser}/>
            <strong>Aysel</strong>
            <SpeechControl voice={voice} language={language} classes={ui}/>
            {toggle}
          </div>
          {!session.activity.length&&!session.pending&&<p className={ui.greeting}>{labels.greeting}</p>}
          <AyselConversation classes={ui} session={session} open label={labels.history} working={labels.waiting} afterTurn={afterTurn}/>
          {failed&&<p role="alert" className={ui.failure}>{labels.error} {help}</p>}
          <AyselAssistant session={session} voice={voice} classes={ui} singleLine collapsible={false}
            label={labels.write} placeholder={voice.displayPhase==='listening'?labels.listening:labels.placeholder}
            sendLabel={labels.send} readOnly={session.busy} onSend={send} onChange={()=>setFailed(false)}/>
        </section>
      </AyselDock>}
    </AyselPanel>
  </div>
}
