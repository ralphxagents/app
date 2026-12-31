import {useEffect,useRef,useState} from 'react'
import block from './block.json'
import './story.css'

const mark='M0 0H430V196H216V404H0Z M432 197H652V301Q652 481 443 550L607 698H352L218 549V406H265Q432 406 432 298Z'
const frames=[
 [mark,'Identity','Who gets access?','Register Block Reader in this tab. RalphX generates a temporary signing key for its history.'],
 ['M205 110a180 180 0 1 0 0 360a180 180 0 1 0 0-360 M205 215a75 75 0 1 0 0 150a75 75 0 1 0 0-150 M365 240H650V435H568V340H498V405H425V340H365Z','Scope','One task.','A grant lets the reader open a saved X Layer block. It cannot move funds or sign wallet transactions.'],
 ['M326 12L605 118V300Q605 540 326 682Q47 540 47 300V118Z M326 110L135 182V300Q135 458 326 575Q517 458 517 300V182Z M175 307L228 258L301 331L423 202L478 251L301 438Z','Duration','How long?','Choose a minute, ten minutes or an hour. When time runs out, the reader stops.'],
 ['M46 100L140 12L326 253L512 12L606 100L410 349L606 598L512 686L326 445L140 686L46 598L242 349Z','Revocation','Stop early.','Revoke access while the grant is active. The next read requires a new grant.'],
 [mark,'Record','Keep the history.','Download the signed record before you close this tab. Check it independently in the verifier below.']
]

export function Story(){
 const root=useRef<HTMLElement>(null)
 const board=useRef<HTMLCanvasElement>(null)
 const [index,set]=useState(0)
 useEffect(()=>{
  const el=root.current!,ctx=board.current!.getContext('2d')!
  const cells=Array.from({length:43*43},(_,i)=>[i%43,Math.floor(i/43)])
  const masks=frames.map(([path])=>{
   const shape=new Path2D(path)
   return cells.map(([x,y])=>Number(ctx.isPointInPath(shape,(x-21)*18+326,(y-21)*18+349,'evenodd')))
  })
  let raf=0,previous=-1
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  function render(){
   raf=0
   const r=el.getBoundingClientRect()
   if(r.bottom<0||r.top>innerHeight)return
   const p=motion.matches?0:Math.max(0,Math.min(4,-r.top/Math.max(1,r.height-el.firstElementChild!.clientHeight)*4))
   if(p===previous)return
   previous=p
   set(Math.round(p))
   const a=Math.floor(p),b=Math.min(4,a+1)
   ctx.clearRect(0,0,860,860)
   cells.forEach(([x,y],i)=>{
    const t=Math.min(1,Math.max(0,(p-a-.15-(x+y)/280)*2.8))
    const on=masks[a][i]+(masks[b][i]-masks[a][i])*t*t*(3-2*t)
    ctx.fillStyle=on>.5?'#fff6e5':'#24301d'
    ctx.beginPath();ctx.roundRect(x*20+1,y*20+5,18,10,5);ctx.fill()
    ctx.fillStyle=on>.5?'#303b25':'#58674c'
    ctx.beginPath();ctx.arc(x*20+6+8*on,y*20+10,3.6,0,Math.PI*2);ctx.fill()
   })
  }
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(render)}
  render()
  window.addEventListener('scroll',schedule,{passive:true})
  window.addEventListener('resize',schedule)
  motion.addEventListener('change',schedule)
  return ()=>{cancelAnimationFrame(raf);window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);motion.removeEventListener('change',schedule)}
 },[])
 return <>
  <section className="rx-intro" data-sb-reveal><span className="sb-meta">RALPHX / X LAYER</span><h2>A task takes a minute.<br/><em>Why leave access open?</em></h2></section>
  <section className="rx-story" ref={root} aria-label="Permission walkthrough">
   <div className="rx-stick">
    <canvas width="860" height="860" ref={board} aria-hidden="true"/>
    <div>{frames.map(([,label,title,desc],i)=><article key={label} className={i===index?'current':''}>
     <span className="sb-meta">0{i+1} / 05　{label.toUpperCase()}</span>
     <h2>{title}</h2><p>{desc}</p>
    </article>)}
    <div className="rx-meter" aria-hidden="true">{frames.map(([,k],i)=><i key={k} className={i<=index?'on':''}/>)}</div>
    <a href="#work">Try Block Reader ↓</a></div>
   </div>
  </section>
 </>
}

