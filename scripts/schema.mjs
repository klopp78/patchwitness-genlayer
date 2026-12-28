import {readFileSync} from 'node:fs'
import {createClient} from 'genlayer-js'
import {studionet} from 'genlayer-js/chains'
const c=createClient({chain:studionet})
console.log(JSON.stringify(await c.getContractSchemaForCode(new TextEncoder().encode(readFileSync('contracts/patch_witness.py','utf8'))),null,2))
