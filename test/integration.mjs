import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const base=process.env.TEST_URL||'http://127.0.0.1:3007'
const revisions=new Map();const mutations=new Set(['invite','clarify','propose','approve','change','addMilestone','milestone','notice','ack','close','revokeInvite']);
function client(){let cookie='';return async (action,data={},expected=200)=>{const r=await fetch(base+'/api/action',{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify({action,...(mutations.has(action)?{expectedRevision:revisions.get(data.projectId)??0}:{}),...data})});const v=await r.json();assert.equal(r.status,expected,JSON.stringify(v));const s=r.headers.get('set-cookie');if(s)cookie=s.split(';')[0];if(v.project)revisions.set(v.project.id,v.project.revision);return v}}
const f=client(),c=client(),x=client(),anon=client()
const review=await anon('analyze',{source:'Build a modern website quickly with contact form. Budget: ₹30,000. No admin dashboard.'});assert(review.records.length>5)
await f('signup',{name:'Freelancer',email:'f-'+randomUUID()+'@example.com',password:'testpass123'})
await c('signup',{name:'Client',email:'c-'+randomUUID()+'@example.com',password:'testpass123'})
await x('signup',{name:'Other',email:'x-'+randomUUID()+'@example.com',password:'testpass123'})
let {project:p}=await f('create',{title:'Demo website',review}),projectId=p.id
await x('get',{projectId},404)
const draftList=await f('list')
assert.equal(draftList.sessionCount,1)
assert.equal(draftList.projects[0].clientName,null)
assert.equal(draftList.projects[0].priceMinor,null)
assert.equal(draftList.projects[0].deadline,'')
const inv=await f('invite',{projectId});await c('join',{projectId,token:inv.inviteToken})
await x('join',{projectId,token:inv.inviteToken},400)
const unclear=review.records.find(r=>r.status==='Unclear')
await c('clarify',{projectId,requirementId:unclear.id,answer:'Use our existing brand style'})
let {project:q}=await f('propose',{projectId,terms:{title:'Demo website',scope:'Website\nContact form\nEXCLUDED: admin dashboard',priceMinor:3000000,currency:'INR',deadline:'2027-02-15',responsibilities:'Client provides content',revisions:'2',paymentMilestones:'At delivery',notice:'7 days',cancellation:'Review obligations',handover:'Source files',ownership:'As agreed',acceptance:'Form sends to inbox'}})
let v=q.versions.find(v=>v.id===q.pendingVersion)
await f('approve',{projectId,versionId:v.id,hash:v.hash,decision:'approve'})
await c('approve',{projectId,versionId:v.id,hash:'wrong hash',decision:'approve'},400)
p=(await c('approve',{projectId,versionId:v.id,hash:v.hash,decision:'approve'})).project;assert.equal(p.activeVersion,v.id)
let impact=(await f('impact',{projectId,request:'Add admin dashboard',hours:8,rateMinor:100000,date:'2027-02-17',classification:'new scope'})).impact;assert.equal(impact.additionalMinor,800000)
p=(await f('change',{projectId,request:'Add admin dashboard',hours:8,rateMinor:100000,date:'2027-02-17',classification:'new scope'})).project;let v2=p.versions.find(v=>v.id===p.pendingVersion)
p=(await c('approve',{projectId,versionId:v2.id,hash:v2.hash,decision:'reject'})).project;assert.equal(p.activeVersion,v.id)
p=(await f('change',{projectId,request:'Add admin dashboard',hours:8,rateMinor:100000,date:'2027-02-17',classification:'new scope'})).project;v2=p.versions.find(v=>v.id===p.pendingVersion)
await f('approve',{projectId,versionId:v2.id,hash:v2.hash,decision:'approve'})
assert.deepEqual((await x('list')).projects,[])
const summary=(await f('list')).projects[0]
assert.equal(summary.pending,'waiting')
assert.equal(summary.pendingKind,'change')
assert.equal(summary.clientName,'Client')
assert.equal(summary.providerName,'Freelancer')
assert.equal(summary.role,'freelancer')
assert.equal((await c('list')).projects[0].role,'client')
assert(!JSON.stringify(summary).includes('@example.com'))
assert.equal(summary.priceMinor,3000000)
assert.equal(summary.deadline,'2027-02-15')
assert.equal((await c('list')).projects[0].pending,'review')
assert(!('review' in summary||'versions' in summary))
p=(await c('approve',{projectId,versionId:v2.id,hash:v2.hash,decision:'approve'})).project
assert.equal(p.versions.find(v=>v.id===p.activeVersion).terms.priceMinor,3800000)
await c('approve',{projectId,versionId:v2.id,hash:v2.hash,decision:'approve'})
p=(await f('addMilestone',{projectId,title:'Homepage delivered',due:'2027-02-01'})).project
const milestoneId=p.milestones[0].id
await f('milestone',{projectId,milestoneId,decision:'submit'});await c('milestone',{projectId,milestoneId,decision:'accept'})
assert.equal((await c('list')).projects[0].readyForHandover,true)
p=(await f('notice',{projectId,reason:'Possible early closure',date:'2027-02-02',obligations:'Handover files'})).project
assert.equal((await c('list')).projects[0].noticeReview,true)
assert.equal((await f('list')).projects[0].noticeReview,false)
await c('ack',{projectId,noticeId:p.notices[0].id})
p=(await c('close',{projectId})).project;assert(p.closed)
assert((await f('get',{projectId})).project.closed)
const closed=(await c('list')).projects[0]
assert.equal(closed.priceMinor,3800000)
assert.equal(closed.closed,true)
assert.equal(closed.noticeReview,false)
assert.equal(closed.latest.action,'Final delivery accepted')
assert.deepEqual(closed.milestones,[{title:'Homepage delivered',due:'2027-02-01',status:'accepted',cancellation:null}])
console.log('PASS: live anonymous review, 3 accounts, invite one-use, unauthorized access, clarification, exact-version approval, reject and accept change, duplicate approval, milestone, notice and closure.')
