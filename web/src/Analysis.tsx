import {useEffect,useRef,useState} from 'react'
import {slh_dsa_sha2_128s as slh} from '@noble/post-quantum/slh-dsa.js'
import {hash,hex} from './journal.mjs'

const url='https://api.ralphxagents.com/analysis'
export function Analysis({journal,head,secret,expiry}:{journal:unknown,head:string,secret:Uint8Array,expiry:number}){
 const [ready,setReady]=useState<boolean|null>(null)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [result,setResult]=useState<{height:number,hash:string,summary:string}>()
 const pending=useRef<AbortController>()
 useEffect(()=>{
  const control=new AbortController()
  const timer=setTimeout(()=>control.abort(),9000)
  fetch(url+'/status',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:control.signal,credentials:'omit'})
   .then(async r=>{setReady(r.ok&&(await r.json()).enabled===true)})
   .catch(()=>setReady(false)).finally(()=>clearTimeout(timer))
  return ()=>{control.abort();clearTimeout(timer);pending.current?.abort()}
 },[])
 async function analyze(){
  if(busy||result||Date.now()>=expiry)return
  setBusy(true);setMessage('')
  const controller=new AbortController()
  pending.current=controller
  const timer=setTimeout(()=>controller.abort(),Math.min(55000,expiry-Date.now()))
  try{
   await new Promise(resolve=>setTimeout(resolve,70))
   const issued=Date.now()
   const signature=hex(slh.sign(await hash(['RalphX/analysis/v1',196,head,issued]),secret))
   if(controller.signal.aborted||Date.now()>=expiry)return
   const r=await fetch(url,{method:'POST',signal:controller.signal,credentials:'omit',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({journal,issued,signature})})
   if(r.status===429)return setMessage('This grant is used or the shared limit has been reached.')
   if(r.status===403)return setMessage('Permission expired or could not be verified.')
   if(!r.ok)throw Error()
   const data=await r.json()
   if(typeof data.summary!=='string'||!Number.isSafeInteger(data.height)||typeof data.hash!=='string')throw Error()
   if(Date.now()<expiry&&!controller.signal.aborted)setResult(data)
  }catch{setMessage('Analysis unavailable. Block reading still works.')}
  finally{clearTimeout(timer);setBusy(false)}
 }
 return <div className="rx-log">
  <span>AI Block Analysis</span>
  {!ready?<small>{ready===null?'Connecting to RalphX…':'AI temporarily unavailable. Block reading still works.'}</small>:result?<div aria-live="polite">
   <strong>Analyzed block #{result.height}</strong>
   <p>{result.summary}</p><code>{result.hash}</code>
  </div>:<>
   <small>Send the signed record to RalphX for verification. Only public block data goes to the AI provider. One request per grant.</small>
   <button disabled={busy} onClick={analyze}>{busy?'Analyzing…':'Analyze latest block'}</button>
   <small role="status">{message}</small>
  </>}
 </div>
}
