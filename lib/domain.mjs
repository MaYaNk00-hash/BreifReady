import {randomUUID,createHash,randomBytes} from 'node:crypto'
import {AppError} from './errors.mjs'
import {closureReady,scopeDiff} from './compare.mjs'
import {proposedDependencies} from './dependencies.mjs'
const now=()=>new Date().toISOString()
const uid=()=>randomUUID()
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export const inviteHash=hash
const ensureOpen=p=>{if(p.closed)throw new AppError('Project closed.',409)}
const versionDigest=v=>hash({id:v.id,parent:v.parent,terms:v.terms,kind:v.kind,change:v.change,...(v.resolutions?{resolutions:v.resolutions}:{})})
export const CURRENCIES=['INR','USD','EUR','GBP']
export const defaultTerms={title:'Website project',scope:'',priceMinor:0,currency:'INR',deadline:'',responsibilities:'',revisions:'',paymentMilestones:'',notice:'',cancellation:'',handover:'',ownership:'',acceptance:''}
export function member(p,userId){if(p.freelancer===userId)return 'freelancer';if(p.client===userId)return 'client';throw new AppError('Project not found.',404)}
const log=(p,actor,action,details='')=>p.history.unshift({id:uid(),actor,action,details,at:now()})
function createVersion(terms,actor,base=null,kind='agreement',change=null,resolutions=[]){const snapshot={...defaultTerms,...terms};const v={id:uid(),parent:base,terms:snapshot,kind,change,createdBy:actor,createdAt:now(),approvals:{},status:'pending',resolutions};v.hash=versionDigest(v);return v}
export function project(review,userId,title){
 const terms={...defaultTerms,title,scope:review.records.filter(r=>r.status==='Confirmed').map(r=>(r.modality==='excluded'?'EXCLUDED: ':'')+r.description).join('\n')}
 const p={id:uid(),title,freelancer:userId,client:null,review,clarifications:[],versions:[],activeVersion:null,pendingVersion:null,milestones:[],notices:[],history:[],createdAt:now(),closed:false}
 log(p,userId,'Project created');return p
}
export function invite(p,actor){ensureOpen(p);if(member(p,actor)!=='freelancer')throw new AppError('Only freelancer may invite.',403);if(p.client)throw new AppError('Client already joined.');const token=randomBytes(24).toString('hex');p.invite={hash:hash(token),expiry:Date.now()+7*864e5};log(p,actor,'Invite created');return token}
export function join(p,actor,token){ensureOpen(p);if(p.freelancer===actor||p.client||!p.invite||p.invite.expiry<Date.now()||hash(token)!==p.invite.hash)throw new AppError('Invite invalid or expired.');p.client=actor;delete p.invite;log(p,actor,'Client joined')}
export function clarify(p,actor,requirementId,answer,analysis=null){
 ensureOpen(p);member(p,actor);const r=p.review.records.find(x=>x.id===requirementId);if(!r)throw new AppError('Requirement not found.');if(!answer.trim())throw new AppError('Answer required.')
 if(p.clarifications.length>=500)throw new AppError('Clarification limit reached.',409);
 p.clarifications.push({id:uid(),actor,requirementId,answer,at:now(),...(analysis?{analysis}:{})});log(p,actor,'Clarification added',requirementId)
}
export function propose(p,actor,terms,kind='agreement',change=null,resolutionIds=null){
 member(p,actor);if(p.closed)throw new AppError('Project closed.')
 if(p.versions.length>=100)throw new AppError('Version limit reached.',409);
 if(terms.scope?.length>15000)throw new AppError('Scope exceeds 15,000 characters.');
 if(!terms.scope?.trim()||!terms.title?.trim())throw new AppError('Title and scope required.')
 if(!CURRENCIES.includes(terms.currency||'INR'))throw new AppError('Unsupported currency.');
 if(!Number.isSafeInteger(terms.priceMinor)||terms.priceMinor<0||terms.priceMinor>1e12)throw new AppError('Invalid price.')
 const prior=p.versions.find(v=>v.id===p.activeVersion)
 const ids=resolutionIds??prior?.resolutions?.map(r=>r.id)??[]
 if(!Array.isArray(ids)||ids.length>200||new Set(ids).size!==ids.length)throw new AppError('Invalid clarification selections.')
 const resolutions=ids.map(id=>{const a=p.clarifications.find(c=>c.id===id);if(!a)throw new AppError('Clarification not found.');return {id:a.id,requirementId:a.requirementId,actor:a.actor,answer:a.answer}})
 if(new Set(resolutions.map(x=>x.requirementId)).size!==resolutions.length)throw new AppError('Choose one clarification per requirement.')
 if(p.pendingVersion){p.versions.find(v=>v.id===p.pendingVersion).status='superseded'}
 const v=createVersion(terms,actor,p.activeVersion,kind,change,resolutions);p.versions.push(v);p.pendingVersion=v.id;log(p,actor,'Version proposed',v.id);return v
}
export function approve(p,actor,id,expectedHash,decision){
 const role=member(p,actor);if(p.closed)throw new AppError('Project closed.')
 const v=p.versions.find(v=>v.id===id)
 if(!v||v.hash!==expectedHash||versionDigest(v)!==v.hash)throw new AppError('Version mismatch.')
 if(v.status==='active'&&v.approvals[role]==='approve'&&decision==='approve')return v
 if(p.pendingVersion!==id||v.status!=='pending')throw new AppError('Stale version.')
 if(v.approvals[role]===decision)return v
 if(v.approvals[role])throw new AppError('Decision recorded; propose a new version to revise.')
 if(!['approve','reject'].includes(decision))throw new AppError('Invalid decision.')
 v.approvals[role]=decision; log(p,actor,'Version '+decision,id)
 if(decision==='reject'){v.status='rejected';p.pendingVersion=null;return v}
 if(v.approvals.freelancer==='approve'&&v.approvals.client==='approve'){
   if(v.parent!==p.activeVersion)throw new AppError('Base version changed.')
   const old=p.versions.find(x=>x.id===p.activeVersion);if(old)old.status='archived'
   v.status='active';p.activeVersion=v.id;p.pendingVersion=null;p.title=v.terms.title;log(p,actor,'Scope activated',v.id)
 }
 return v
}
const stop=new Set(['add','with','need','want','please','should','could','would','this','that','from','the','for','and','new','change','work','broken','doesn','does','not','working','existing','feature','system','page','make','fix','revise','revision','extra'])
const words=s=>new Set(s.toLowerCase().match(/[a-z][a-z0-9]{2,}/g)?.filter(x=>!stop.has(x))||[])
const normalized=s=>s.toLowerCase().replace(/^excluded:\s*/,'').replace(/^\s*(?:no|without|exclude|add|include|build)\s+/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim()
export function impact(p,request,hours,rateMinor,date,classification){
 const base=p.versions.find(v=>v.id===p.activeVersion);if(!base)throw new AppError('Approve scope before changes.')
 if(!request.trim()||!Number.isFinite(hours)||hours<0||!Number.isSafeInteger(rateMinor)||rateMinor<0)throw new AppError('Enter valid estimates.')
 const additionalMinor=Math.round(hours*rateMinor);if(!Number.isSafeInteger(additionalMinor)||additionalMinor>1e12||base.terms.priceMinor+additionalMinor>1e12)throw new AppError('Estimate out of range.')
 const scope=base.terms.scope, req=words(request)
 const hits=scope.split('\n').filter(line=>[...words(line)].some(x=>req.has(x)))
 const included=hits.filter(x=>!/^EXCLUDED:/i.test(x)),excluded=hits.filter(x=>/^EXCLUDED:/i.test(x))
 const candidate=excluded.length&&!included.length?'new scope':included.length&&!excluded.length&&/\b(?:broken|bug|doesn't work|does not work|not working|fails?|fix)\b/i.test(request)?'defect':included.length&&!excluded.length&&/\b(?:revise|revision|tweak|minor edit)\b/i.test(request)?'revision':'needs review'
 const chosen=classification||candidate
 if(!['defect','revision','clarification','new scope','needs review'].includes(chosen))throw new AppError('Invalid classification.')
 const exact=excluded.filter(line=>normalized(line)===normalized(request))
 const conflicts=chosen==='new scope'?excluded.filter(line=>!exact.includes(line)):[]
 const retained=chosen==='new scope'?scope.split('\n').filter(line=>!exact.includes(line)).join('\n'):scope
 const scopePreview=retained+'\n'+(chosen==='new scope'?'ADDITION: ':'CLARIFICATION / '+chosen+': ')+request
 return {request,baseVersion:base.id,candidate,classification:chosen,affected:hits,conflicts,potentialDependencies:proposedDependencies(request),currency:base.terms.currency,additionalMinor:chosen==='new scope'?additionalMinor:0,proposedDeadline:date||base.terms.deadline,estimate:{hours,rateMinor},scopePreview,diff:scopeDiff(scope,scopePreview)}
}
export function proposeChange(p,actor,request,hours,rateMinor,date,classification,scopeOverride=null){
 member(p,actor);const ch=impact(p,request,hours,rateMinor,date,classification)
 if(ch.classification==='needs review')throw new AppError('Choose classification after human review.')
 if(ch.conflicts.length&&(!scopeOverride?.trim()||scopeOverride.trim()===ch.scopePreview.trim()))throw new AppError('Review overlapping exclusions and edit the proposed scope explicitly.',409)
 const base=p.versions.find(x=>x.id===ch.baseVersion),scope=scopeOverride?.trim()||ch.scopePreview
 // An explicit scope override is visible in the exact version and must be approved by both parties.
 const terms={...base.terms,scope,priceMinor:base.terms.priceMinor+ch.additionalMinor,deadline:ch.proposedDeadline}
 return propose(p,actor,terms,'change',{...ch,scopePreview:scope,diff:scopeDiff(base.terms.scope,scope)})
}
export function addMilestone(p,actor,title,due,criteria=''){if(member(p,actor)!=='freelancer')throw new AppError('Only freelancer adds milestones.',403);if(!p.activeVersion||p.closed)throw new AppError('Active scope required.');if(!title.trim())throw new AppError('Title required.');if(p.milestones.length>=100)throw new AppError('Milestone limit reached.',409);const m={id:uid(),title,due,version:p.activeVersion,status:'planned',criteria,updates:[]};p.milestones.push(m);log(p,actor,'Milestone added',title)}
export function milestone(p,actor,id,action,note=''){
 const role=member(p,actor),m=p.milestones.find(x=>x.id===id);if(!m||p.closed)throw new AppError('Milestone unavailable.')
 m.updates??=[]
 if(action==='proposeCancellation'){
  if(['accepted','cancelled'].includes(m.status)||m.cancellation?.status==='pending'||!note.trim())throw new AppError('Unaccepted milestone and cancellation reason required.')
  m.cancellation={actor,reason:note,status:'pending'}
 }else if(['acceptCancellation','rejectCancellation'].includes(action)){
  if(m.cancellation?.status!=='pending'||m.cancellation.actor===actor)throw new AppError('Only the other party may decide a pending cancellation.')
  m.cancellation.status=action==='acceptCancellation'?'accepted':'rejected';m.cancellation.decidedBy=actor
  if(action==='acceptCancellation')m.status='cancelled'
 }else{
  if(m.cancellation?.status==='pending')throw new AppError('Resolve the pending milestone cancellation first.',409)
  if(m.criteria&&['submit','correct'].includes(action)&&!note.trim())throw new AppError('Delivery evidence or correction reason required.')
  if(action==='submit'&&role==='freelancer'&&['planned','correction'].includes(m.status))m.status='review'
  else if(action==='accept'&&role==='client'&&m.status==='review')m.status='accepted'
  else if(action==='correct'&&role==='client'&&m.status==='review')m.status='correction'
  else throw new AppError('Invalid milestone action.')
 }
 m.updates.push({actor,action,note,at:now()});log(p,actor,'Milestone '+action,m.title)
}
export function notice(p,actor,reason,date,obligations){ensureOpen(p);member(p,actor);if(!reason.trim())throw new AppError('Reason required.');if(p.notices.length>=100)throw new AppError('Notice limit reached.',409);p.notices.push({id:uid(),actor,reason,date,obligations,at:now(),ack:null});log(p,actor,'Notice recorded')}
export function acknowledge(p,actor,id){ensureOpen(p);member(p,actor);const n=p.notices.find(x=>x.id===id);if(!n||n.actor===actor)throw new AppError('Invalid acknowledgment.');if(!n.ack){n.ack={actor,at:now()};log(p,actor,'Notice acknowledged')}}
export const noticeHash=n=>hash({id:n.id,actor:n.actor,reason:n.reason,date:n.date,obligations:n.obligations})
export function terminate(p,actor,id,expectedHash,decision){
 ensureOpen(p);const role=member(p,actor),n=p.notices.find(x=>x.id===id)
 if(!n||noticeHash(n)!==expectedHash)throw new AppError('Notice version mismatch.')
 if(!n.ack||!n.date||!n.obligations.trim())throw new AppError('Acknowledge the notice and record date and handover obligations first.')
 if(!['approve','reject'].includes(decision))throw new AppError('Invalid decision.')
 if(n.termination?.status==='rejected')throw new AppError('Termination declined. Record a new notice if needed.',409)
 n.termination??={status:'pending',approvals:{},hash:expectedHash}
 if(n.termination.approvals[role]&&n.termination.approvals[role]!==decision)throw new AppError('Decision already recorded.',409)
 if(n.termination.approvals[role]===decision)return
 n.termination.approvals[role]=decision;log(p,actor,'Termination '+decision,id)
 if(decision==='reject'){n.termination.status='rejected';return}
 if(n.termination.approvals.freelancer==='approve'&&n.termination.approvals.client==='approve'){
  n.termination.status='approved'
  if(p.pendingVersion){p.versions.find(v=>v.id===p.pendingVersion).status='superseded';p.pendingVersion=null}
  p.closed=true;log(p,actor,'Project terminated by mutual approval',id)
 }
}
export function close(p,actor){ensureOpen(p);if(member(p,actor)!=='client')throw new AppError('Client must confirm final closure.',403);if(!closureReady(p))throw new AppError('Resolve open scope and milestones before closure.');p.closed=true;log(p,actor,'Final delivery accepted')}
export function publicProject(p,user){const role=member(p,user);const {invite,...safe}=p;return {...safe,role,closureKind:p.closed?(p.notices.some(n=>n.termination?.status==='approved')?'terminated':'delivered'):null,notices:p.notices.map(n=>({...n,hash:noticeHash(n)})),invitePending:!!invite&&invite.expiry>Date.now()}}
