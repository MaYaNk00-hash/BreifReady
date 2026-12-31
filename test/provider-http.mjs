import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
const dir=mkdtempSync(join(tmpdir(),'briefready-provider-')),origin='http://127.0.0.1:3319'
const fake={id:crypto.randomUUID(),email:'person@example.com',email_confirmed_at:'2026-01-01',user_metadata:{name:'Test person'}}
let verified=false,password='secret-password',recovered=false,providerCalls=0
const server=createServer(async(req,res)=>{
 providerCalls++
 const chunks=[];for await(const c of req)chunks.push(c)
 const body=chunks.length?JSON.parse(Buffer.concat(chunks)):null
 const path=new URL(req.url,'http://localhost').pathname
 function send(status,data){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 if(req.headers.apikey!=='synthetic')return send(403,{})
 if(path==='/auth/v1/signup')return send(200,{user:fake})
 if(path==='/auth/v1/token')return verified&&body?.password===password?send(200,{access_token:'login-token',expires_in:3600}):send(401,{})
 if(path==='/auth/v1/recover'){recovered=true;return send(200,{})}
 if(path==='/auth/v1/user'&&['Bearer login-token','Bearer recovery-token'].includes(req.headers.authorization)){
  if(req.method==='PUT'){password=body.password;return send(200,fake)}
  return send(200,fake)
 }
 return send(401,{})
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const env={...process.env,PORT:'3319',HOSTNAME:'127.0.0.1',APP_ORIGIN:origin,BRIEFREADY_ENV:'development',AUTH_MODE:'supabase',COOKIE_SECURE:'false',SUPABASE_URL:'http://127.0.0.1:'+server.address().port,SUPABASE_ANON_KEY:'synthetic',BRIEFREADY_DB:join(dir,'test.sqlite')}
delete env.DATABASE_URL;delete env.ADMIN_DATABASE_URL;delete env.VERCEL
const app=spawn(process.execPath,['.next/standalone/server.js'],{stdio:['ignore','inherit','inherit'],env})
async function post(action,body={},cookie='',expected=200){
 const r=await fetch(origin+'/api/action',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify({action,...body})})
 const json=await r.json();assert.equal(r.status,expected,JSON.stringify(json));return {json,cookie:r.headers.get('set-cookie')?.split(';')[0],headers:r.headers}
}
try{
 let ready=false;for(let i=0;i<80;i++){try{ready=(await fetch(origin+'/api/health/ready')).ok;if(ready)break}catch{}await delay(250)}assert(ready);assert.equal((await fetch(origin)).headers.get('strict-transport-security'),'max-age=31536000')
 const signup=await post('signup',{email:fake.email,password,name:'Test'})
 assert(signup.json.verificationRequired);assert(!signup.cookie)
 await post('login',{email:fake.email,password},'',401)
 verified=true
 const login=await post('login',{email:fake.email,password})
 assert.equal(login.json.user.id,fake.id);assert.match(login.headers.get('set-cookie'),/HttpOnly/);assert.match(login.headers.get('set-cookie'),/SameSite=strict/i)
 const c=login.cookie;assert.equal((await post('me',{},c)).json.user.email,fake.email)
 const review=(await post('analyze',{source:'Build a website with contact form.'},c)).json
 const project=(await post('create',{title:'Hosted contract smoke',review},c)).json.project
 const forgot=await post('forgotPassword',{email:fake.email});assert(forgot.json.ok&&recovered)
 await post('resetPassword',{recoveryToken:'bad',password:'new-password'},'',401)
 await post('resetPassword',{recoveryToken:'recovery-token',password:'new-password'})
 assert.equal((await post('me',{},c)).json.user,null)
 await post('get',{projectId:project.id},c,401)
 const again=await post('login',{email:fake.email,password:'new-password'})
 assert.equal((await post('get',{projectId:project.id},again.cookie)).json.project.id,project.id)
 assert(providerCalls>=8)
 console.log('PROVIDER HTTP PASS: loopback mock Supabase signup, verification enforcement, login, session cookie, project, recovery, invalid token, reset, session revocation, re-login and persisted project; no live identity provider contacted.')
}finally{app.kill('SIGTERM');await Promise.race([new Promise(r=>app.once('exit',r)),delay(3000)]);server.close();rmSync(dir,{recursive:true,force:true})}
