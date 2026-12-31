import {useRef,useState,useEffect} from 'react'
const ca='0x9d611d1ef54482c51c541995ae5a3cf4987dee22'

export function Contract(){
 const [label,show]=useState('Copy CA')
 const address=useRef<HTMLElement>(null)
 const timer=useRef<number>()
 useEffect(()=>()=>clearTimeout(timer.current),[])
 async function copy(){
  try{
   await navigator.clipboard.writeText(ca)
   show('Copied')
  }catch{
   if(address.current)window.getSelection()?.selectAllChildren(address.current)
   show('Copy manually')
  }
  clearTimeout(timer.current)
  timer.current=window.setTimeout(()=>show('Copy CA'),3000)
 }
 return <section id="contract" aria-label="RalphX token contract" className="rx-contract">
  <strong>$RALPHX <small>· X Layer</small></strong>
  <code ref={address}>{ca}</code>
  <button type="button" onClick={copy} aria-live="polite">{label}</button>
 </section>
}
