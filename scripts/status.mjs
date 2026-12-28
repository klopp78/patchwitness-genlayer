import{readFileSync}from'node:fs'
import{createClient}from'genlayer-js'
import{studionet}from'genlayer-js/chains'
import{reviewId}from'../src/core.js'
const d=JSON.parse(readFileSync('demo.json','utf8')),c=createClient({chain:studionet})
const id=await reviewId(d.author,d.nonce)
console.log('Record',id)
for(const hash of d.transactions){
 const t=await c.getTransaction({hash})
 console.log(hash,t.statusName,t.lifecycle,t.txExecutionResultName)
}
console.log(await c.readContract({address:d.address,functionName:'get_record',args:[id],transactionHashVariant:'latest-final'}))