const uses=[
 ['01','Test expiry','Grant one minute of access. Read the snapshot, then watch the read control disappear when time runs out.'],
 ['02','Compare records','Export a record before and after revoking access. Verify both to compare their last signed events.'],
 ['03','Check a handoff','Send an exported record to a reviewer. They can verify the signatures without your private key.']
]
export function Explore(){
 const rail=useRef<HTMLDivElement>(null)
 return <>
  <section className="rx-field">
   <div className="rx-flow sb-meta" aria-hidden="true">{[0,1].map(i=><div key={i}>{['REGISTER','GRANT','READ','REVOKE','VERIFY'].map(x=><span key={x}>{x}</span>)}</div>)}</div>
   <div className="rx-row"><h2 className="sb-h2">Try a scenario.</h2><div className="rx-arrows">{[-1,1].map(d=><button key={d} aria-label={d===1?'Next scenario':'Previous scenario'} onClick={()=>rail.current?.scrollBy({left:d*rail.current.firstElementChild!.clientWidth})}>{d===1?'→':'←'}</button>)}</div></div>
   <div className="rx-rail" ref={rail}>{uses.map(([id,title,desc],i)=><article key={id}>
    <span className="sb-meta">CASE / {id}</span>
    <div className={'rx-trace trace'+i} aria-hidden="true">{Array.from({length:36},(_,k)=><i key={k} style={{height:(i===0?100-k*2.5:i===1?k%2?42:92:20+75*Math.abs(Math.sin(k/5)))+'%',animationDelay:-k*.08+'s'}}/>)}</div>
    <h3>{title}</h3><p>{desc}</p><a href={i===2?'#verify':'#work'}>{i===2?'Verify a record':'Open reader'}</a>
   </article>)}</div>
  </section>
  <section className="rx-chain">
   <div className="sb-meta">X LAYER / SAVED SNAPSHOT</div>
   <h2 data-sb-reveal>#{block.height}</h2>
   <div className="rx-row"><span>{block.transactions} transactions</span><span>{(100*block.gasUsed/block.gasLimit).toFixed(2)}% gas used</span></div>
   <div className="rx-dots" aria-hidden="true">{Array.from({length:block.transactions},(_,i)=><i key={i} style={{animationDelay:-(i%42)*.1+'s'}}/>)}</div>
   <div className="sb-meta">ONE SQUARE PER TRANSACTION</div>
  </section>
  <section className="rx-dev" data-sb-reveal>
   <div><span className="sb-meta">DEVELOPERS / NODE 24</span><h2 className="sb-h2">Verify locally.</h2><a href="https://github.com/ralphxagents/ralphx">View source on GitHub</a></div>
   <pre><code>{'git clone https://github.com/ralphxagents/ralphx.git\ncd ralphx\nnpm ci\nnode check.mjs /path/to/record.json'}</code></pre>
  </section>
 </>
}
const questions=[
 ['Do I need a wallet?','No. The browser signs permission events locally. No wallet connection or gas payment is required.'],
 ['Is the block live?','The public reader uses a saved snapshot. The permission controls this demo reader only. The underlying block is public.'],
 ['What happens when I refresh?','The temporary key and session history disappear. Export the JSON first if you want to verify it later.'],
 ['What does a valid signature prove?','The signed events match the public key in the file. A valid export may be outdated. It cannot prove the agent ran or that access is still active.']
]
export function FAQ(){
 return <section className="rx-faq"><h2 className="sb-h2">Questions</h2>
 <div>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
}
