import {Analysis} from './Analysis'
import {useState, useRef, useEffect} from 'react'
import {slh_dsa_sha2_128s as slh} from '@noble/post-quantum/slh-dsa.js'
import {hex,hash,digest,verify,skill} from './journal.mjs'
import {BlockView,useReader} from './Live'

type Journal = {key:string, entries:{event:(string|number)[],sig:string}[]}
type State = Awaited<ReturnType<typeof verify>>
export function Permissions(){
  const keys=useRef<ReturnType<typeof slh.keygen>>()
  const [journal,setJournal]=useState<Journal>()
  const [state,setState]=useState<State>()
  const [now,tick]=useState(Date.now)
  const [ttl,setTTL]=useState(600)
  const [busy,setBusy]=useState(false)
  const {authorize}=useReader()
  const [error,setError]=useState('')
  useEffect(()=>{
    const id=setInterval(()=>tick(Date.now()),1000)
    return ()=>clearInterval(id)
  },[])
  const active=!!state && state.expiry>now
  useEffect(()=>{
    authorize(!busy&&active?state!.expiry:0)
    return ()=>authorize(0)
  },[active,busy,state,authorize])
  const seconds=active?Math.ceil((state!.expiry-now)/1000):ttl
  const count=journal?.entries.length??0
  async function sign(action:string){
    setBusy(true)
    setError('')
    try{
      await new Promise(resolve=>setTimeout(resolve,70))
      const pair=keys.current??=slh.keygen()
      const next:Journal=structuredClone(journal??{key:hex(pair.publicKey),entries:[]})
      const event:(string|number)[]=[action,Date.now()]
      if(action==='register')event.push('Block Reader')
      if(action==='grant')event.push(hex(await hash(skill)),ttl)
      const message=await digest(next.key,count,state?.head??'',event)
      next.entries.push({event,sig:hex(slh.sign(message,pair.secretKey))})
      const checked=await verify(next)
      setState(checked)
      setJournal(next)
      tick(Date.now())

    }catch{setError('Signing failed. Use a secure browser connection and retry.')}
    finally{setBusy(false)}
  }
  function download(){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(journal)],{type:'application/json'}))
    a.download='ralphx-'+count+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  return <div className="rx-panel">
    <div className="rx-row sb-meta"><span>Block Reader</span><span>{active?'Active · '+Math.ceil((state!.expiry-now)/1000)+'s':!state?'New':state.status==='GRANTED'?'Expired':state.status.toLowerCase()}</span></div>
    <div className="rx-dial"><div><small>{active?'Time remaining':'Grant duration'}</small>
     <strong key={seconds}>{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}</strong></div>
     <div className="rx-clock" style={{background:'conic-gradient(#d5eea5 '+100*seconds/ttl+'%,#ffffff20 0)'}} aria-hidden="true"><i style={{transform:'rotate('+(active?-seconds*6:now/1000*6)+'deg)'}}/></div>
    </div>
    <label className="rx-row">Access duration<select disabled={active||busy} value={ttl} onChange={e=>setTTL(+e.target.value)}><option value={60}>1 minute</option><option value={600}>10 minutes</option><option value={3600}>1 hour</option></select></label>
    <div className="rx-row">
      <button disabled={busy||(!active&&count>=23)} onClick={()=>sign(!journal?'register':active?'revoke':'grant')}>{busy?'Signing…':!journal?'Register agent':active?'Revoke access':'Grant access'}</button>
      {journal&&<button disabled={busy} onClick={download}>Export JSON</button>}
    </div>
    {active&&!busy&&<BlockView/>}
    {active&&!busy&&keys.current&&state&&<Analysis key={state.head} head={state.head} secret={keys.current.secretKey} expiry={state.expiry} journal={journal}/>}
    {journal&&state&&<div className="rx-log">
      <span>Signed history</span>
      {journal.entries.map(({event},i)=><div className="rx-row" key={i}><span>{String(i+1).padStart(2,'0')} / {event[0]}</span><time>{new Date(event[1]).toLocaleTimeString()}</time></div>)}
      <small>Latest record hash</small><code key={state.head}>{state.head}</code>
    </div>}
    <small aria-live="polite">{error||(count>=23?'Session limit. Export your record before refreshing.':'Keys stay in this tab. Export before refreshing.')}</small>
  </div>
}

export function Verify(){
  const [result,set]=useState('Choose an exported RalphX record.')
  const [metrics,measure]=useState('')
  const [busy,lock]=useState(false)
  async function check(file:File){
    lock(true);measure('')
    const start=performance.now()
    set('Checking signatures…')
    try{
      if(file.size>500000)throw Error()
      const j=JSON.parse(await file.text())
      const s=await verify(j)
      measure(j.entries.length+' signed · '+file.size.toLocaleString()+' bytes · '+(performance.now()-start).toFixed(1)+' ms')
      set('Valid signatures · '+s.name+' · '+j.entries.length+' events · Last event: '+j.entries.at(-1).event[0])
    }catch{set('Could not verify this record. Check the JSON file.')}
    finally{lock(false)}
  }
  return <div className="rx-panel">
    <span className="sb-meta">SLH-DSA-SHA2-128s</span>
    <div className="rx-fingerprint" aria-hidden="true">{Array.from({length:52},(_,i)=><i key={i} style={{height:25+75*Math.abs(Math.cos(i*.72))+'%',animationDelay:-i*.085+'s'}}/>)}</div>
    {metrics&&<small>{metrics}</small>}
    <label className="rx-file">Choose JSON<input disabled={busy} type="file" accept=".json" onChange={e=>{
      const file=e.target.files?.[0]
      if(file)void check(file)
      e.target.value=''
    }}/></label>
    <output aria-live="polite">{result}</output>
    <small>Files stay on your device.</small>
  </div>
}
