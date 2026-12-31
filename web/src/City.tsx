import {useEffect,useRef} from 'react'

function towers(layer:number){
 let seed=101+layer*38
 const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647}
 const buildings=[]
 for(let x=0;x<1590;){
  const w=Math.min(1600-x,Math.floor((26+rand()*62)*(1+layer*.56)))
  const y=Math.floor(112+layer*42+rand()*195+62*Math.sin(x/235+layer*2))
  const side=Math.round(w*.29),roof=Math.floor(rand()*15)
  buildings.push(<g key={x} transform={`translate(${x} ${y})`}>
   {rand()>.6&&<path d={`M${side} 0v-20h${side}v20m-4 -20v-30`} stroke="currentColor"/>}
   <path d={`M0 0L${side} -${roof} L${w} 0V500H0Z`}/>
   <path fill="#101c0c" opacity=".38" d={`M0 0L${side} -${roof}V500H0Z`}/>
   <rect x={side+4} y={4} width={Math.max(0,w-side-8)} height={450} fill={rand()>.5?'url(#panes)':'url(#fins)'}/>
  </g>)
  x+=w+Math.round(rand()*12)
 }
 return buildings
}

export function City(){
 const ref=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const io=new IntersectionObserver(([e])=>ref.current?.classList.toggle('in-view',e.isIntersecting))
  io.observe(ref.current!)
  return ()=>io.disconnect()
 },[])
 return <div ref={ref} className="rx-city" aria-hidden="true">
  <svg viewBox="0 0 1600 500" preserveAspectRatio="xMidYMid slice">
   <defs>
    <linearGradient id="haze" x2="0" y2="1"><stop stopColor="#abb592"/><stop offset=".65" stopColor="#f1ebd4"/></linearGradient>
    <pattern id="panes" width="11" height="13" patternUnits="userSpaceOnUse"><path fill="#fdf5d8" opacity=".29" d="M0 0h7v6H0Z"/></pattern>
    <pattern id="fins" width="8" height="17" patternUnits="userSpaceOnUse"><path fill="#16240d" opacity=".27" d="M0 0h4v17H0Z"/></pattern>
    <pattern id="car" width="152" height="44" patternUnits="userSpaceOnUse"><path fill="#25321e" d="M0 0h4v44H0zM12 8h18v36H12zM38 8h96v17H38z"/><path stroke="#f5efd8" strokeWidth="3" d="M61 8v17M86 8v17M111 8v17"/></pattern>
    {['#929e7d','#647250','#37462a'].map((color,i)=><g key={color} id={'city'+i} fill={color} color={color}>{towers(i)}</g>)}
    <g id="viaduct" fill="#1c2917"><path d="M0 0h1600v18H0Z"/>{[0,320,640,960,1280].map(x=><path key={x} transform={'translate('+x+' 0)'} d="M0 15h120L80 50v70H40V50Z"/>)}</g>
   </defs>
   <rect width="1600" height="500" fill="url(#haze)"/>
   <circle cx="980" cy="155" r="110" fill="#fff7e1"/>
   {[110,65,36].map((seconds,i)=><g key={i} className="rx-pan" style={{animationDuration:seconds+'s'}}>
    <use href={'#city'+i}/><use href={'#city'+i} x="1600"/>
   </g>)}
   <g transform="translate(0 380)">
    <g className="rx-train">
     <path fill="#fbf2d7" d="M0 44V0H889Q920 0 960 37L956 44Z"/>
     <rect width="912" height="44" fill="url(#car)"/>
     <path fill="#182512" d="M905 6h5l29 18h-26Z"/>
    </g>
   </g>
   <g className="rx-pan" style={{animationDuration:'18s'}}><use href="#viaduct" y="424"/><use href="#viaduct" x="1600" y="424"/></g>
  </svg>
 </div>
}
