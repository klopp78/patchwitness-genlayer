export const utf8=s=>new TextEncoder().encode(s)
export const canonical=v=>{
  const ascii=s=>JSON.stringify(s).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))
  if(typeof v==='string')return ascii(v)
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']'
  if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>ascii(k)+':'+canonical(v[k])).join(',')+'}'
  return JSON.stringify(v)
}
export async function sha(s){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8(s))),x=>x.toString(16).padStart(2,'0')).join('')
}
export const digest=v=>sha(canonical(v))
export const reviewId=(a,n)=>digest(['patchwitness.1',a.toLowerCase(),n])
export function finalized(tx,p){
  if(tx?.statusName!=='FINALIZED'||tx.lifecycle?.state!=='finalized'||
     tx.lifecycle?.outcome!=='accepted'||tx.txExecutionResultName!=='FINISHED_WITH_RETURN'||
     tx.from_address?.toLowerCase()!==p.actor||tx.to_address?.toLowerCase()!==p.address.toLowerCase()||
     BigInt(tx.fees?.userValue??-1)!==0n)throw Error('Successful finalized transaction not verified.')
}
export async function validate(r){
  if(!r?.config||r.config_hash!==await digest(r.config)||
     r.config.before_sha256!==await sha(r.config.before)||
     r.config.after_sha256!==await sha(r.config.after)||r.patch_sha256!==await sha(r.patch))
    throw Error('Record commitment mismatch.')
  if(r.assessment?.result&&r.assessment.result.config_hash!==r.config_hash)throw Error('Assessment binding mismatch.')
  return r
}
export async function checkRecord(p,r){
  await validate(r)
  if(r.id!==p.id)throw Error('Wrong record.')
  if(p.method==='propose'){
    const m=JSON.parse(p.args[0])
    if(r.state!=='proposed'||r.config.owner!==p.actor||await reviewId(p.actor,p.args[1])!==r.id)
      throw Error('Proposal identity mismatch.')
    for(const k of ['channel','parent','reviewer','before_url','after_url','before','after','criteria'])
      if(canonical(r.config[k])!==canonical(m[k]))throw Error('Proposal readback mismatch: '+k)
    if(r.config.deadline-r.config.created_at!==m.window_seconds)throw Error('Deadline mismatch.')
  }else{
    if(p.args[0]!==r.id)throw Error('Call identity mismatch.')
    if(p.method==='assess'&&(r.state!=='assessed'||r.config.reviewer!==p.actor||!r.assessment?.result))
      throw Error('Assessment not confirmed.')
    if(p.method==='seal'&&(r.state!=='sealed'||r.config.reviewer!==p.actor||!r.sealed_at||
       r.assessment?.result?.verdict!=='eligible'))throw Error('Seal not confirmed.')
    if(p.method==='withdraw'&&(r.state!=='withdrawn'||r.config.owner!==p.actor||!r.withdrawn_at))
      throw Error('Withdrawal not confirmed.')
  }
}
