import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {performance} from 'node:perf_hooks'
const base=process.env.TEST_URL||'http://127.0.0.1:3017'
const timings=[]
async function request(action,payload={},cookie='',measure=true){
 const start=performance.now();const r=await fetch(base+'/api/action',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action,...payload})});const v=await r.json();if(measure)timings.push(performance.now()-start);assert.equal(r.status,200,JSON.stringify(v));return {v,cookie:r.headers.get('set-cookie')?.split(';')[0]||cookie}
}
const users=await Promise.all(Array.from({length:6},(_,i)=>request('signup',{name:'Load demo '+i,email:randomUUID()+'@example.com',password:'load-password-123'},'',false)))
const source='Build a website with contact form. Budget ₹20,000. '+('modern website with a contact form. '.repeat(260)),review=(await request('analyze',{source},'',false)).v
assert(review.records.length<=200)
const ids=await Promise.all(users.map(async u=>(await request('create',{title:'Load fixture',review},u.cookie,false)).v.project.id))
const start=performance.now()
for(let round=0;round<12;round++)await Promise.all(users.map(async(u,i)=>{const r=await request('get',{projectId:ids[i]},u.cookie);assert.equal(r.v.project.id,ids[i]);assert.equal(r.v.project.review.source,source)}))
let p=(await request('get',{projectId:ids[0]},users[0].cookie,false)).v.project
for(let i=0;i<25;i++){
 const r=await request('clarify',{projectId:p.id,expectedRevision:p.revision,requirementId:p.review.records[0].id,answer:'Test clarification '+i},users[0].cookie);p=r.v.project
 assert.equal(p.clarifications.length,i+1)
}
const total=performance.now()-start,sorted=timings.sort((a,b)=>a-b),p50=sorted[Math.floor(sorted.length*.5)],p95=sorted[Math.ceil(sorted.length*.95)-1]
console.log(JSON.stringify({event:'LOAD_PASS',requests:timings.length,concurrentReadClients:6,reads:72,serialWrites:25,p50Ms:Math.round(p50),p95Ms:Math.round(p95),elapsedMs:Math.round(total)}))
