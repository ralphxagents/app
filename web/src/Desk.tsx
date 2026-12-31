import {Contract} from "./Contract"
import {Pulse} from './Pulse'
import {useEffect,useState,useRef} from 'react'
import './desk.css'
type Point={height:number,balance:string,nonce:number}
type Event={time:number,hash:string,to:string,amount:string,height:number,alert:boolean}
type Agent={name:string,address:string,id:string,threshold:string,first:Point,last:Point,created:number,expires:number,checked:number,alerts:number,volume:string,transfers:number,samples:string[],history:Event[],issue?:boolean,behind?:boolean,stopped?:boolean,report?:{height:number,summary:string}}
type Data={online:boolean,agents:Agent[]}
function format(raw:string){
 const v=BigInt(raw),s=(v<0n?-v:v).toString().padStart(19,'0')
 const fraction=s.slice(-18).replace(/0+$/,'')
 return (v<0n?'−':'')+s.slice(0,-18)+(fraction?'.'+fraction:'')
}
const date=(n:number)=>new Date(n).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
function workspace(){
 let key=localStorage.getItem('rx-workspace')
 if(!key){
  key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
  localStorage.setItem('rx-workspace',key)
 }
 return key
}
async function api(op:string,input:object={}):Promise<Data>{
 const r=await fetch('https://api.ralphxagents.com/agents',{method:'POST',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(45000),
  headers:{'Content-Type':'application/json','X-Workspace':workspace()},body:JSON.stringify({op,...input})})
 if(!r.ok)throw Error(r.status===429?(op==='summary'?'Shared AI limit reached. Try again later.':'Monitor capacity reached. Remove a saved agent or try later.'):r.status===400?'Check the address, name and amount.':'Service unavailable. Refresh to check your agents.')
 return r.json()
}
function Balance({values}:{values:string[]}){
 const v=values.map(BigInt)
 const min=v.reduce((a,b)=>a<b?a:b),max=v.reduce((a,b)=>a>b?a:b)
 const points=v.map((n,i)=>[i*600/Math.max(v.length-1,1),max===min?58:105-Number((n-min)*94n/(max-min))])
 return <svg className="balance" viewBox="0 0 600 116" preserveAspectRatio="none" aria-label="Balance history in observation order">
  {[12,58,104].map(y=><path key={y} d={'M0 '+y+'H600'} stroke="#fff6e52e" strokeDasharray="3 6"/>)}
  <polyline points={points.map(p=>p.join(',')).join(' ')} stroke="#d9eea9" strokeWidth="3" fill="none"/>
  <circle cx={points.at(-1)![0]} cy={points.at(-1)![1]} r="5" fill="#fff6e5"/>
 </svg>
}
export default function Desk(){
 const [data,set]=useState<Data>(),[id,select]=useState(''),[busy,work]=useState(''),[message,say]=useState(''),[filter,show]=useState(false)
 const [form,edit]=useState({name:'OKB Watch',address:'',threshold:'100',hours:24})
 const [preview,display]=useState<string>('')
 const serial=useRef(0)
 const a=data?.agents.find(x=>x.id===id)??data?.agents[0]
 async function run(op:string,input:object={}){
  const n=++serial.current
  if(op!=='list'){work(op);say('')}
  try{
   const d=await api(op,input)
   if(n!==serial.current)return
   set(d)
   if(op==='create'){select(d.agents[0].id);show(false);display('');say('Agent started. You can close this tab.')}
  }catch(e){
   if(n!==serial.current)return
   if(op==='list')set(old=>old?{...old,online:false}:undefined)
   else say(e instanceof Error?e.message:'Request failed.')
  }finally{if(n===serial.current)work('')}
 }
 useEffect(()=>{
  document.title='Agent desk · RalphX'
  void run('list')
  const t=setInterval(()=>{if(!document.hidden&&!document.querySelector('[data-working="true"]'))void run('list')},30000)
  return ()=>{clearInterval(t);serial.current++}
 },[])
 const address=form.address.trim().toLowerCase()
 const valid=/^0x[a-f0-9]{40}$/.test(address)
 async function inspect(){
  work('preview');say('');display('')
  try{
   const r=await fetch('https://rpc.xlayer.tech',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),
    body:JSON.stringify({id:1,jsonrpc:'2.0',method:'eth_getBalance',params:[address,'latest']})})
   const b=await r.json()
   if(!r.ok||!/^0x[0-9a-f]+$/i.test(b.result))throw Error()
   display(format(BigInt(b.result).toString())+' OKB')
  }catch{say('Balance unavailable. Check the wallet and retry.')}finally{work('')}
 }
 const active=a&&!a.stopped&&a.expires>Date.now()
 return <div className="desk" data-working={!!busy}>
  <header><a href="/"><img src="/mark.svg" alt=""/>RalphX</a><span>Agent desk</span><a href="/#work">Block Reader</a></header>
  <Contract/>
  <main>
   <div className="drow"><h1>Wallet watch</h1><small>X LAYER　/　196</small></div>
   <div className="dgrid">
    <form onSubmit={e=>{e.preventDefault();if(valid&&data?.online&&!busy)void run('create',{...form,address})}}>
     <h2>Build an agent</h2>
     <label>Agent name<input required maxLength={32} pattern="[A-Za-z0-9 ._\-]{1,32}" value={form.name} onChange={e=>edit({...form,name:e.target.value})}/></label>
     <label>Public wallet address<input required placeholder="0x…" autoComplete="off" spellCheck={false} maxLength={42} value={form.address} onChange={e=>{display('');edit({...form,address:e.target.value})}}/></label>
     <button type="button" disabled={!valid||!!busy} onClick={inspect}>{busy==='preview'?'Reading…':'Check balance'}</button>
     {preview&&<output>{preview}</output>}
     <label>Alert on sends of at least (OKB)<input required inputMode="decimal" maxLength={31} value={form.threshold} onChange={e=>edit({...form,threshold:e.target.value})}/></label>
     <small>Watch for</small><div className="drow">{[1,6,24].map(h=><button type="button" key={h} aria-pressed={form.hours===h} onClick={()=>edit({...form,hours:h})}>{h} hour{h>1?'s':''}</button>)}</div>
     <button className="start" disabled={!valid||!!busy||!data?.online||!Number(form.threshold)||Number(form.threshold)<0}>{busy==='create'?'Starting…':'Start monitoring'}</button>
     <p>Read-only. Tracks successful outgoing native OKB transfers, excluding internal calls and token transfers. Alerts appear here.</p>
    </form>
    <section>
     <div className="drow"><small className={data?.online?'up':''}>{data?.online?'Worker online':'Worker offline'}</small><button disabled={!!busy} onClick={()=>{say('');void run('list')}}>Refresh</button></div>
     {message&&<p role="status">{message}</p>}
     {data?.agents.length?<div className="dnav">{data.agents.map(x=><button key={x.id} disabled={!!busy} aria-pressed={x===a} onClick={()=>{select(x.id);say('');show(false)}}>{x.name}</button>)}</div>:null}
     {!a?<div className="dhero">
      <div className="dsignal" aria-hidden="true">{Array.from({length:56},(_,i)=><i key={i} style={{animationDelay:-i*.085+'s',height:20+70*Math.abs(Math.cos(i/7))+'%'}}/>)}</div>
      <h2>Watch a wallet.<br/>Keep your keys.</h2>
      <p>{data?.online?'Choose an address and a threshold. The server keeps checking after you close this tab.':'Check a wallet balance now. Background monitoring requires the hosting worker to be online.'}</p>
     </div>:<>
      <div className="dhero">
       <div className="drow"><small>{a.stopped?'Stopped':!active?'Expired':!data?.online?'Offline':a.issue?'Retrying':a.behind?'Catching up':'Monitoring'}</small><small>Block #{a.last.height}</small></div>
       <code>{a.address}</code><h2>{format(a.last.balance)} OKB</h2>
       <Balance values={a.samples}/>
       <div className="drow"><small>{a.samples.length} observations shown</small><small>{date(a.checked)}</small></div>
      </div>
      <div className="dmetrics">{[['Balance change',format(String(BigInt(a.last.balance)-BigInt(a.first.balance)))+' OKB'],['Sent',format(a.volume)+' OKB'],['Alerts',a.alerts]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
      <p>Threshold {a.threshold} OKB · {date(a.created)} – {date(a.expires)} · {a.transfers} sends</p>
      <div className="drow">
       {active&&!a.report&&<button disabled={!!busy||!data?.online||a.issue} onClick={()=>void run('summary',{id:a.id})}>{busy==='summary'?'Summarizing…':'Summarize with AI'}</button>}
       <button disabled={!!busy} onClick={()=>{if(active||confirm('Delete this agent and its history?'))void run(active?'stop':'remove',{id:a.id})}}>{active?'Stop agent':'Delete history'}</button>
      </div>
      {a.report?<article><small>RalphX AI · through #{a.report.height}</small><p>{a.report.summary}</p></article>:active&&<p>One AI report per agent. Only aggregate metrics go to the AI provider.</p>}
      <div className="drow"><h2>Activity</h2><button aria-pressed={filter} onClick={()=>show(!filter)}>Alerts only</button></div>
      {a.history.filter(e=>!filter||e.alert).reverse().map(e=><article key={e.hash}><strong>{e.alert?'Alert · ':''}{format(e.amount)} OKB</strong><p>{date(e.time)} · #{e.height}</p><code>To {e.to}</code><code>Tx {e.hash}</code></article>)}
      {!a.history.some(e=>!filter||e.alert)&&<p>No matching transfers in the observed blocks.</p>}
     </>}
     <p>Up to 3 agents per browser. Return in this browser to see the latest 100 transfers per agent. History expires 7 days after monitoring ends. Clearing site data removes your access.</p>
    </section>
   </div>
   <Pulse/>
  </main>
 </div>
}
