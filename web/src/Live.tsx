import {createContext,useState,useContext,useEffect,type ReactNode} from 'react'

type Block={height:number,transactions:number,gasUsed:number,gasLimit:number,hash:string,time:string}
type Feed={block?:Block,status:string}
const Reader=createContext<{feed:Feed,authorize:(expiry:number)=>void}>({feed:{status:'Access required'},authorize:()=>{}})
export const useReader=()=>useContext(Reader)
const endpoint='https://rpc.xlayer.tech'
export function quantity(x:unknown){
 if(typeof x!=='string'||!/^0x[0-9a-f]+$/i.test(x)||!Number.isSafeInteger(Number(x)))throw Error()
 return Number(x)
}
export async function rpc(method:string,params:unknown[],signal:AbortSignal){
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method,params,id:1}),signal,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error()
 const data=await r.json()
 if(data.error||data.id!==1||!data.result)throw Error()
 return data.result
}
export function LiveProvider({children}:{children:ReactNode}){
 const [expiry,authorize]=useState(0)
 const [feed,set]=useState<Feed>({status:'Access required'})
 useEffect(()=>{
  if(expiry<=Date.now()){set({status:'Access required'});return}
  let stopped=false,checked=false,timer=0,request:AbortController|undefined
  const valid=()=>!stopped&&Date.now()<expiry
  function stop(){
   stopped=true
   request?.abort()
   clearTimeout(timer)
  }
  const deadline=window.setTimeout(()=>{stop();set({status:'Access required'})},expiry-Date.now())
  async function poll(){
   if(!valid())return
   const start=Date.now()
   const controller=request=new AbortController()
   const timeout=window.setTimeout(()=>controller.abort(),10000)
   try{
    if(!checked){
     if(quantity(await rpc('eth_chainId',[],controller.signal))!==196)throw Error()
     checked=true
    }
    if(!valid())return
    const b=await rpc('eth_getBlockByNumber',['latest',false],controller.signal)
    if(!valid())return
    if(!Array.isArray(b.transactions)||!/^0x[0-9a-f]{64}$/i.test(b.hash)||!quantity(b.gasLimit)||quantity(b.gasUsed)>quantity(b.gasLimit))throw Error()
    const stamp=quantity(b.timestamp)*1000
    const block={height:quantity(b.number),transactions:b.transactions.length,gasUsed:quantity(b.gasUsed),gasLimit:quantity(b.gasLimit),hash:b.hash,time:new Date(stamp).toISOString().replace('T',' ').slice(0,19)+' UTC'}
    set({block,status:Math.abs(Date.now()-stamp)>60000?'Check block time':'Live'})
   }catch{
    checked=false
    if(valid())set({status:'RPC unavailable · retrying'})
   }finally{
    clearTimeout(timeout)
    if(valid())timer=window.setTimeout(poll,Math.max(500,3000-(Date.now()-start)))
   }
  }
  set({status:'Connecting…'})
  void poll()
  return ()=>{stop();clearTimeout(deadline)}
 },[expiry])
 return <Reader.Provider value={{feed:expiry>Date.now()?feed:{status:'Access required'},authorize}}>{children}</Reader.Provider>
}
export function BlockView({large=false}:{large?:boolean}){
 const {feed:{block:b,status}}=useReader()
 if(!b)return <div className="rx-feed">{status}{large&&<a href="#work">Open Block Reader ↑</a>}</div>
 const group=Math.max(1,Math.ceil(b.transactions/420))
 return <div className="rx-feed">
  <span className="sb-meta">{status} · {b.time}</span>
  {large?<h2>#{b.height}</h2>:<strong>Block #{b.height}</strong>}
  <div className="rx-row"><span>{b.transactions} transactions</span><span>{(100*b.gasUsed/b.gasLimit).toFixed(2)}% gas used</span></div>
  {large&&<><div className="rx-dots" key={b.hash} aria-hidden="true">{Array.from({length:Math.ceil(b.transactions/group)},(_,i)=><i key={i} style={{animationDelay:-(i%42)*.1+'s'}}/>)}</div>
  <small>{group===1?'One square per transaction':'Up to '+group+' transactions per square'} · {b.gasUsed.toLocaleString()} / {b.gasLimit.toLocaleString()} gas</small></>}
  <code>Hash　{b.hash}</code>
 </div>
}

// Public height only. The agent's full-block feed still requires a signed grant.
export function HeightTape({paused,toggle}:{paused:boolean,toggle:()=>void}){
 const [height,setHeight]=useState<number>()
 const [visible,setVisible]=useState(false)
 useEffect(()=>{
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting))
  observer.observe(document.getElementById('top')!)
  return ()=>observer.disconnect()
 },[])
 useEffect(()=>{
  if(!visible||paused)return
  let closed=false,timer=0,active:AbortController|undefined
  async function sample(){
   if(closed||document.hidden)return
   const controller=active=new AbortController()
   const timeout=setTimeout(()=>controller.abort(),10000)
   try{
    const h=quantity(await rpc('eth_blockNumber',[],controller.signal))
    if(!closed&&!controller.signal.aborted)setHeight(h)
   }catch{if(!closed)setHeight(undefined)}
   finally{
    clearTimeout(timeout)
    if(!closed&&controller===active&&!document.hidden)timer=window.setTimeout(sample,5000)
   }
  }
  function refresh(){clearTimeout(timer);active?.abort();void sample()}
  document.addEventListener('visibilitychange',refresh)
  void sample()
  return ()=>{closed=true;clearTimeout(timer);active?.abort();document.removeEventListener('visibilitychange',refresh)}
 },[visible,paused])
 return <div className="rx-tape" data-quiet>
  <span>CHAIN 196</span><b key={height}>{height?'#'+height:'MAINNET'}</b>
  <div aria-hidden="true">{Array.from({length:72},(_,i)=><i key={i} style={{animationDelay:-i*.065+'s'}}/>)}</div>
  <button aria-label={paused?'Resume motion':'Pause motion'} onClick={toggle}>{paused?'▶':'Ⅱ'}</button>
 </div>
}
