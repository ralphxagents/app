import {slh_dsa_sha2_128s as slh} from '@noble/post-quantum/slh-dsa.js'
import {hex,hash,digest,verify,skill} from '../ralphx/journal.mjs'
import block from './block.json'
const $=id=>document.getElementById(id)
let key,j,state,busy=false
function draw(){
 const valid=state?.status==='GRANTED'&&state.expiry>Date.now()
 $('state').textContent=state?.status==='GRANTED'?(valid?'ACTIVE':'EXPIRED'):state?.status||'UNREGISTERED'
 $('agent').textContent=state?.name||'Create an identity'
 $('remaining').textContent=valid?Math.ceil((state.expiry-Date.now())/1000)+'s remaining':'No active permission'
 $('identity').textContent=j?'ID / '+j.key:'SLH-DSA-SHA2-128s'
 $('register').disabled=busy||!!j;$('name').disabled=busy||!!j
 $('grant').disabled=busy||!j||j.entries.length>=23
 $('revoke').disabled=busy||!valid
 $('export').disabled=busy||!j
 $('run').disabled=busy||!valid
}
setInterval(draw,500);draw()
async function sign(action){
 if(busy)return
 busy=true;draw()
 $('note').textContent='Menandatangani secara lokal…'
 await new Promise(r=>setTimeout(r,80))
 try{
 const name=$('name').value.trim()
 if(!j&&!/^[a-zA-Z0-9 _.-]{1,32}$/.test(name))throw Error('Gunakan 1–32 huruf latin, angka, spasi, titik, garis atau underscore.')
 key??=slh.keygen()
 const next=structuredClone(j||{key:hex(key.publicKey),entries:[]})
 const event=[action,Date.now()]
 if(action==='register')event.push(name)
 if(action==='grant')event.push(hex(await hash(skill)),+$('ttl').value)
 const msg=await digest(next.key,next.entries.length,state?.head||'',event)
 next.entries.push({event,sig:hex(slh.sign(msg,key.secretKey))})
 const checked=await verify(next);if(online)await api("sync",next);state=checked;j=next
 $('history').textContent=j.entries.map(({event:[type,t]},i)=>String(i+1).padStart(2,'0')+'   '+type.toUpperCase()+'   '+new Date(t).toLocaleTimeString()).reverse().join('\n')
 $('note').textContent='Terverifikasi lokal · '+j.entries.length+' / 24 entri'
 $('result').textContent='Snapshot · X Layer #'+block.height
 }catch(e){$('note').textContent=e.message}finally{busy=false;draw()}
}
for(const id of ['register','grant','revoke'])$(id).onclick=()=>sign(id)
$('run').onclick=async()=>{
 const s=await verify(j)
 if(s.head!==state.head||s.expiry<=Date.now())return
 $('result').textContent=skill.slice(2).map(k=>k+'   '+block[k]).join('\n')+'\nGas usage   '+(100*block.gasUsed/block.gasLimit).toFixed(2)+'%'
}
$('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(j)],{type:'application/json'}));a.download='permit-'+j.entries.length+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 try{
 if(f.size>500000)throw Error('Maksimum 500 KB')
 const record=JSON.parse(await f.text()),s=await verify(record)
 $('check').textContent='VALID · '+s.name+' · '+s.status+' · '+record.entries.length+' entri\nID '+record.key+'\nHead '+s.head+(s.expiry?'\nBerlaku sampai '+new Date(s.expiry).toISOString():'')
 }catch(err){$('check').textContent='INVALID · '+err.message}
}
const online=location.protocol==='http:'
let session
async function api(route,data={}){
 const r=await fetch('/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Session':session||''},body:JSON.stringify(data)})
 const msg=await r.text();if(!r.ok)throw Error(msg);return msg
}
if(online)api('session').then(raw=>{
 const info=JSON.parse(raw);session=info.session
 $('ai').disabled=!info.ready
 $('mode').textContent=info.ready?'SERVER · OPENROUTER CONFIGURED':'SERVER · API KEY / MODEL REQUIRED'
}).catch(e=>$('mode').textContent=e.message)
$('ai').onclick=async()=>{
 if(!state||state.expiry<=Date.now())return $('result').textContent='Aktifkan izin dulu.'
 if(!confirm('Kirim statistik blok publik ke OpenRouter? Biaya model dapat berlaku.'))return
 $('ai').disabled=true;$('result').textContent='Membaca X Layer…'
 try{$('result').textContent=await api('report')}catch(e){$('result').textContent=e.message}
 finally{$('ai').disabled=false}
}
