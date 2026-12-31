import {z} from 'zod'
import {analyze,analyzeWithModel,geminiConfig,validateEvidence} from './review.mjs'
import {store,config} from './store.mjs'
import {authenticate,recoverProvider,resetProvider} from './auth.mjs'
import * as domain from './domain.mjs'
import {dependencyGraph} from './dependencies.mjs'
import {fail} from './errors.mjs'
const str=(n=2000)=>z.string().max(n)
const date=z.union([z.literal(''),z.iso.date()])
const terms=z.object({title:str(200).trim().min(1),scope:str(15000).trim().min(1),priceMinor:z.number().int().min(0).max(1e12),currency:z.enum(['INR','USD','EUR','GBP']),deadline:date,responsibilities:str(),revisions:str(),paymentMilestones:str(),notice:str(),cancellation:str(),handover:str(),ownership:str(),acceptance:str()})
const record=z.object({id:str(20).min(1),category:str(100),description:str(500),quote:str(600),start:z.number().int().nullable(),end:z.number().int().nullable(),status:z.enum(['Confirmed','Unclear','Missing']),modality:str(50),reason:str(300),priority:str(20).nullable().optional(),question:str(500).nullable().optional()})
const review=z.object({source:str(12000).min(1),mode:str(50),warning:str(1000).optional(),records:z.array(record).max(200)})
const projectId=z.uuid()
const changes=z.object({request:str(3000).trim().min(1),hours:z.number().min(0).max(100000),rateMinor:z.number().int().min(0).max(1e9),date,classification:str(30).optional(),scopeOverride:str(15000).optional()})
const actions=new Set(['analyze','signup','login','logout','me','list','create','join','get','invite','clarify','propose','approve','impact','change','addMilestone','milestone','notice','ack','close','revokeInvite','export','forgotPassword','resetPassword','capabilities','terminate','accountExport','revokeAllSessions'])
// Server reconstructs authoritative deterministic records. Browser/model suggestions have no authority.
export function reviewedSubmission(input){
 const baseline=analyze(input.source), known=new Set(baseline.records.map(r=>r.quote+'|'+r.category)), ids=new Set()
 for(const r of input.records){
  if(ids.has(r.id))fail('Duplicate requirement identifier. Analyze the source again.')
  ids.add(r.id)
 }
 const extras=validateEvidence(input.source,input.records).filter(r=>r.status!=='Missing'&&r.quote&&!known.has(r.quote+'|'+r.category))
 for(const r of extras){
  if(baseline.records.length>=200||Buffer.byteLength(JSON.stringify(baseline.records),'utf8')>65000)break
  if(known.has(r.quote+'|'+r.category))continue
  baseline.records.push({...r,id:'R'+String(baseline.records.length+1).padStart(2,'0'),status:'Unclear',modality:'unverified',reason:'User or model suggestion; verify against the original request',priority:'important',question:r.question?.trim()||'Confirm this proposed detail: '+r.description.slice(0,400)+'?'})
  known.add(r.quote+'|'+r.category)
 }
 baseline.dependencies=dependencyGraph(baseline.records)
 return baseline
}
async function rate(key,max,ms){
 const allowed=await store().transaction(async tx=>{if(Math.random()<0.02)await tx.cleanupRates();return tx.limit(key,max,ms)})
 if(!allowed)fail('Too many requests; try again later.',429)
}
export async function execute(input,{token,ip='shared',requestId}={}){
 if(!input||typeof input!=='object'||Array.isArray(input))fail('Invalid request.')
 const action=input.action;if(typeof action!=='string'||!actions.has(action))fail('Unknown action.')
 config()
 const db=store()
 await rate('api:'+ip,600,60000)
 if(action==='capabilities')return {data:{recovery:config().authMode==='supabase',aiRequiresSignIn:config().authMode==='supabase'||process.env.AI_REQUIRE_ACCOUNT!=='false',aiConfigured:!!geminiConfig().key,supportEmail:config().supportEmail}}
 if(action==='forgotPassword'){
  if(config().authMode!=='supabase')fail('Password recovery is not available in local demo mode.',400)
  const b=z.object({email:z.email().max(200)}).parse(input)
  await rate('recover-ip:'+ip,15,300000);await rate('recover-email:'+b.email.toLowerCase(),3,300000)
  return {data:await recoverProvider(b.email)}
 }
 if(action==='resetPassword'){
  if(config().authMode!=='supabase')fail('Password recovery is not available in local demo mode.',400)
  const b=z.object({recoveryToken:str(8000).min(1),password:str(150).min(8)}).parse(input)
  await rate('reset-ip:'+ip,15,300000)
  const id=await resetProvider(b.recoveryToken,b.password)
  await db.transaction(async tx=>{await tx.run('DELETE FROM br_sessions WHERE user_id=?',id)})
  return {data:{ok:true},clear:true}
 }
 if(action==='analyze'){
  await rate('analyze:'+ip,60,60000)
  const b=z.object({source:str(12000).trim().min(1),useAI:z.boolean().optional()}).parse(input)
  // Never trim the stored evidence source.
  if(b.useAI&&geminiConfig().key){
   const u=await db.transaction(tx=>tx.me(token))
   if((config().authMode==='supabase'||process.env.AI_REQUIRE_ACCOUNT!=='false')&&!u)return {data:{...analyze(input.source),warning:'Sign in to use optional AI. No text sent to provider.'}}
   const account=await db.transaction(tx=>tx.limit('ai-day:'+(u?.id||ip),Math.max(1,Math.min(50,Number(process.env.AI_ACCOUNT_LIMIT)||10)),86400000))
   const total=account&&await db.transaction(tx=>tx.limit('ai-global',Math.max(1,Math.min(1000,Number(process.env.AI_GLOBAL_LIMIT)||100)),86400000))
   if(!total)return {data:{...analyze(input.source),warning:'AI usage limit reached. Rule-based review only; no text sent.'}}
  }
  return {data:await analyzeWithModel(input.source,{useAI:b.useAI})}
 }
 if(action==='signup'||action==='login'){
  await rate('auth-ip:'+ip,30,60000)
  const b=z.object({email:z.email().max(200),password:str(150).min(8),name:str(100).optional()}).parse(input)
  await rate('auth-email:'+b.email.toLowerCase(),8,300000)
  const result=await authenticate(action,b,token)
  if(result.verificationRequired)return {data:{verificationRequired:true}}
  return {data:{user:result.user},session:{token:result.token,maxAge:Math.round(result.ttl/1000)}}
 }
 if(action==='logout'){await db.transaction(tx=>tx.revoke(token));return {data:{ok:true},clear:true}}
 if(action==='me')return {data:{user:await db.transaction(tx=>tx.me(token))}}
 const result=await db.transaction(async tx=>{
  const u=await tx.me(token);if(!u)fail('Sign in required.',401)
  const write=!['get','list','impact','export','accountExport'].includes(action)
  if(write){
   const allowed=await tx.limit('write:'+u.id,150,60000)
   if(!allowed)return {limited:true}
  }
  await tx.context(u.id)
  if(action==='list'){
   const sessions=await tx.one('SELECT COUNT(*) AS total FROM br_sessions WHERE user_id=? AND expires_at>?',u.id,Date.now())
   return {projects:await tx.dashboard(),sessionCount:Number(sessions.total),authSource:u.auth_source}
  }
  if(action==='revokeAllSessions'){await tx.run('DELETE FROM br_sessions WHERE user_id=?',u.id);return {revoked:true}}
  if(action==='accountExport')return {user:u,projects:await tx.list(),exportedAt:new Date().toISOString(),formatVersion:2,note:'Download private source and version history from each project workspace.'}
  if(action==='create'){
   const b=z.object({title:str(200).trim().min(1),review,draftArtifacts:z.object({brief:str(20000),checklist:str(12000),questions:str(12000)}).optional()}).parse(input)
   if((await tx.list()).length>=100)fail('Project limit reached.',409)
   const p=domain.project(reviewedSubmission(b.review),u.id,b.title);p.draftArtifacts=b.draftArtifacts||null
   await tx.insertProject(p);return {project:domain.publicProject(p,u.id)}
  }
  if(action==='join'){
   const b=z.object({projectId,token:z.string().regex(/^[a-f0-9]{48}$/)}).parse(input)
   await tx.context(u.id,domain.inviteHash(b.token))
   const p=await tx.getProject(b.projectId,{joining:true,lock:true});if(!p)fail('Invite invalid or expired.')
   domain.join(p,u.id,b.token);await tx.updateProject(p,p.revision)
   return {project:domain.publicProject(p,u.id)}
  }
  const p=await tx.getProject(projectId.parse(input.projectId),{lock:write})
  if(!p)fail('Project not found.',404)
  domain.member(p,u.id)
  if(write){
   const expected=z.number().int().min(0).parse(input.expectedRevision)
   if(expected!==p.revision)fail('Project changed. Refresh and retry.',409)
   if(p.closed)fail('Project closed.',409)
  }
  let inviteToken
  if(action==='get')return {project:domain.publicProject(p,u.id)}
  if(action==='export')return {project:domain.publicProject(p,u.id),exportedAt:new Date().toISOString(),formatVersion:1}
  if(action==='invite')inviteToken=domain.invite(p,u.id)
  else if(action==='revokeInvite'){
   if(p.freelancer!==u.id)fail('Only freelancer may revoke.',403)
   if(!p.invite)fail('No pending invite.',409)
   delete p.invite;p.history.unshift({id:crypto.randomUUID(),actor:u.id,action:'Invite revoked',details:'',at:new Date().toISOString()})
  }
  else if(action==='clarify'){const b=z.object({requirementId:str(20),answer:str(4000).min(1).refine(v=>v.trim().length>0,'Answer required')}).parse(input);domain.clarify(p,u.id,b.requirementId,b.answer,analyze(b.answer).records.filter(r=>r.status!=='Missing').slice(0,20))}
  else if(action==='propose'){const b=z.object({terms,resolutionIds:z.array(z.uuid()).max(200).optional()}).parse(input);domain.propose(p,u.id,b.terms,'agreement',null,b.resolutionIds??null)}
  else if(action==='approve'){const b=z.object({versionId:z.uuid(),hash:str(100),decision:z.enum(['approve','reject'])}).parse(input);domain.approve(p,u.id,b.versionId,b.hash,b.decision)}
  else if(action==='impact'||action==='change'){const b=changes.parse(input);if(action==='impact')return {impact:domain.impact(p,b.request,b.hours,b.rateMinor,b.date,b.classification),revision:p.revision};domain.proposeChange(p,u.id,b.request,b.hours,b.rateMinor,b.date,b.classification,b.scopeOverride??null)}
  else if(action==='addMilestone'){const b=z.object({title:str(200).trim().min(1),due:date,criteria:str(2000).optional()}).parse(input);domain.addMilestone(p,u.id,b.title,b.due,b.criteria||'')}
  else if(action==='milestone'){const b=z.object({milestoneId:z.uuid(),decision:z.enum(['submit','accept','correct','proposeCancellation','acceptCancellation','rejectCancellation']),note:str(3000).optional()}).parse(input);domain.milestone(p,u.id,b.milestoneId,b.decision,b.note||'')}
  else if(action==='notice'){const b=z.object({reason:str(2000).trim().min(1),date,obligations:str(3000)}).parse(input);domain.notice(p,u.id,b.reason,b.date,b.obligations)}
  else if(action==='ack')domain.acknowledge(p,u.id,z.uuid().parse(input.noticeId))
  else if(action==='close')domain.close(p,u.id)
  else if(action==='terminate'){const b=z.object({noticeId:z.uuid(),hash:str(100),decision:z.enum(['approve','reject'])}).parse(input);domain.terminate(p,u.id,b.noticeId,b.hash,b.decision)}
  else fail('Unknown action.')
  await tx.updateProject(p,p.revision)
  return {project:domain.publicProject(p,u.id),...(inviteToken?{inviteToken}:{})}
 })
 if(result.limited)fail('Too many requests; try again later.',429)
 return {data:result,...(result.revoked?{clear:true}:{})}
}
