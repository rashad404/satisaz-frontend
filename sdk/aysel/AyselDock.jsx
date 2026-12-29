'use client'
import {AyselPanel} from './AyselAssistant'
import ui from './Aysel.module.css'
import {useRef,useEffect} from 'react'

// Shared with Ureb. The host supplies localized labels and styling.
/** @param {any} props */
export function AyselDock({panel,...props}){
  if(!panel)return <DraggableDock {...props}/>
  return <AyselPanel {...panel}>{button=><DraggableDock {...props} minimize={button}/>}</AyselPanel>
}

function DraggableDock({label,children,offset=null,classes=ui,minimize=null}){
  const dock=useRef(null),drag=useRef(null),saved=useRef(null)
  const position=offset||saved
  function reset(){
    drag.current=null
    position.current=null
    dock.current.style.transform=''
  }
  function place(){
    if(!position.current)return
    const el=dock.current
    el.style.transform=''
    const form=el.querySelector('form').getBoundingClientRect()
    const grip=el.getBoundingClientRect()
    const {x,y}=position.current
    // Keep the grip reachable and the wider text field on screen without losing the saved offset.
    const left=Math.max(-form.left,Math.min(innerWidth-form.right,x))
    const bounds=el.closest('[data-keyboard-open]')?.getBoundingClientRect()
    const top=Math.max((bounds?.top??0)-grip.top,Math.min((bounds?.bottom??innerHeight)-form.bottom,y))
    el.style.transform='translate('+left+'px,'+top+'px)'
  }
  useEffect(()=>{
    // Mobile browsers can pan and shrink the visual viewport without resizing 100dvh.
    const viewport=window.visualViewport
    const screen=dock.current.closest('[data-living]')
    let frame
    function fit(){
      const field=document.activeElement
      const editing=screen.contains(field)&&field.matches('input,textarea,[contenteditable=true]')
      const wasOpen=screen.hasAttribute('data-keyboard-open')
      const open=Math.abs(viewport.scale-1)<.01&&innerHeight-viewport.height>90&&(editing||wasOpen)
      if(!open&&!wasOpen)return
      screen.toggleAttribute('data-keyboard-open',open)
      if(open){
        screen.style.setProperty('--visible-height',viewport.height+'px')
        screen.style.setProperty('--visible-top',viewport.offsetTop+'px')
      }else{
        screen.style.removeProperty('--visible-height')
        screen.style.removeProperty('--visible-top')
      }
      place()
      if(open&&editing){
        const pane=field.closest('[data-step]')
        if(!pane)return
        const box=field.getBoundingClientRect(),area=pane.getBoundingClientRect()
        if(box.bottom>area.bottom-10||box.top<area.top+10)
          field.scrollIntoView({block:'nearest',behavior:'instant'})
      }
    }
    function schedule(){
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(fit)
    }
    if(screen&&viewport){
      viewport.addEventListener('resize',schedule)
      viewport.addEventListener('scroll',schedule)
      screen.addEventListener('focusin',schedule)
      schedule()
    }
    const observer=new ResizeObserver(place)
    observer.observe(dock.current)
    observer.observe(dock.current.querySelector('form'))
    window.addEventListener('resize',place)
    return ()=>{
      cancelAnimationFrame(frame)
      viewport?.removeEventListener('resize',schedule)
      viewport?.removeEventListener('scroll',schedule)
      screen?.removeEventListener('focusin',schedule)
      observer.disconnect()
      screen?.removeAttribute("data-keyboard-open")
      screen?.style.removeProperty("--visible-height")
      screen?.style.removeProperty("--visible-top")
      window.removeEventListener('resize',place)
    }
  },[])
  function start(e){
    if(!e.isPrimary||e.button!==0)return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const rect=dock.current.getBoundingClientRect()
    dock.current.style.transform=''
    const base=dock.current.getBoundingClientRect()
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left-base.left,top:rect.top-base.top}
    place()
  }
  function move(e){
    const d=drag.current
    if(!d||e.pointerId!==d.id)return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    if(Math.abs(dx)+Math.abs(dy)<4&&!d.moved)return
    d.moved=true
    position.current={x:d.left+dx,y:d.top+dy}
    place()
  }
  return <div className={classes.dock} ref={dock}>
    <div className={minimize?ui.dockTools:undefined}>
    <button type="button" className={ui.grip+' '+(classes.handle||'')} aria-label={label} title={label}
      onPointerDown={start} onPointerMove={move} onPointerCancel={()=>{drag.current=null}}
      onPointerUp={()=>{if(!drag.current?.moved)reset();drag.current=null}}
      onClick={e=>{if(!e.detail)reset()}}><span/></button>
    {minimize}
    </div>
    {children}
  </div>
}
