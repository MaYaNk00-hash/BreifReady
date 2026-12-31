import test from 'node:test'
import assert from 'node:assert/strict'
import {supabaseIdentity} from '../lib/auth.mjs'
import {analyzeWithModel} from '../lib/review.mjs'
import {reviewedSubmission} from '../lib/actions.mjs'
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}})
const opts={url:'https://example.supabase.co',key:'synthetic-key'}
const b={email:'test@example.com',password:'abcdefgh',name:'Test'}
test('Supabase signup requires email verification when no session',async()=>{
 const r=await supabaseIdentity('signup',b,{...opts,fetcher:async()=>response({user:{id:'test'}})});assert.equal(r.verificationRequired,true)
})
test('Supabase login validates identity at the provider, not submitted ID',async()=>{
 let calls=0
 const r=await supabaseIdentity('login',b,{...opts,fetcher:async(url,params)=>{calls++;if(url.endsWith('password'))return response({access_token:'fake-token',expires_in:7200,user:{id:'untrusted'}})
 assert.equal(params.headers.Authorization,'Bearer fake-token');return response({id:'verified',email:'VERIFIED@example.com',email_confirmed_at:'2026-01-01',user_metadata:{name:'Real'}})}})
 assert.equal(calls,2);assert.equal(r.id,'verified');assert.equal(r.email,'verified@example.com');assert.equal(r.ttl,3600000)
})
test('Supabase fails closed on unverified identity',async()=>{
 await assert.rejects(supabaseIdentity('login',b,{...opts,fetcher:async(url)=>url.endsWith('password')?response({access_token:'fake'}):response({id:'x',email:'test@example.com'})}),/Verify your email/)
})
test('Supabase timeout is a sanitized failure',async()=>{
 await assert.rejects(supabaseIdentity('login',b,{...opts,fetcher:async()=>{throw new Error('secret')}}),/service unavailable/)
})
test('Gemini ungrounded output ignored, grounded extra is unconfirmed',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>response({candidates:[{content:{parts:[{text:JSON.stringify([{category:'Other',quote:'custom widgets',description:'custom widgets'},{category:'Other',quote:'invented',description:'invented'}])}]}}]}))
 const v=await analyzeWithModel('Build a website with custom widgets.',{key:'synthetic-key',useAI:true});assert.equal(mock.mock.callCount(),1);assert.equal(v.mode,'hybrid');assert(v.records.some(r=>r.quote==='custom widgets'&&r.status==='Unclear'));assert(!v.records.some(r=>r.quote==='invented'))
})
test('Gemini malformed payload falls back without losing source',async t=>{
 t.mock.method(globalThis,'fetch',async()=>response({candidates:[{content:{parts:[{text:'bad json'}]}}]}))
 const raw='Build a website.';const r=await analyzeWithModel(raw,{key:'synthetic-key',useAI:true});assert.equal(r.source,raw);assert.equal(r.mode,'rules');assert.match(r.warning,/failed/)
})
test('review does not send source without opt-in even if key exists',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>{throw new Error('should not call')})
 await analyzeWithModel('Build a website.',{key:'synthetic-key',useAI:false});assert.equal(mock.mock.callCount(),0)
})
test('manual forged confirmation is rebuilt conservatively',async()=>{
 const r=await analyzeWithModel('Build a website. Possibly add analytics.')
 r.records.find(x=>x.quote==='analytics').status='Confirmed'
 assert.equal(reviewedSubmission(r).records.find(x=>x.quote==='analytics').status,'Unclear')
})
test('many repeated matches remain bounded',async()=>{
 const r=await analyzeWithModel('website '.repeat(1300));assert(r.records.length<=200);assert.match(r.warning,/200/)
})
test('provider recovery does not reveal registered address status',async()=>{
 const {recoverProvider}=await import('../lib/auth.mjs')
 for(const code of [200,400,404]){const r=await recoverProvider('nobody@example.com',{...opts,origin:'https://app.example',fetcher:async(url,params)=>{assert.match(url,/redirect_to=/);assert.equal(JSON.parse(params.body).email,'nobody@example.com');return response({},code)}});assert.equal(r.ok,true)}
})
test('provider reset verifies token before updating password',async()=>{
 const {resetProvider}=await import('../lib/auth.mjs');let calls=0
 const id=await resetProvider('token','newpassword',{...opts,fetcher:async(url,params)=>{calls++;assert.equal(params.headers.Authorization,'Bearer token');return params.method==='PUT'?response({id:'verified'}):response({id:'verified'})}})
 assert.equal(calls,2);assert.equal(id,'verified')
 await assert.rejects(resetProvider('expired','newpassword',{...opts,fetcher:async()=>response({},401)}),/expired/)
})

test('project-specific questions stay scoped to the request and survive saving as unconfirmed',async t=>{
 const source='Design a print menu with foil stamping.'
 const extra={category:'Design',quote:'foil stamping',description:'Foil stamping',question:'Which foil finish should be used?'}
 const mock=t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.match(url,/custom-model:generateContent$/)
  assert.equal(JSON.parse(options.body).contents[0].parts[0].text,source)
  assert.equal(options.cache,'no-store')
  return response({candidates:[{content:{parts:[{text:JSON.stringify([extra,extra,{invalid:true}])}]}}]})
 })
 const review=await analyzeWithModel(source,{useAI:true,key:'synthetic',model:'custom-model'})
 assert.equal(review.mode,'hybrid')
 assert.equal(review.records.filter(r=>r.quote===extra.quote).length,1)
 assert(!review.records.some(r=>r.category==='Pages'))
 const saved=reviewedSubmission({...review,records:review.records.filter(r=>r.question===extra.question)})
 assert(saved.records.some(r=>r.question===extra.question&&r.status==='Unclear'))
 const second=await analyzeWithModel('Build a website.',{useAI:false})
 assert(second.records.some(r=>r.category==='Pages'))
 assert(!JSON.stringify(second).includes('foil'))
 assert.equal(mock.mock.callCount(),1)
})
test('provider quota failure preserves source and does not expose response text',async t=>{
 t.mock.method(globalThis,'fetch',async()=>response({error:'private provider error'},429))
 const review=await analyzeWithModel('Plan a workshop.',{useAI:true,key:'synthetic'})
 assert.equal(review.mode,'rules')
 assert.match(review.warning,/quota/)
 assert(!JSON.stringify(review).includes('private provider error'))
})

test('Supabase failures provide actionable guidance without raw provider errors',async()=>{
 for(const [action,code,status,pattern] of [
  ['login','invalid_credentials',401,/Invalid email or password/],
  ['login','email_not_confirmed',401,/Confirm your email/],
  ['signup','weak_password',400,/stronger password/],
  ['signup','email_address_not_authorized',503,/delivery is restricted/],
  ['signup','over_email_send_rate_limit',429,/Too many/],
  ['signup','signup_disabled',503,/registration is disabled/]
 ]){
  await assert.rejects(supabaseIdentity(action,b,{...opts,fetcher:async()=>response({error_code:code,msg:'private provider info'},400)}),
   e=>e.status===status&&pattern.test(e.message)&&!e.message.includes('private provider info'))
 }
})
