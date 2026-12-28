import {readFileSync} from 'node:fs'
import {createHash,webcrypto} from 'node:crypto'
import assert from 'node:assert/strict'
import {createClient,abi} from 'genlayer-js'
import {studionet} from 'genlayer-js/chains'
import {validate,reviewId} from '../src/core.js'
globalThis.crypto??=webcrypto
const demo=JSON.parse(readFileSync('demo.json','utf8'))
const fixture=JSON.parse(readFileSync('public/fixture.json','utf8'))
const {address,author,reviewer,nonce,transactions}=demo
const client=createClient({chain:studionet})
const read=(functionName,...args)=>client.readContract({address,functionName,args,transactionHashVariant:'latest-final'})
const norm=s=>s.replaceAll('\r\n','\n').trimEnd()
const source=norm(readFileSync('contracts/patch_witness.py','utf8'))
assert.equal(norm(await client.getContractCode(address)),source)
assert.equal(await read('version'),'patchwitness.1')
console.log('Source matched (LF/terminal-whitespace normalized):',createHash('sha256').update(source).digest('hex'))
const id=await reviewId(author,nonce)
assert.notEqual(author,reviewer)
assert.equal(transactions.length,4,'Four finalized transactions required')
for(const [i,hash]of transactions.entries()){
 const tx=await client.waitForTransactionReceipt({hash,waitUntil:'finalized',fullTransaction:true,retries:5,interval:8000})
 assert.equal(tx.statusName,'FINALIZED')
 assert.equal(tx.lifecycle.state,'finalized')
 assert.equal(tx.lifecycle.outcome,'accepted')
 assert.equal(tx.txExecutionResultName,'FINISHED_WITH_RETURN')
 assert.equal(BigInt(tx.fees.userValue),0n)
 assert.equal(tx.from_address.toLowerCase(),i<2?author:reviewer)
 if(i){
  assert.equal(tx.to_address.toLowerCase(),address.toLowerCase())
  const call=abi.calldata.decode(Uint8Array.from(tx.data.calldata.raw))
  assert.equal(call.get(''),['','propose','assess','seal'][i])
  if(i===1){
   assert.deepEqual(JSON.parse(call.get('args')[0]),{...fixture,reviewer:reviewer})
   assert.equal(call.get('args')[1],nonce)
  }else assert.deepEqual(call.get('args'),[id])
 }
 console.log(['deploy','propose','assess','seal'][i],hash,'FINALIZED / accepted / returned')
}
const r=await validate(JSON.parse(await read('get_record',id)))
assert.equal(r.id,id)
assert.equal(r.config.owner,author)
assert.equal(r.config.reviewer,reviewer)
for(const key of ['channel','parent','before_url','after_url','before','after','criteria'])assert.deepEqual(r.config[key],fixture[key])
assert.equal(r.config.deadline-r.config.created_at,fixture.window_seconds)
assert.equal(r.state,'sealed')
assert.ok(r.sealed_at>0&&r.sealed_at<r.config.deadline)
assert.equal(r.assessment.result.verdict,'eligible')
assert.deepEqual(r.assessment.result.checks,['met','met'])
assert.equal(r.assessment.result.reason,'compared')
for(const [i,s]of r.assessment.result.sources.entries()){
 const key=i?'after':'before'
 assert.equal(s.url,r.config[key+'_url'])
 assert.equal(s.status,200);assert.equal(s.state,'verified')
 assert.equal(s.expected,r.config[key+'_sha256']);assert.equal(s.observed,s.expected)
 const res=await fetch(s.url);assert.equal(res.status,200)
 const body=Buffer.from(await res.arrayBuffer())
 assert.equal(body.toString('utf8'),r.config[key])
 assert.equal(createHash('sha256').update(body).digest('hex'),s.observed)
}
assert.equal(await read('head',author,r.config.channel),id)
assert.equal(await read('effective',id),true)
assert.ok(JSON.parse(await read('recent',0n,20n)).includes(id))
console.log('Sealed record:',id)
console.log('Both complete source snapshots and current head verified. Controlled operator fixture; not organic usage.')
