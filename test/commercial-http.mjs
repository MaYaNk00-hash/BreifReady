import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const base=process.env.TEST_URL||'http://127.0.0.1:3017'
let count=0
function actor(){
 let cookie='',email=randomUUID()+'@example.com'
 return {email,cookie:()=>cookie,async call(action,payload={},status=200){
  const r=await fetch(base+'/api/action',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action,...payload})})
  const v=await r.json();assert.equal(r.status,status,JSON.stringify(v));count++;if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return v
 },async signup(){return this.call('signup',{email,password:'demo-password-819',name:'Pilot tester'})}}
}
const f=actor(),c=actor(),x=actor();await f.signup();await c.signup();await x.signup()
const source='Build a modern website with contact form. Budget USD 500. No admin dashboard and login. Custom widget.'
let review=await f.call('analyze',{source});let q='Custom widget',start=source.indexOf(q)
review.records.push({id:'M-candidate',category:'Other',description:q,quote:q,start,end:start+q.length,status:'Unclear',modality:'unverified',reason:'User-added candidate',priority:'important',question:'Confirm custom widget?'})
let p=(await f.call('create',{title:'Commercial case',review})).project,projectId=p.id
assert.equal(p.review.source,source);assert(p.review.records.some(r=>r.quote===q&&r.status==='Unclear'))
const mut=async(who,action,data={},status=200)=>{const r=await who.call(action,{projectId,expectedRevision:p.revision,...data},status);if(r.project)p=r.project;return r}
const inv=await mut(f,'invite');p=(await c.call('join',{projectId,token:inv.inviteToken})).project
const id=p.review.records.find(r=>r.quote==='modern').id
await mut(c,'clarify',{requirementId:id,answer:'  Use the client style guide.  '});const a=p.clarifications.at(-1);assert.equal(a.answer,'  Use the client style guide.  ')
await mut(f,'clarify',{requirementId:id,answer:'Use a different theme'});const b=p.clarifications.at(-1)
const terms={title:'Commercial case',scope:'website\ncontact form\nEXCLUDED: admin dashboard and login',priceMinor:50000,currency:'USD',deadline:'2027-01-31',responsibilities:'Client sends content',revisions:'2',paymentMilestones:'50/50',notice:'7 days',cancellation:'Agree remaining obligations',handover:'Repository',ownership:'As agreed',acceptance:'Contact form submits'}
await mut(f,'propose',{terms,resolutionIds:[a.id,b.id]},400)
await mut(f,'propose',{terms,resolutionIds:[randomUUID()]},400)
await mut(f,'propose',{terms,resolutionIds:[a.id]})
let v=p.versions.find(v=>v.id===p.pendingVersion);assert.equal(v.resolutions[0].answer,a.answer)
await mut(x,'approve',{versionId:v.id,hash:v.hash,decision:'approve'},404)
await mut(c,'approve',{versionId:v.id,hash:'invalid',decision:'approve'},400)
await mut(f,'approve',{versionId:v.id,hash:v.hash,decision:'approve'})
assert.equal(p.activeVersion,null)
await mut(c,'approve',{versionId:v.id,hash:v.hash,decision:'approve'});assert.equal(p.activeVersion,v.id)
await mut(f,'addMilestone',{title:'Original',due:'2027-01-15',criteria:'Contact form works'});let m=p.milestones.at(-1)
await mut(f,'milestone',{milestoneId:m.id,decision:'submit'},400)
await mut(f,'milestone',{milestoneId:m.id,decision:'submit',note:'Synthetic test delivered'})
await mut(c,'milestone',{milestoneId:m.id,decision:'correct'},400)
await mut(c,'milestone',{milestoneId:m.id,decision:'correct',note:'Required validation missing'})
await mut(f,'milestone',{milestoneId:m.id,decision:'submit',note:'Validation fixed'})
await mut(c,'milestone',{milestoneId:m.id,decision:'accept',note:'Accepted'})
assert.equal(p.milestones[0].updates.length,4)
let payload={request:'Add admin dashboard',hours:2,rateMinor:5000,date:'2027-02-02',classification:'new scope'}
const i=await f.call('impact',{projectId,...payload});assert.equal(i.impact.additionalMinor,10000);assert.equal(i.impact.currency,'USD');assert.equal(i.impact.conflicts.length,1)
await mut(f,'change',payload,409)
await mut(f,'change',{...payload,scopeOverride:i.impact.scopePreview},409)
await mut(f,'change',{...payload,scopeOverride:'website\ncontact form\nEXCLUDED: login\nADDITION: Add admin dashboard'})
v=p.versions.find(v=>v.id===p.pendingVersion);assert.equal(v.terms.priceMinor,60000);assert.equal(v.resolutions[0].id,a.id)
await mut(f,'approve',{versionId:v.id,hash:v.hash,decision:'approve'});await mut(c,'approve',{versionId:v.id,hash:v.hash,decision:'approve'})
await mut(c,'close',{},400) // accepted old milestone is insufficient for changed scope
await mut(f,'addMilestone',{title:'Obsolete item',due:'2027-02-01',criteria:'Not applicable'});m=p.milestones.at(-1)
await mut(f,'milestone',{milestoneId:m.id,decision:'proposeCancellation',note:'Replaced by revised plan'})
await mut(f,'milestone',{milestoneId:m.id,decision:'acceptCancellation'},400)
await mut(c,'milestone',{milestoneId:m.id,decision:'acceptCancellation'})
assert.equal(p.milestones.at(-1).status,'cancelled')
await mut(f,'notice',{reason:'Proposed end',date:'2027-02-01',obligations:'Share source and outstanding invoice record'})
let n=p.notices.at(-1);await mut(f,'terminate',{noticeId:n.id,hash:n.hash,decision:'approve'},400)
await mut(c,'ack',{noticeId:n.id});n=p.notices.at(-1)
await mut(c,'terminate',{noticeId:n.id,hash:'wrong',decision:'approve'},400)
await mut(c,'terminate',{noticeId:n.id,hash:n.hash,decision:'reject'});assert.equal(p.closed,false)
await mut(f,'notice',{reason:'Revised termination',date:'2027-02-05',obligations:'Return source and assets; disputed payment not settled'})
n=p.notices.at(-1);await mut(c,'ack',{noticeId:n.id});n=p.notices.at(-1)
await mut(f,'terminate',{noticeId:n.id,hash:n.hash,decision:'approve'});assert.equal(p.closed,false)
await mut(c,'terminate',{noticeId:n.id,hash:n.hash,decision:'approve'});assert.equal(p.closed,true);assert.equal(p.closureKind,'terminated')
await mut(f,'clarify',{requirementId:id,answer:'Late edit'},409)
let snap=await c.call('export',{projectId});assert.equal(snap.project.closureKind,'terminated');assert.equal(snap.project.notices[0].termination.status,'rejected');assert.equal(snap.project.review.source,source)
await x.call('export',{projectId},404)
const acct=await x.call('accountExport');assert(!acct.projects.some(o=>o.id===projectId));assert.equal(acct.user.email,x.email)
const other=actor();await other.call('login',{email:f.email,password:'demo-password-819'});await f.call('revokeAllSessions');await other.call('get',{projectId},401)
console.log('COMMERCIAL HTTP PASS: '+count+' checked HTTP responses; exact linked evidence, USD scope diff and overlap rejection, milestone criteria and mutually approved removal, early termination approval/rejection, export and all-session revocation.')
