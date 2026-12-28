import './style.css'
import {createIcons,Wallet,ArrowUpRight,RefreshCw,Plus,ChevronLeft,ChevronRight,X,Download} from 'lucide'
import {createClient} from 'genlayer-js'
import {studionet} from 'genlayer-js/chains'
import {formatEther} from 'viem'
import {sha,reviewId,validate,finalized,checkRecord,utf8} from './core.js'
const $=id=>document.getElementById(id)
const icons={Wallet,ArrowUpRight,RefreshCw,Plus,ChevronLeft,ChevronRight,X,Download}
const iconify=()=>createIcons({icons})
iconify()
const reader=createClient({chain:studionet})
const deployment=await(await fetch('./deployment.json',{cache:'no-store'})).json()
const {address}=deployment,pending='patchwitness:'+address
let actor,wallet,client,busy=false,offset=0,selected=''
const show=t=>{$('notice').textContent=t}
const add=(el,tag,text,cls='')=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=text;el.append(n);return n
}
const date=t=>new Date(t*1000).toLocaleString()
const read=(functionName,args=[])=>reader.readContract({address,functionName,args,transactionHashVariant:'latest-final'})
async function guard(fn){
 if(busy)return
 busy=true
 try{await fn()}catch(e){show(e.shortMessage||e.message||String(e))}
 finally{busy=false}
}
async function check(){
 if(!/^0x[0-9a-f]{40}$/i.test(address)||deployment.chainId!==61999)throw Error('Awaiting verified Studionet deployment.')
 if(await read('version')!=='patchwitness.1')throw Error('Unexpected contract identity.')
 $('network').href='https://explorer-studio.genlayer.com/address/'+address
}
async function get(id){
 const raw=await read('get_record',[id])
 if(!raw)throw Error('Unknown record.')
 const r=await validate(JSON.parse(raw))
 if(r.id!==id)throw Error('Wrong record returned.')
 return r
}
function download(r){
 const u=URL.createObjectURL(new Blob([JSON.stringify({network:61999,address,record:r},null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=u;a.download='patchwitness-'+r.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)
}
async function detail(id){
 const r=await get(id),c=r.config,effective=await read('effective',[id])
 selected=id;location.hash=id
 const pane=$('detail');pane.replaceChildren()
 document.querySelectorAll('.item').forEach(b=>b.classList.toggle('active',b.dataset.id===id))
 const top=add(pane,'div','','sectionhead')
 add(top,'h2',c.channel)
 add(top,'span',r.state+(effective?' · current':''),'badge '+r.state)
 const meta=add(pane,'div','','metadata')
 for(const [label,value]of [['Author',c.owner],['Named reviewer',c.reviewer],['Created',date(c.created_at)],['Seal deadline',date(c.deadline)],['Record',r.id],['Configuration SHA-256',r.config_hash]]){
  const p=add(meta,'div','');add(p,'small',label);add(p,'span',value)
 }
 const actions=add(pane,'div','','actions')
 const live=Date.now()<c.deadline*1000&&await read('head',[c.owner,c.channel])===id
 if(actor===c.reviewer&&live&&r.state==='proposed')add(actions,'button','Assess conditions','primary').onclick=()=>guard(()=>send('assess',[id],id))
 if(actor===c.reviewer&&live&&r.state==='assessed'&&r.assessment.result.verdict==='eligible')add(actions,'button','Seal review','primary').onclick=()=>guard(()=>send('seal',[id],id))
 if(actor===c.owner&&r.state!=='withdrawn')add(actions,'button','Withdraw').onclick=()=>guard(()=>send('withdraw',[id],id))
 add(actions,'button','Export receipt').onclick=()=>download(r)
 if(c.parent!=='-')add(actions,'button','Previous version').onclick=()=>guard(()=>detail(c.parent))
 add(pane,'h3',r.assessment.result?'Assessment · '+r.assessment.result.verdict:'Conditions · awaiting assessment')
 for(const [i,q]of c.criteria.entries()){
  const row=add(pane,'div','','criterion'),body=add(row,'div','')
  add(body,'p',q.condition);add(body,'code',q.anchor)
  const status=r.assessment.result?.checks[i]||'pending'
  add(row,'span',status,'badge '+status)
 }
 if(r.assessment.result){
  add(pane,'p',r.assessment.result.sources.map((v,i)=>(i?'After':'Before')+': '+v.state+' / HTTP '+v.status).join(' · '))
  add(pane,'small','Assessed '+date(r.assessment.time)+' · '+r.assessment.result.reason)
 }
 const tabs=add(pane,'div','','tabs'),view=add(pane,'div','','')
 for(const name of ['Files','Patch','Receipt']){
  const b=add(tabs,'button',name)
  b.onclick=()=>{
   for(const n of tabs.children)n.classList.toggle('active',n===b)
   view.replaceChildren()
   if(name==='Files'){
    const grid=add(view,'div','','sourcegrid')
    for(const key of ['before','after']){
     const col=add(grid,'div',''),h=add(col,'div','','sourcehead')
     add(h,'b',key==='before'?'Before':'After')
     const a=add(h,'a','Pinned source');a.href=c[key+'_url'];a.target='_blank';a.rel='noreferrer'
     const pre=add(col,'pre',c[key]);pre.setAttribute('aria-label',key+' source')
    }
   }else{
    const pre=add(view,'pre',name==='Patch'?r.patch:JSON.stringify(r,null,2));pre.id='codeview'
   }
  }
 }
 tabs.firstChild.click()
}
async function list(focus=''){
 await check()
 const ids=JSON.parse(await read('recent',[BigInt(offset),12n]))
 const records=await Promise.all(ids.map(get))
 $('list').replaceChildren()
 for(const r of records){
  const b=add($('list'),'button','','item');b.dataset.id=r.id
  add(b,'b',r.config.channel);add(b,'span',r.state,'badge '+r.state)
  add(b,'small',date(r.config.created_at)+' · '+r.id.slice(0,10))
  b.onclick=()=>guard(()=>detail(r.id))
 }
 $('page').textContent='Page '+(offset/12+1);$('prev').disabled=offset===0;$('next').disabled=ids.length<12
 if(focus||ids.length)await detail(focus||ids[0])
 else $('detail').replaceChildren(add(document.createElement('div'),'p','No finalized reviews on this page.','empty'))
}
async function identity(){
 if(!client||!actor||Number(await wallet.request({method:'eth_chainId'}))!==61999||
 (await wallet.request({method:'eth_accounts'}))[0]?.toLowerCase()!==actor)throw Error('Connect the selected wallet to Studionet.')
}
$('provider').onchange=()=>{client=actor=wallet=null;$('account').textContent='Connect'}
$('connect').onclick=()=>guard(async()=>{
 const p=$('provider').value==='okx'?window.okxwallet:window.ethereum
 if(!p?.request)throw Error('Selected wallet unavailable.')
 const [a]=await p.request({method:'eth_requestAccounts'})
 if(Number(await p.request({method:'eth_chainId'}))!==61999){
  try{await p.request({method:'wallet_switchEthereumChain',params:[{chainId:'0xf22f'}]})}
  catch(e){
   if(e.code!==4902)throw e
   await p.request({method:'wallet_addEthereumChain',params:[{chainId:'0xf22f',chainName:'GenLayer Studionet',nativeCurrency:{name:'Test GEN',symbol:'GEN',decimals:18},rpcUrls:[studionet.rpcUrls.default.http[0]]}]})
  }
 }
 actor=a.toLowerCase();wallet=p;client=createClient({chain:studionet,provider:p,account:actor})
 await identity();$('account').textContent=a.slice(0,6)+'...'+a.slice(-4);show('Connected to Studionet.')
 if(selected)await detail(selected)
})
function track(p){$('tx').hidden=$('resume').hidden=false;$('tx').href='https://explorer-studio.genlayer.com/tx/'+p.tx}
async function finish(p){
 if(p.address!==address)throw Error('Pending contract mismatch.')
 track(p);show('Awaiting finalized execution: '+p.tx)
 const tx=await reader.waitForTransactionReceipt({hash:p.tx,waitUntil:'finalized',fullTransaction:true,retries:80,interval:8000})
 try{finalized(tx,p)}catch(e){
  if(tx.statusName==='FINALIZED'){localStorage.removeItem(pending);$('resume').hidden=true}
  throw e
 }
 await checkRecord(p,await get(p.id))
 localStorage.removeItem(pending);$('resume').hidden=true
 $('editor').close();offset=0;await list(p.id)
 show('Finalized execution verified against the specific record.')
}
async function send(method,args,id){
 if(localStorage.getItem(pending))throw Error('Check the pending transaction before sending another.')
 await check();await identity()
 const request={address,functionName:method,args,value:0n}
 const fees=await client.estimateTransactionFeesForWrite(request)
 if(!confirm(method+'\nAccount: '+actor+'\nContract: '+address+'\nEstimated protocol fee: '+formatEther(BigInt(fees.feeValue))+' test GEN. No transfer.'))return
 await identity()
 const tx=await client.writeContract({...request,fees:{feeValue:fees.feeValue,distribution:fees.distribution,messageAllocations:fees.messageAllocations}})
 const p={actor,address,tx,method,args,id};localStorage.setItem(pending,JSON.stringify(p));await finish(p)
}
function criterion(q={}){
 if($('criteria').children.length>=4)return
 const row=add($('criteria'),'div','','criterionform')
 for(const [k,label]of [['condition','Condition'],['anchor','Exact after-file anchor']]){
  const l=add(row,'label',label),input=add(l,'input','')
  input.name=k;input.required=true;input.value=q[k]||'';input.maxLength=k==='condition'?240:160
 }
 const b=add(row,'button','');b.type='button';b.title='Remove criterion';b.setAttribute('aria-label','Remove criterion')
 b.innerHTML='<i data-lucide="x"></i>';b.onclick=()=>row.remove();iconify()
}
async function parent(){
 if(actor)$('parent').value=await read('head',[actor,$('channel').value])
}
$('new').onclick=()=>guard(async()=>{
 await identity();await check();await parent()
 if(!$('criteria').children.length)criterion()
 $('editor').showModal()
})
$('cancel').onclick=()=>$('editor').close()
$('channel').onchange=()=>guard(parent)
$('fixture').onclick=()=>guard(async()=>{
 const f=await(await fetch('./fixture.json')).json()
 for(const k of ['channel','reviewer','before','after'])$(k).value=f[k]
 $('beforeurl').value=f.before_url;$('afterurl').value=f.after_url
 $('criteria').replaceChildren();f.criteria.forEach(criterion);await parent()
})
$('addcriterion').onclick=()=>criterion()
$('compose').onsubmit=e=>{
 e.preventDefault();guard(async()=>{
  await identity()
  const m={channel:$('channel').value,parent:$('parent').value,reviewer:$('reviewer').value.toLowerCase(),
   before_url:$('beforeurl').value,after_url:$('afterurl').value,before:$('before').value,after:$('after').value,
   criteria:Array.from($('criteria').children,row=>({condition:row.querySelector('[name=condition]').value,anchor:row.querySelector('[name=anchor]').value})),
   window_seconds:Number($('hours').value)*3600}
  for(const key of ['before','after'])if(utf8(m[key]).length>8000)throw Error('Each complete file must be at most 8,000 UTF-8 bytes.')
  const nonce=crypto.randomUUID()
  await send('propose',[JSON.stringify(m),nonce],await reviewId(actor,nonce))
 })
}
$('resume').onclick=()=>guard(()=>finish(JSON.parse(localStorage.getItem(pending))))
$('refresh').onclick=()=>guard(()=>list(selected))
$('prev').onclick=()=>guard(()=>{offset=Math.max(0,offset-12);return list()})
$('next').onclick=()=>guard(()=>{offset+=12;return list()})
await guard(async()=>{
 const saved=localStorage.getItem(pending);if(saved)track(JSON.parse(saved))
 await list(/^#[0-9a-f]{64}$/.test(location.hash)?location.hash.slice(1):'')
 show(saved?'Pending transaction: check finality.':'Finalized review registry · Studionet')
})
