import {webcrypto} from 'node:crypto'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {canonical,digest,sha,reviewId,finalized,validate,checkRecord} from '../src/core.js'
globalThis.crypto??=webcrypto
test('canonical ASCII encoding matches Python ensure_ascii',()=>{
 assert.equal(canonical({z:'中文😀',a:['é',1]}),'{"a":["\\u00e9",1],"z":"\\u4e2d\\u6587\\ud83d\\ude00"}')
})
test('positive finality and transaction identity required',()=>{
 const p={actor:'0xabc',address:'0xdef'}
 const tx={from_address:'0xAbC',to_address:'0xdEf',statusName:'FINALIZED',lifecycle:{state:'finalized',outcome:'accepted'},txExecutionResultName:'FINISHED_WITH_RETURN',fees:{userValue:'0'}}
 finalized(tx,p)
 for(const change of [{statusName:'ACCEPTED'},{from_address:'0x123'},{fees:{userValue:'1'}},{lifecycle:{state:'finalized',outcome:'rejected'}},{txExecutionResultName:'ERROR'}])assert.throws(()=>finalized({...tx,...change},p))
})
async function record(){
 const config={owner:'0x'+'1'.repeat(40),reviewer:'0x'+'2'.repeat(40),channel:'count',parent:'-',before:'before',after:'after',before_url:'https://before',after_url:'https://after',criteria:[],created_at:1,deadline:301,before_sha256:await sha('before'),after_sha256:await sha('after')}
 return {id:await reviewId(config.owner,'nonce'),config,config_hash:await digest(config),patch:'diff',patch_sha256:await sha('diff'),state:'proposed',assessment:{}}
}
test('tampered source, config or patch rejected',async()=>{
 const r=await record()
 await validate(r)
 for(const changed of [{...r,patch:'forged'},{...r,config_hash:'0'.repeat(64)},{...r,config:{...r.config,after:'forged'}}])await assert.rejects(()=>validate(changed))
})
test('specific proposal readback binds nonce and every input',async()=>{
 const r=await record(),m={...r.config,window_seconds:300}
 const p={actor:r.config.owner,id:r.id,method:'propose',args:[JSON.stringify(m),'nonce']}
 await checkRecord(p,r)
 await assert.rejects(()=>checkRecord({...p,args:[JSON.stringify({...m,channel:'other'}),'nonce']},r))
 await assert.rejects(()=>checkRecord({...p,id:'another'},r))
})
test('approval is not sealing',async()=>{
 const r=await record()
 r.state='assessed';r.assessment={result:{config_hash:r.config_hash,verdict:'eligible'}}
 const p={actor:r.config.reviewer,id:r.id,method:'seal',args:[r.id]}
 await assert.rejects(()=>checkRecord(p,r))
 r.state='sealed';r.sealed_at=200
 await checkRecord(p,r)
})
