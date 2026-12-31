import {config,store,openStore} from '../lib/store.mjs'
import {execute} from '../lib/actions.mjs'
import {verifiedDatabase,matchProject,rlsCheck} from '../lib/postgres.mjs'
import {randomUUID} from 'node:crypto'

const env=process.env
const ensure=value=>{if(!value)throw new Error()}
let stage='Supabase runtime configuration',db,independent
const tokens=[]
try{
 ensure(config().authMode==='supabase')
 matchProject(verifiedDatabase(env.DATABASE_URL),env.SUPABASE_URL,'briefready_app')
 stage='database connection, TLS, role, schema and RLS'
 db=store()
 await db.transaction(async tx=>{
  ensure((await tx.one(rlsCheck)).secured===6)
  ensure(await tx.one('SELECT version FROM br_schema_version WHERE version=1'))
 })
 console.log('PostgreSQL ready. Verified TLS, restricted role, schema and RLS passed.')
 stage='Supabase email provider and confirmation settings'
 const response=await fetch(new URL('/auth/v1/settings',env.SUPABASE_URL),{
  headers:{apikey:env.SUPABASE_ANON_KEY},redirect:'error',signal:AbortSignal.timeout(10000)})
 ensure(response.ok)
 const settings=await response.json()
 ensure(settings.external?.email===true&&settings.mailer_autoconfirm===false)
 console.log('Email provider and confirmation enabled.')
 if(process.argv.includes('--accounts')){
  stage='two confirmed test logins'
  const users=[]
  for(const suffix of ['A','B']){
   const email=env['TEST_EMAIL_'+suffix],password=env['TEST_PASSWORD_'+suffix]
   const result=await execute({action:'login',email,password},{})
   const token=result.session.token
   tokens.push(token)
   ensure((await execute({action:'list'},{token})).data.authSource==='supabase')
   users.push(result.data.user.id)
  }
  ensure(users[0]!==users[1])
  stage='synthetic project creation'
  const call=async(index,action,body={})=>(await execute({action,...body},{token:tokens[index]})).data
  const review=await call(0,'analyze',{source:'Build a landing page with a contact form.',useAI:false})
  const title='Verification '+randomUUID()
  const projectId=(await call(0,'create',{title,review})).project.id
  stage='project isolation and committed PostgreSQL readback'
  ensure((await call(0,'get',{projectId})).project.title===title)
  ensure(!(await call(1,'list')).projects.some(p=>p.id===projectId))
  try{await call(1,'get',{projectId});throw new Error()}catch(e){ensure(e.status===404)}
  independent=openStore()
  for(const id of users)await independent.transaction(async tx=>{
   await tx.context(id)
   const row=await tx.one('SELECT title FROM br_projects WHERE id=?',projectId)
   ensure(id===users[0]?row?.title===title:!row)
  })
  console.log('Two logins, API isolation, RLS and independent PostgreSQL readback passed. One verification project retained.')
 }
}catch{
 console.error('Check failed during '+stage+'. See docs/DEPLOYMENT.md.')
 process.exitCode=1
}finally{
 for(const token of tokens)await execute({action:'logout'},{token}).catch(()=>{console.error('Logout failed');process.exitCode=1})
 await independent?.close()
 await db?.close()
}
