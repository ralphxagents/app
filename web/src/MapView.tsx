import {useEffect,useState,useRef} from 'react'
import {rpc,quantity} from './Live'
import './map.css'

type Frame={height:number,time:number,ids:string[],bytes:number,gas:number,price?:number}
export function MapView(){
 const host=useRef<HTMLElement>(null)
 const [frame,set]=useState<Frame>()
 const [pick,select]=useState(0)
 const [paused,pause]=useState(false)
 const [visible,show]=useState(false)
 const [error,warn]=useState(false)
 const [now,clock]=useState(Date.now)
 useEffect(()=>{
  let inside=false
  const visibility=()=>show(inside&&!document.hidden)
  const observer=new IntersectionObserver(([entry])=>{inside=entry.isIntersecting;visibility()})
  observer.observe(host.current!)
  document.addEventListener('visibilitychange',visibility)
  return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',visibility)}
 },[])
 useEffect(()=>{
  if(paused||!visible)return
  let dead=false,timer=0,c:AbortController
  async function read(){
   c=new AbortController()
   const timeout=setTimeout(()=>c.abort(),9000)
   try{
    const [b,price]=await Promise.all([rpc('eth_getBlockByNumber',['latest',false],c.signal),rpc('eth_gasPrice',[],c.signal).then(quantity).catch(()=>undefined)])
    if(dead)return
    const ids:string[]=b.transactions
    if(!Array.isArray(ids)||ids.some(h=>!/^0x[a-f0-9]{64}$/i.test(h)))throw Error()
    set({height:quantity(b.number),time:quantity(b.timestamp)*1000,ids,bytes:quantity(b.size),gas:quantity(b.gasUsed),price})
    warn(false)
   }catch{if(!dead)warn(true)}
   finally{clearTimeout(timeout);if(!dead)timer=window.setTimeout(read,3000)}
  }
  const interval=setInterval(()=>clock(Date.now()),1000)
  void read()
  return ()=>{dead=true;c.abort();clearInterval(interval);clearTimeout(timer)}
 },[paused,visible])
 const ids=frame?.ids??[],index=Math.min(pick,Math.max(0,ids.length-1))
 const page=Math.floor(index/400)*400
 const status=paused?'Paused':error?'Retrying':!frame?'Connecting':Math.abs(now-frame.time)>60000?'Delayed':'Live'
 function inspect(i:number){select(i);pause(true)}
 return <section ref={host} className="txmap" aria-label="Chain 196 transaction map">
  <div className="txinfo">
   <div className="txline"><span>{status} / Chain 196</span><button disabled={!frame} onClick={()=>{select(0);pause(!paused)}}>{paused?'Resume':'Pause'}</button></div>
   <h2>Transaction map</h2>
   <div className="txline"><span>{frame?'#'+frame.height:'Waiting for block'}</span><span>{frame&&new Date(frame.time).toISOString().slice(11,19)+' UTC'}</span></div>
   <dl>{[['Transactions',frame?.ids.length],['Block size',frame&&(frame.bytes/1024).toFixed(1)+' KiB'],['Gas per transaction',frame&&ids.length?Math.round(frame.gas/ids.length).toLocaleString('en-US'):undefined],['Gas price',frame?.price===undefined?undefined:Number((frame.price/1e9).toFixed(9))+' Gwei']].map(([label,value])=><div key={label}><dt>{label}</dt><dd key={value}>{value??'—'}</dd></div>)}</dl>
   <a href="#work">Try Block Reader ↓</a>
  </div>
  <div className="txpanel">
   <div className="txline"><span>1 dot = 1 transaction</span><span>{ids.length?page+1+'–'+Math.min(page+400,ids.length)+' / '+ids.length:'—'}</span></div>
   <div className="txgrid" key={frame?.height}>
    {ids.slice(page,page+400).map((h,i)=><button key={h} tabIndex={-1} aria-label={'Transaction '+(page+i+1)} aria-pressed={index===page+i} onClick={()=>inspect(page+i)} style={{animationDelay:i*3+'ms'}}/>)}
   </div>
   <div className="txline"><span>{ids.length?'TX '+(index+1):frame?'Empty block':'Connecting'}</span><span><button disabled={!index} onClick={()=>inspect(index-1)} aria-label="Previous transaction">←</button> <button disabled={index+1>=ids.length} onClick={()=>inspect(index+1)} aria-label="Next transaction">→</button></span></div>
   <code>{ids[index]??'—'}</code>
  </div>
 </section>
}
