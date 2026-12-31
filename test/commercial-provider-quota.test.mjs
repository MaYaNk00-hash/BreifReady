import test from 'node:test'
import assert from 'node:assert/strict'
process.env.BRIEFREADY_DB=':memory:'
process.env.AUTH_MODE='local';process.env.AI_REQUIRE_ACCOUNT='true';process.env.AI_ACCOUNT_LIMIT='1';process.env.AI_GLOBAL_LIMIT='2';process.env.GEMINI_API_KEY='synthetic-key'
const {execute}=await import('../lib/actions.mjs')
test('hosted model cost guard: anonymous denied; daily account limits and global budget enforced',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:'[]'}]}}]}),{status:200}))
 const source='Build a website.'
 const unauth=await execute({action:'analyze',source,useAI:true},{ip:'anonymous'});assert.match(unauth.data.warning,/Sign in/);assert.equal(mock.mock.callCount(),0)
 const signup=async(n)=>(await execute({action:'signup',email:'quota'+n+'@example.com',name:'Quota',password:'password-1234'}, {ip:'p'+n})).session.token
 const a=await signup(1),b=await signup(2),c=await signup(3)
 assert.equal((await execute({action:'analyze',source,useAI:true},{ip:'p1',token:a})).data.mode,'hybrid')
 assert.match((await execute({action:'analyze',source,useAI:true},{ip:'p1',token:a})).data.warning,/limit/)
 assert.equal((await execute({action:'analyze',source,useAI:true},{ip:'p2',token:b})).data.mode,'hybrid')
 assert.match((await execute({action:'analyze',source,useAI:true},{ip:'p3',token:c})).data.warning,/limit/)
 assert.equal(mock.mock.callCount(),2)
 assert.equal((await execute({action:'analyze',source,useAI:false},{ip:'p3',token:c})).data.mode,'rules')
 assert.equal(mock.mock.callCount(),2)
})
