import test from 'node:test'
import assert from 'node:assert/strict'
import {config,openStore} from '../lib/store.mjs'
import {project} from '../lib/domain.mjs'
import {analyze} from '../lib/review.mjs'
test('hosted config fails closed on missing credentials, unverified TLS, path origin and absent support',()=>{
 const keys=['BRIEFREADY_ENV','AUTH_MODE','COOKIE_SECURE','APP_ORIGIN','DATABASE_URL','SUPABASE_URL','SUPABASE_ANON_KEY','SUPPORT_EMAIL','PG_CA_CERT','ADMIN_DATABASE_URL']
 const before=Object.fromEntries(keys.map(k=>[k,process.env[k]]))
 try{
  Object.assign(process.env,{BRIEFREADY_ENV:'production',AUTH_MODE:'local',COOKIE_SECURE:'false',APP_ORIGIN:'http://localhost:3000'})
  assert.throws(config,/Production configuration/)
  Object.assign(process.env,{AUTH_MODE:'supabase',COOKIE_SECURE:'true',APP_ORIGIN:'https://demo.example',DATABASE_URL:'postgresql://briefready_app:x@example.com/db?sslmode=disable',SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'synthetic'})
  assert.throws(config,/verified TLS/)
  process.env.DATABASE_URL='postgresql://briefready_app:x@example.com/db?sslmode=verify-full'
  delete process.env.SUPPORT_EMAIL
  assert.throws(config,/support contact/)
  process.env.SUPPORT_EMAIL='support@example.com'
  process.env.APP_ORIGIN='https://demo.example/path'
  assert.throws(config,/exact HTTPS origin/)
  process.env.APP_ORIGIN='https://demo.example'
  assert.equal(config().supportEmail,'support@example.com')
  process.env.SUPABASE_URL='http://localhost:8080';assert.throws(config,/HTTPS identity provider/)
  process.env.SUPABASE_URL='https://test.supabase.co/path';assert.throws(config,/HTTPS identity provider/)
  process.env.SUPABASE_URL='https://test.supabase.co';process.env.ADMIN_DATABASE_URL='postgres://owner:synthetic@example.com/db'
  assert.throws(config,/Admin database credentials/)
  delete process.env.ADMIN_DATABASE_URL;process.env.BRIEFREADY_ENV='prod';assert.throws(config,/Invalid BRIEFREADY_ENV/)
 }finally{for(const k of keys){if(before[k]===undefined)delete process.env[k];else process.env[k]=before[k]}}
})
test('raw SQLite writes cannot replace stored original source or identity',async()=>{
 const store=openStore({url:'',path:':memory:'})
 try{
  await store.transaction(async tx=>{await tx.run('INSERT INTO br_accounts(id,email,name,auth_source,salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?)','f','f@example.com','F','local','synthetic','synthetic','2026-01-01');await tx.context('f');const p=project(analyze('Build a website.'),'f','Test');await tx.insertProject(p);await assert.rejects(tx.run("UPDATE br_projects SET review_json='{}' WHERE id=?",p.id),/immutable/);assert.equal((await tx.getProject(p.id)).review.source,'Build a website.')})
 }finally{await store.close()}
})
