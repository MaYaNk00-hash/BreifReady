import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'briefready-system-'))
const port=process.env.TEST_PORT||'3317',url='http://127.0.0.1:'+port
const env={...process.env,PORT:port,HOSTNAME:'127.0.0.1',APP_ORIGIN:url,AUTH_MODE:'local',BRIEFREADY_ENV:'development',COOKIE_SECURE:'false',BRIEFREADY_DB:join(dir,'test.sqlite'),TEST_URL:url}
if(!process.env.DATABASE_URL)delete env.DATABASE_URL
delete env.ADMIN_DATABASE_URL
const cmd=(file,args,env2=env)=>new Promise((resolve,reject)=>{const p=spawn(file,args,{stdio:'inherit',env:env2});p.on('exit',c=>c===0?resolve():reject(new Error(file+' exited '+c)));p.on('error',reject)})
let app
async function start(){
 app=spawn(process.execPath,['.next/standalone/server.js'],{stdio:['ignore','inherit','inherit'],env})
 for(let i=0;i<80;i++){try{const r=await fetch(url+'/api/health/ready');if(r.ok)return}catch{}await delay(250)}
 throw new Error('App readiness not reached')
}
async function stop(){if(!app)return;const p=app;app=null;if(p.exitCode===null){p.kill('SIGTERM');await Promise.race([new Promise(r=>p.once('exit',r)),delay(3000)]);if(p.exitCode===null)p.kill('SIGKILL')}}
try{
 await start()
 await cmd(process.execPath,['test/integration.mjs'])
 await cmd(process.execPath,['test/security.mjs'])
 await cmd(process.execPath,['test/commercial-http.mjs'])
 await cmd(process.execPath,['test/load.mjs'])
 if(process.env.RUN_BROWSER==='1'){
  for(const name of ['intake.py','auth-browser.py','arctic.py','browser.py','motion.py'])await cmd('python',['test/'+name],{...env,...(process.env.CHROMIUM_EXECUTABLE?{CHROMIUM_EXECUTABLE:process.env.CHROMIUM_EXECUTABLE}:{})})
 }
 // Isolate restart persistence with a dedicated account/session and verify it after restart.
 const email='restart-'+crypto.randomUUID()+'@example.com'
 const post=(body,cookie='')=>fetch(url+'/api/action',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)})
 const r=await post({action:'signup',name:'Restart',email,password:'test-password-123'});assert.equal(r.status,200);const cookie=r.headers.get('set-cookie').split(';')[0]
 const review=await (await post({action:'analyze',source:'Build a website with contact form.'},cookie)).json()
 const created=await post({action:'create',title:'Restart project',review},cookie);assert.equal(created.status,200);const id=(await created.json()).project.id
 await stop();await start();const me=await post({action:'me'},cookie);assert.equal((await me.json()).user.email,email)
 const reopened=await post({action:'get',projectId:id},cookie);assert.equal(reopened.status,200);assert.equal((await reopened.json()).project.title,'Restart project')
 // Restore the live SQLite backup to an independent path and restart against that copy.
 if(!env.DATABASE_URL){
  const backup=join(dir,'restore.sqlite')
  await cmd(process.execPath,['scripts/backup-sqlite.mjs',env.BRIEFREADY_DB,backup])
  await stop();env.BRIEFREADY_DB=backup;await start()
  assert.equal((await (await post({action:'me'},cookie)).json()).user.email,email)
  assert.equal((await (await post({action:'get',projectId:id},cookie)).json()).project.title,'Restart project')
  const stranger=await post({action:'get',projectId:id});assert.equal(stranger.status,401)
  console.log('RESTORE PASS: online SQLite backup restored into a separate file; authenticated project and session persisted; anonymous access denied.')
 }
 console.log('SYSTEM PASS: persisted session and project survived server restart; health, API and security checks passed.')
}finally{await stop();rmSync(dir,{recursive:true,force:true})}
