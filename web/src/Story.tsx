import {City} from './City'
import {useRef} from 'react'
import {BlockView} from './Live'
import './story.css'

import {MapView} from './MapView'
export function Story(){
 return <>
  <section className="rx-intro" data-sb-reveal><span className="sb-meta">$RALPHX / X LAYER</span><h2>A task takes a minute.<br/><em>Why leave access open?</em></h2></section>
  <City/>
  <MapView/>
 </>
}

const uses=[
 ['01','Test expiry','Grant one minute of access. Watch the feed stop when time runs out.'],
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
   <div className="sb-meta">X LAYER / BLOCK READER</div>
   <BlockView large/>
  </section>
  <section className="rx-dev" data-sb-reveal>
   <div><span className="sb-meta">DEVELOPERS / NODE 24</span><h2 className="sb-h2">Verify locally.</h2><a href="https://github.com/ralphxagents/ralphx">View source on GitHub</a></div>
   <pre><code>{'git clone https://github.com/ralphxagents/ralphx.git\ncd ralphx\nnpm ci\nnode check.mjs /path/to/record.json'}</code></pre>
  </section>
 </>
}
const questions=[
 ['Do I need a wallet?','No. The browser signs permission events locally. No wallet connection or gas payment is required.'],
 ['Is the block live?','With an active grant, your browser checks the X Layer RPC every three seconds. This controls the reader in this tab only. Block data is public.'],
 ['What happens when I refresh?','The temporary key and session history disappear. Export the JSON first if you want to verify it later.'],
 ['What does a valid signature prove?','The signed events match the public key in the file. A valid export may be outdated. It cannot prove the agent ran or that access is still active.']
]
export function FAQ(){
 return <section className="rx-faq"><h2 className="sb-h2">Questions</h2>
 <div>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
}
