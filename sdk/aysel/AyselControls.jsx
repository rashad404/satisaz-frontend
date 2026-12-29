'use client'
import {useEffect,useRef} from 'react'
import ui from './Aysel.module.css'

export const barClass = ui.bar

export function AyselControls({optionsLabel,writeLabel,compact,write,menuClass='',children}){
  const menu=useRef(null)
  useEffect(()=>{
    const close=e=>{
      if(menu.current&&!menu.current.contains(e.target))menu.current.open=false
    }
    document.addEventListener('pointerdown',close)
    document.addEventListener('focusin',close)
    return ()=>{
      document.removeEventListener('pointerdown',close)
      document.removeEventListener('focusin',close)
    }
  },[])
  return <>
    <details ref={menu} className={ui.menu+' '+menuClass} onKeyDown={e=>{
      if(e.key==='Escape'){
        menu.current.open=false
        menu.current.querySelector('summary').focus()
      }
    }}>
      <summary aria-label={optionsLabel}>
        <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>
      </summary>
      <div>{children}</div>
    </details>
    {compact&&<button className={ui.key} data-keyboard="" type="button" aria-label={writeLabel} onClick={write}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="2"/>
        <path d="M6 9h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M6 12h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M8 15.5h8"/>
      </svg>
    </button>}
  </>
}

export function MicrophoneButton({recording,processing,label,className='',...props}){
  return <button {...props} type="button" className={ui.primary+' '+className} data-voice-active={recording}
    aria-label={label} title={label} aria-pressed={recording} aria-busy={processing}>
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      {processing?<><circle cx="12" cy="12" r="8.5" opacity=".2"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"/></>:
        recording?<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>:<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6"/></>}
    </svg>
  </button>
}

export function SendButton({label,className='',...props}){
  return <button {...props} type="submit" className={ui.primary+' '+className} aria-label={label} onMouseDown={e=>e.preventDefault()}>
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>
  </button>
}
