import {verifiedDatabase,postgresOptions,checkSession,matchProject} from './postgres.mjs'
import {closureReady} from './compare.mjs'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {Pool} from 'pg'
import {createHash,randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {AppError,fail} from './errors.mjs'
const scryptAsync=promisify(scrypt)
export const digest=x=>createHash('sha256').update(x).digest('hex')
const schema=()=>readFileSync(resolve(process.cwd(),'db/schema.sql'),'utf8')
const kinds=['clarifications','versions','milestones','notices','history']
const safeUser=u=>u?{id:u.id,email:u.email,name:u.name}:null
const sessionMax=7*864e5
const STORE_KEY=Symbol.for('briefready.store.v1')
function isAnonKey(key){
 try{return JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role==='anon'}catch{return false}
}
export function config(){
 const authMode=process.env.AUTH_MODE||'local'
 const deployment=process.env.BRIEFREADY_ENV||'development'
 if(!['development','production'].includes(deployment))throw new Error('Invalid BRIEFREADY_ENV')
 if(!['local','supabase'].includes(authMode))throw new Error('Invalid AUTH_MODE')
 if(process.env.BRIEFREADY_ENV==='production'||process.env.VERCEL==='1'){
  if(!process.env.DATABASE_URL||authMode!=='supabase'||process.env.COOKIE_SECURE!=='true'||!/^https:\/\//.test(process.env.APP_ORIGIN||''))throw new Error('Production configuration requires PostgreSQL, Supabase Auth and HTTPS cookies/origin.')
  const origin=new URL(process.env.APP_ORIGIN)
  if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw new Error('APP_ORIGIN must be the exact HTTPS origin.')
  verifiedDatabase(process.env.DATABASE_URL)
  let provider;try{provider=new URL(process.env.SUPABASE_URL)}catch{throw new Error('Production requires a valid HTTPS identity provider origin.')}
  if(provider.protocol!=='https:'||provider.username||provider.password||provider.pathname!=='/'||provider.search||provider.hash||['localhost','127.0.0.1','[::1]'].includes(provider.hostname))throw new Error('Production requires a valid HTTPS identity provider origin.')
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.SUPPORT_EMAIL||''))throw new Error('Production requires a real support contact.')
 }
 if(authMode==='supabase'&&(!process.env.SUPABASE_URL||!process.env.SUPABASE_ANON_KEY))throw new Error('Supabase Auth configuration missing')
 if(process.env.ADMIN_DATABASE_URL)throw new Error('Admin database credentials must not be present in the runtime.')
 if(authMode==='supabase'&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(process.env.SUPABASE_URL)){
  const db=verifiedDatabase(process.env.DATABASE_URL)
  const key=process.env.SUPABASE_ANON_KEY
  if(key.startsWith('sb_secret_')||key.includes('.')&&!isAnonKey(key))throw new Error('Use a publishable key')
  if(db.hostname.endsWith('.supabase.co')||db.hostname.endsWith('.pooler.supabase.com'))matchProject(db,process.env.SUPABASE_URL,'briefready_app')
 }else if(process.env.DATABASE_URL && /\.(supabase\.co|pooler\.supabase\.com)$/.test(new URL(process.env.DATABASE_URL).hostname)){
  throw new Error('Supabase database requires Supabase Auth')
 }
 return {authMode,supportEmail:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.SUPPORT_EMAIL||'')?process.env.SUPPORT_EMAIL:null}
}
export const databaseKind=()=>process.env.DATABASE_URL?'postgres':'sqlite'
export function openStore(options={}){
 const url=options.url??process.env.DATABASE_URL
 let sqlite,pool,tail=Promise.resolve()
 if(url){
  pool=new Pool({...postgresOptions(url),max:Math.max(1,Math.min(10,Number(process.env.PG_POOL_MAX)||5)),idleTimeoutMillis:15000,maxUses:8,keepAlive:true,keepAliveInitialDelayMillis:5000})
  // pg removes failed idle connections before emitting this event.
  pool.on('error',()=>console.warn('PostgreSQL idle connection lost'))
 }else{
  const path=options.path||process.env.BRIEFREADY_DB||resolve(process.cwd(),'data/briefready-v1.sqlite')
  if(path!==':memory:')mkdirSync(dirname(path),{recursive:true})
  sqlite=new DatabaseSync(path);sqlite.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;')
  sqlite.exec(schema());sqlite.exec(readFileSync(resolve(process.cwd(),'db/sqlite.sql'),'utf8'))
 }
 const pg=!!pool
 async function transaction(fn){
  if(pg){
   for(let attempt=0;attempt<2;attempt++){
    const c=await pool.connect()
    let lost=false,committing=false
    const onError=()=>{lost=true}
    c.on('error',onError)
    try{
     await c.query("BEGIN; SET LOCAL statement_timeout='10s'")
     if(process.env.AUTH_MODE==='supabase'||process.env.BRIEFREADY_ENV==='production'||process.env.VERCEL==='1')await checkSession(c)
     const result=await fn(session(c))
     committing=true
     await c.query('COMMIT')
     return result
    }catch(e){
     const disconnected=['ECONNRESET','EPIPE','08006','57P01'].includes(e.code)
     lost ||= disconnected
     if(!lost)await c.query('ROLLBACK').catch(()=>{lost=true})
     // Callbacks contain only transactional DB work. A lost connection before
     // COMMIT rolls that work back. Never retry an uncertain commit.
     if(committing||attempt||!disconnected)throw e
    }finally{
     c.removeListener('error',onError)
     c.release(lost)
    }
   }
  }
  let release;const previous=tail;tail=new Promise(r=>release=r);await previous
  try{sqlite.exec('BEGIN IMMEDIATE');const result=await fn(session(sqlite));sqlite.exec('COMMIT');return result}
  catch(e){try{sqlite.exec('ROLLBACK')}catch{};throw e}finally{release()}
 }
 function session(c){
  let actor=null,joinHash=null;const loadedRecords=new Map()
  const sql=s=>pg?s.replace(/\?/g,()=>'$'+(++counter)):s
  let counter=0
  async function rows(q,...v){counter=0;if(pg)return (await c.query(sql(q),v)).rows;return c.prepare(q).all(...v)}
  async function run(q,...v){counter=0;if(pg)return (await c.query(sql(q),v)).rowCount;return Number(c.prepare(q).run(...v).changes)}
  async function one(q,...v){return (await rows(q,...v))[0]||null}
  async function context(id,invite=null){actor=id;joinHash=invite;if(pg)await rows("SELECT set_config('briefready.actor_id',?,true),set_config('briefready.invite_hash',?,true)",id||'',invite||'')}
  async function getProject(id,{joining=false,lock=false}={}){
   if(!actor)fail('Sign in required.',401)
   let q='SELECT * FROM br_projects WHERE id=? AND (freelancer_id=? OR client_id=?'
   const args=[id,actor,actor];if(joining&&joinHash){q+=' OR (client_id IS NULL AND invite_hash=? AND invite_expiry>?)';args.push(joinHash,Date.now())}q+=')'
   if(pg)q+=lock?' FOR UPDATE':' FOR SHARE'
   const r=await one(q,...args);if(!r)return null
   const project={id:r.id,title:r.title,freelancer:r.freelancer_id,client:r.client_id,createdAt:r.created_at,closed:!!r.closed,review:JSON.parse(r.review_json),draftArtifacts:r.drafts_json?JSON.parse(r.drafts_json):null,activeVersion:r.active_version,pendingVersion:r.pending_version,revision:Number(r.revision)}
   if(r.invite_hash)project.invite={hash:r.invite_hash,expiry:Number(r.invite_expiry)}
   for(const kind of kinds)project[kind]=[]
   const prior=new Map()
   for(const x of await rows('SELECT id,kind,body FROM br_records WHERE project_id=? ORDER BY ordinal',id)){project[x.kind].push(JSON.parse(x.body));prior.set(x.id,x.body)}
   loadedRecords.set(id,prior)
   project.history.reverse();return project
  }
  async function saveRecords(p){
   const prior=loadedRecords.get(p.id)||new Map(),changed=[]
   for(const kind of kinds){for(let i=0;i<p[kind].length;i++){
    const x=p[kind][i],ordinal=kind==='history'?p[kind].length-i:i+1,body=JSON.stringify(x)
    if(prior.get(x.id)!==body){changed.push([p.id,x.id,kind,ordinal,body]);prior.set(x.id,body)}
   }}
   for(let i=0;i<changed.length;i+=100){
    const batch=changed.slice(i,i+100);await run('INSERT INTO br_records(project_id,id,kind,ordinal,body) VALUES '+batch.map(()=>'(?,?,?,?,?)').join(',')+' ON CONFLICT(project_id,id) DO UPDATE SET body=excluded.body WHERE br_records.body<>excluded.body',...batch.flat())
   }
   loadedRecords.set(p.id,prior)
  }
  async function insertProject(p){if(actor!==p.freelancer)fail('Project not found.',404);p.revision=0
   await run('INSERT INTO br_projects(id,freelancer_id,client_id,title,created_at,closed,revision,active_version,pending_version,invite_hash,invite_expiry,review_json,drafts_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',p.id,p.freelancer,p.client,p.title,p.createdAt,p.closed?1:0,0,p.activeVersion,p.pendingVersion,p.invite?.hash??null,p.invite?.expiry??null,JSON.stringify(p.review),p.draftArtifacts?JSON.stringify(p.draftArtifacts):null)
   await saveRecords(p)
  }
  async function updateProject(p,revision){if(![p.freelancer,p.client].includes(actor))fail('Project not found.',404)
   const affected=await run('UPDATE br_projects SET client_id=?,title=?,closed=?,revision=revision+1,active_version=?,pending_version=?,invite_hash=?,invite_expiry=? WHERE id=? AND revision=?',p.client,p.title,p.closed?1:0,p.activeVersion,p.pendingVersion,p.invite?.hash??null,p.invite?.expiry??null,p.id,revision)
   if(affected!==1)fail('Project changed. Refresh and retry.',409);p.revision=revision+1;await saveRecords(p)
  }
  async function dashboard(){
   if(!actor)fail('Sign in required.',401)
   // One membership-scoped snapshot. Keep source text, approval records and delivery evidence off the wire.
   const result=await rows(`SELECT p.id,p.title,p.freelancer_id,p.client_id,p.closed,p.created_at,
     client.name AS client_name,provider.name AS provider_name,p.active_version,p.pending_version,
     r.kind,r.id AS record_id,r.body
    FROM br_projects p
    JOIN br_accounts provider ON provider.id=p.freelancer_id
    LEFT JOIN br_accounts client ON client.id=p.client_id
    LEFT JOIN br_records r ON r.project_id=p.id AND (
      r.kind IN ('milestones','notices') OR r.id IN (p.active_version,p.pending_version) OR
      (r.kind='history' AND r.ordinal=(SELECT MAX(e.ordinal) FROM br_records e WHERE e.project_id=p.id AND e.kind='history')))
    WHERE p.freelancer_id=? OR p.client_id=? ORDER BY p.created_at DESC,p.id,r.ordinal`,actor,actor)
   const projects=new Map()
   for(const r of result){
    if(!projects.has(r.id)){
     projects.set(r.id,{id:r.id,title:r.title,role:r.freelancer_id===actor?'freelancer':'client',closed:!!r.closed,active:false,joined:!!r.client_id,
      clientName:r.client_name?.includes('@')?null:r.client_name,providerName:r.provider_name?.includes('@')?null:r.provider_name,
      priceMinor:null,deadline:'',pending:null,noticeReview:false,
      latest:{action:'Project created',at:r.created_at},milestones:[],activeVersion:r.active_version})
    }
    const p=projects.get(r.id)
    if(!r.body)continue
    const item=JSON.parse(r.body)
    if(r.kind==='history')p.latest={action:item.action,at:item.at}
    if(r.kind==='versions'&&r.record_id===r.active_version){
     const {priceMinor,currency,deadline}=item.terms
     Object.assign(p,{active:true,priceMinor:priceMinor??null,currency,deadline:deadline||''})
    }
    if(r.kind==='versions'&&r.record_id===r.pending_version){
     p.pending=item.approvals[p.role]?'waiting':'review'
     p.pendingKind=item.kind
    }
    if(r.kind==='notices'&&!p.closed){
     const needsAck=!item.ack&&item.actor!==actor
     const needsDecision=item.ack&&item.date&&item.obligations?.trim()&&item.termination?.status!=='rejected'&&!item.termination?.approvals?.[p.role]
     if(needsAck||needsDecision)p.noticeReview=true
    }
    if(r.kind==='milestones'&&item.status!=='cancelled')p.milestones.push({
     title:item.title,due:item.due,status:item.status,version:item.version,
     cancellation:item.cancellation?.status==='pending'?(item.cancellation.actor===actor?'waiting':'review'):null
    })
   }
   return [...projects.values()].map(({activeVersion,...p})=>{
    const readyForHandover=!p.closed&&!p.pending&&closureReady({activeVersion,milestones:p.milestones.map(m=>({...m,cancellation:m.cancellation?{status:'pending'}:null}))})
    return {...p,readyForHandover,milestones:p.milestones.map(({version,...other})=>other)}
   })
  }
  return {rows,run,one,context,getProject,insertProject,updateProject,dashboard,
   async list(){if(!actor)fail('Sign in required.',401);return (await rows('SELECT id,title,freelancer_id,active_version,closed FROM br_projects WHERE freelancer_id=? OR client_id=? ORDER BY created_at DESC',actor,actor)).map(r=>({id:r.id,title:r.title,role:r.freelancer_id===actor?'freelancer':'client',active:!!r.active_version,closed:!!r.closed}))},
   async me(token){if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return null;return one('SELECT a.id,a.email,a.name,a.auth_source FROM br_sessions s JOIN br_accounts a ON a.id=s.user_id WHERE s.hash=? AND s.expires_at>?',digest(token),Date.now())},
   async issue(user,ttl=sessionMax){const token=randomBytes(32).toString('hex');await run('DELETE FROM br_sessions WHERE expires_at<=?',Date.now());await run('INSERT INTO br_sessions(hash,user_id,expires_at) VALUES(?,?,?)',digest(token),user.id,Date.now()+ttl);return {user:safeUser(user),token,ttl}},
   async revoke(token){if(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token))await run('DELETE FROM br_sessions WHERE hash=?',digest(token))},
   async limit(key,max,ms){const n=Date.now();const r=await one('INSERT INTO br_rate_limits(key,expires_at,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN br_rate_limits.expires_at<=? THEN 1 ELSE br_rate_limits.count+1 END,expires_at=CASE WHEN br_rate_limits.expires_at<=? THEN excluded.expires_at ELSE br_rate_limits.expires_at END RETURNING count',digest(key),n+ms,n,n);return Number(r.count)<=max},
   async cleanupRates(){await run('DELETE FROM br_rate_limits WHERE expires_at<=?',Date.now())}
  }
 }
 return {kind:pg?'postgres':'sqlite',transaction,async close(){if(pool)await pool.end();else sqlite.close()}}
}
export function store(){
 config()
 // Next dev reloads environment files while global pools survive.
 const fingerprint=digest(JSON.stringify(['DATABASE_URL','BRIEFREADY_DB','AUTH_MODE','SUPABASE_URL','PG_CA_CERT'].map(k=>process.env[k])))
 const cached=globalThis[STORE_KEY]
 if(cached&&cached.fingerprint!==fingerprint)throw new Error('Restart BriefReady after changing database settings')
 if(!cached)globalThis[STORE_KEY]={fingerprint,db:openStore()}
 return globalThis[STORE_KEY].db
}
export async function makePassword(password,salt=randomBytes(16).toString('hex')){return {salt,passwordHash:(await scryptAsync(password,salt,64)).toString('hex')}}
export async function checkPassword(password,row){const calculated=await makePassword(password,row?.salt||'constant-dummy-salt'),expected=Buffer.from(row?.password_hash||'00'.repeat(64),'hex');return expected.length===64&&timingSafeEqual(expected,Buffer.from(calculated.passwordHash,'hex'))&&row?.auth_source==='local'}
export async function localAuth(action,b,oldToken){
 const email=b.email.trim().toLowerCase(),name=b.name?.trim()||email.split('@')[0],s=store()
 if(action==='signup'){
  const {salt,passwordHash}=await makePassword(b.password)
  return s.transaction(async tx=>{const user={id:randomUUID(),email,name};const inserted=await tx.run('INSERT INTO br_accounts(id,email,name,auth_source,salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING',user.id,email,name,'local',salt,passwordHash,new Date().toISOString());if(inserted!==1)fail('Account already exists.');await tx.revoke(oldToken);return tx.issue(user)})
 }
 const row=await s.transaction(tx=>tx.one('SELECT * FROM br_accounts WHERE email=?',email))
 if(!await checkPassword(b.password,row))fail('Invalid email or password.',401)
 return s.transaction(async tx=>{await tx.revoke(oldToken);return tx.issue(row)})
}
export async function providerSession(identity,oldToken){
 return store().transaction(async tx=>{
  const existing=await tx.one('SELECT * FROM br_accounts WHERE id=?',identity.id)
  if(existing&&existing.auth_source!=='supabase')fail('Account migration required.',409)
  await tx.run('INSERT INTO br_accounts(id,email,name,auth_source,created_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name',identity.id,identity.email,identity.name,'supabase',new Date().toISOString())
  await tx.revoke(oldToken);return tx.issue(identity,Math.min(identity.ttl||3600000,3600000))
 })
}
