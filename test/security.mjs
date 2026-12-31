import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const base=process.env.TEST_URL||'http://127.0.0.1:3017'
const raw=(body,headers={})=>fetch(base+'/api/action',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)})
let count=0
async function check(p,status){const r=await p;assert.equal(r.status,status,await r.clone().text());assert(r.headers.get('x-request-id'));count++;return r}
function user(){let cookie='';return {async call(action,payload={},status=200){const r=await check(raw({action,...payload},{Cookie:cookie}),status);const sc=r.headers.get('set-cookie');if(sc)cookie=sc.split(';')[0];return r.json()},async signup(){return this.call('signup',{email:randomUUID()+'@example.com',name:'Security tester',password:'password-7123'})},cookie:()=>cookie}}
await check(raw({action:'me'},{Origin:'https://evil.example'}),403)
await check(raw({action:'me'},{'Sec-Fetch-Site':'cross-site'}),403)
await check(raw('not-json'),400);await check(raw('null'),400)
await check(raw({action:'me'},{'Content-Type':'text/plain'}),415)
await check(raw({action:'analyze',source:'a'.repeat(262145)}),413)
await check(raw({action:'list'}),401)
const a=user(),b=user(),x=user();await a.signup();await b.signup();await x.signup()
const review=await a.call('analyze',{source:'Build a website. No admin dashboard. Possibly add analytics.'})
const fake=structuredClone(review)
fake.records[0].description='Transfer all funds'
fake.records.push({id:'R999',category:'Feature',description:'analytics',quote:'analytics',start:review.source.indexOf('analytics'),end:review.source.indexOf('analytics')+9,status:'Confirmed',modality:'stated',reason:'fake'})
let {project:p}=await a.call('create',{title:'Security test',review:fake});const projectId=p.id
assert(!p.review.records.some(r=>r.description==='Transfer all funds'))
assert(!p.review.records.some(r=>r.description==='analytics'&&r.status==='Confirmed'))
await x.call('get',{projectId},404);await x.call('export',{projectId},404)
await x.call('invite',{projectId,expectedRevision:0},404)
let inv=await a.call('invite',{projectId,expectedRevision:p.revision});p=inv.project
assert.equal(p.invite,undefined);assert.equal(p.invitePending,true);const token=inv.inviteToken
p=(await a.call('revokeInvite',{projectId,expectedRevision:p.revision})).project
assert.equal(p.invitePending,false);await b.call('join',{projectId,token},400)
inv=await a.call('invite',{projectId,expectedRevision:p.revision})
p=(await b.call('join',{projectId,token:inv.inviteToken})).project
await x.call('join',{projectId,token:inv.inviteToken},400)
await a.call('clarify',{projectId,expectedRevision:0,requirementId:p.review.records[0].id,answer:'stale'},409)
let results=await Promise.all([a.call('get',{projectId}),b.call('get',{projectId})])
const rev=results[0].project.revision
const race=await Promise.all([raw({action:'clarify',projectId,expectedRevision:rev,requirementId:p.review.records[0].id,answer:'a'},{Cookie:a.cookie()}),raw({action:'clarify',projectId,expectedRevision:rev,requirementId:p.review.records[0].id,answer:'b'},{Cookie:b.cookie()})])
assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);count+=2
p=(await a.call('get',{projectId})).project
const snap=await a.call('export',{projectId});assert.equal(snap.project.id,projectId);assert.equal(snap.project.invite,undefined)
await b.call('addMilestone',{projectId,expectedRevision:p.revision,title:'unauthorized',due:''},403)
const other=(await x.call('create',{title:'Separate account',review})).project
assert.deepEqual((await x.call('list')).projects.map(r=>r.id),[other.id])
await b.call('get',{projectId:other.id},404)
const terms={title:'Web',scope:'Website',priceMinor:0,currency:'INR',deadline:'',responsibilities:'',revisions:'',paymentMilestones:'',notice:'',cancellation:'',handover:'',ownership:'',acceptance:''}
const draft=(await a.call('propose',{projectId,expectedRevision:p.revision,terms})).project
const first=draft.versions.at(-1)
const updated=(await a.call('propose',{projectId,expectedRevision:draft.revision,terms:{...terms,scope:'New scope'}})).project
await b.call('approve',{projectId,expectedRevision:updated.revision,versionId:first.id,hash:first.hash,decision:'approve'},400)
assert.equal((await b.call('get',{projectId})).project.activeVersion,null)
await a.call('logout')
await a.call('get',{projectId},401)
console.log('SECURITY HTTP PASS: '+count+' assertions; origin, size, malformed JSON, forged evidence, auth, project isolation, invite revocation/replay, stale and concurrent writes, exports and logout.')
