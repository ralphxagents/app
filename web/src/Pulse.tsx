import {useEffect,useState,useRef} from 'react'
import {rpc,quantity} from './Live'
import './pulse.css'
type Sample={n:number,ts:number,tx:number,gas:number,hash:string,ids:string[]}
async function block(id:string,signal:AbortSignal):Promise<Sample>{
 const b=await rpc('eth_getBlockByNumber',[id,false],signal)
 const limit=quantity(b.gasLimit)
 if(!limit||!Array.isArray(b.transactions)||!/^0x[0-9a-f]{64}$/i.test(b.hash))throw Error()
 return {n:quantity(b.number),ts:quantity(b.timestamp)*1000,tx:b.transactions.length,gas:quantity(b.gasUsed)*100/limit,hash:b.hash,ids:b.transactions.slice(-12).reverse()}
}
function Digits({text}:{text:string}){
 return <strong aria-label={text}>{[...text].map((x,i)=><span aria-hidden="true" key={text.length-i+'-'+x} style={{animationDelay:i*22+'ms'}}>{x}</span>)}</strong>
}
export function Pulse(){
 const root=useRef<HTMLElement>(null)
 const [samples,update]=useState<Sample[]>([])
 const [paused,pause]=useState(false)
 const [visible,watch]=useState(false)
 const [issue,warn]=useState(false)
 const [now,tick]=useState(Date.now)
 const [selected,select]=useState<number>()
 const [mode,choose]=useState<'tx'|'gas'>('tx')
 useEffect(()=>{
  const observer=new IntersectionObserver(([e])=>watch(e.isIntersecting),{rootMargin:'200px'})
  observer.observe(root.current!)
  return ()=>observer.disconnect()
 },[])
 useEffect(()=>{
  if(!visible||paused)return
  let stopped=false,timer=0,active:AbortController|undefined,first=true
  function add(b:Sample){
   if(!stopped)update(old=>[...old.filter(x=>x.n!==b.n),b].sort((x,y)=>x.n-y.n).slice(-24))
  }
  async function load(){
   if(stopped||document.hidden)return
   const c=active=new AbortController()
   const timeout=setTimeout(()=>c.abort(),14000)
   const started=Date.now()
   try{
    const latest=await block('latest',c.signal)
    if(stopped||c.signal.aborted)return
    add(latest);warn(false)
    if(first){
     first=false
     for(const offset of [1,3,5]){
      if(stopped||c.signal.aborted)break
      await Promise.allSettled([offset,offset+1].map(async d=>{
       const b=await block('0x'+(latest.n-d).toString(16),c.signal)
       if(!c.signal.aborted)add(b)
      }))
      await new Promise(r=>setTimeout(r,450))
     }
    }
   }catch{if(!stopped)warn(true)}
   finally{
    clearTimeout(timeout)
    if(!stopped&&active===c&&!document.hidden)timer=window.setTimeout(load,Math.max(600,3000-(Date.now()-started)))
   }
  }
  const resume=()=>{active?.abort();clearTimeout(timer);void load()}
  const clock=setInterval(()=>tick(Date.now()),1000)
  document.addEventListener('visibilitychange',resume)
  void load()
  return ()=>{stopped=true;clearInterval(clock);clearTimeout(timer);active?.abort();document.removeEventListener('visibilitychange',resume)}
 },[visible,paused])
 const last=samples.at(-1)
 const current=samples.find(b=>b.n===selected)??last
 const max=Math.max(1,...samples.map(x=>x[mode]))*1.12
 const stale=last&&Math.abs(now-last.ts)>60000
 const status=paused?'Paused':issue?'Retrying':!last?'Connecting':stale?'Delayed':'Live'
 return <section className="pulse" ref={root} aria-label="Chain 196 live statistics">
  <div className="prow"><div className="pstatus"><i className={status==='Live'?'lit':''}/>{status}　/　Chain 196</div>
  <button onClick={()=>pause(!paused)}>{paused?'Resume':'Pause'} feed</button></div>
  <div className="pmetrics">
   <div>Latest block<Digits text={last?'#'+last.n:'—'}/></div>
   <div>Transactions<Digits text={last?String(last.tx):'—'}/></div>
   <div>Gas used<Digits text={last?last.gas.toFixed(2)+'%':'—'}/></div>
   <div>Block age<Digits text={last?Math.max(0,Math.floor((now-last.ts)/1000))+'s':'—'}/></div>
  </div>
  <div className="pbody">
   <div className="pplot">
    <div className="prow"><div><button aria-pressed={mode==='tx'} onClick={()=>choose('tx')}>Transactions</button><button aria-pressed={mode==='gas'} onClick={()=>choose('gas')}>Gas %</button></div><small>Sampled blocks</small></div>
    <div className="pbars" onMouseLeave={()=>select(undefined)}>
     {samples.map(b=><button key={b.hash} aria-label={'Block '+b.n} aria-pressed={b===current} onClick={()=>select(b.n)} onFocus={()=>select(b.n)} onMouseEnter={()=>select(b.n)} style={{height:Math.max(2,b[mode]*100/max)+'%'}}/>)}
    </div>
    <div className="prow">{current?<><button onClick={()=>select(undefined)}>#{current.n}　{current.tx} tx　{current.gas.toFixed(2)}%</button><small>{new Date(current.ts).toISOString().slice(11,19)} UTC</small></>:<span>Waiting for Chain 196</span>}</div>
   </div>
   <div className="phashes"><div className="prow">Transaction hashes<small>{current?'#'+current.n:''}</small></div>
    <div key={current?.hash} className="pstream">{current?.ids.slice(0,5).map((h,i)=><div key={h} title={h} style={{animationDelay:i*80+'ms'}}><i/> {h.slice(0,12)}…{h.slice(-8)}</div>)}</div>
   </div>
  </div>
 </section>
}
