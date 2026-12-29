'use client'
import {useRef,useEffect} from 'react'
import s from './Aysel.module.css'

function Signal({reverse,hue}){
  return <svg viewBox="0 0 280 96" preserveAspectRatio="none" aria-hidden="true">
    {Array.from({length:60},(_,j)=>{
      const i=reverse?59-j:j,x=i/59
      const amp=Math.round(2+Math.pow(x,.66)*(7+32*Math.pow(Math.sin(x*8.8+.64+(reverse?.5:0)),4)+6*Math.sin(i*2.1)))
      return <path key={j} stroke={'hsl('+Math.round(hue+18*x)+' 60% '+Math.round(77-44*x)+'%)'} strokeWidth="2.8" strokeLinecap="round" d={'M'+(j*4.65+2)+' '+(48-amp)+'v'+(amp*2)}/>
    })}
  </svg>
}

export function VoiceSignal({phase='idle',analyser=null,classes=s,hue=155,portrait='/aysel-portrait-448.webp'}){
  const signal=useRef(null)
  const speaking=phase==='speaking'
  useEffect(()=>{
    if(!speaking||!analyser||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const element=signal.current
    const samples=new Uint8Array(analyser.fftSize)
    let frame
    function update(){
      analyser.getByteTimeDomainData(samples)
      let power=0
      for(const sample of samples)power+=(sample-128)**2
      const level=Math.min(1,.08+Math.sqrt(power/samples.length)/20)
      element.style.setProperty('--level',level.toFixed(2))
      frame=requestAnimationFrame(update)
    }
    update()
    return ()=>{cancelAnimationFrame(frame);element.style.removeProperty('--level')}
  },[speaking,analyser])
  return <div ref={signal} className={classes.signal} data-voice-phase={phase} aria-hidden="true">
    {speaking&&<Signal hue={hue}/>}
    <span className={classes.portrait}><img src={portrait} alt="" width="448" height="448"/></span>
    {phase==='waiting'&&<span className={classes.thinking} data-thinking=""><i/><i/><i/></span>}
    {speaking&&<Signal hue={hue} reverse/>}
  </div>
}
