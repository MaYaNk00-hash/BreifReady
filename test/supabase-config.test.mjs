import test from 'node:test'
import {Pool} from 'pg'
import {EventEmitter} from 'node:events'
import {openStore} from '../lib/store.mjs'
import assert from 'node:assert/strict'
import {verifiedDatabase,matchProject} from '../lib/postgres.mjs'

test('Supabase migrations require the matching project and role',()=>{
 const origin='https://sample.supabase.co'
 const db=new URL('postgres://briefready_app.sample:fixture@aws-0-example.pooler.supabase.com:5432/postgres')
 matchProject(db,origin,'briefready_app')
 assert.throws(()=>matchProject(db,origin,'postgres'))
 assert.throws(()=>matchProject(db,'https://other.supabase.co','briefready_app'))
 db.hostname='unrelated.example'
 assert.throws(()=>matchProject(db,origin,'briefready_app'))
 matchProject(new URL('postgres://postgres:fixture@db.sample.supabase.co:5432/postgres'),origin,'postgres')
})
test('TLS checks disallow overrides and ambiguous CA configuration',()=>{
 const db='postgres://example.com/db'
 verifiedDatabase(db,'fixture')
 verifiedDatabase(db+'?sslmode=verify-full','')
 for(const query of ['','?sslmode=require','?sslmode=verify-full&sslmode=disable','?ssl=no-verify'])
  assert.throws(()=>verifiedDatabase(db+query,''))
 assert.throws(()=>verifiedDatabase(db+'?sslmode=verify-full','fixture'))
})

test('retry one disconnected database operation but never replay an uncertain commit',async t=>{
 const reset=()=>Object.assign(new Error('connection reset'),{code:'ECONNRESET'})
 let failCommit=false,calls=0
 const releases=[]
 t.mock.method(Pool.prototype,'connect',async()=>Object.assign(new EventEmitter(),{
  async query(q){
   if(q==='COMMIT'&&failCommit)throw reset()
   return {rows:[{role:'briefready_app',tls:true}]}
  },
  release(discard){releases.push(discard)}
 }))
 const db=openStore({url:'postgres://localhost/fixture'})
 try{
  const value=await db.transaction(async()=>{if(++calls===1)throw reset();return 12})
  assert.equal(value,12)
  assert.equal(calls,2)
  failCommit=true
  await assert.rejects(db.transaction(async()=>++calls),{code:'ECONNRESET'})
  assert.equal(calls,3)
  assert.deepEqual(releases,[true,false,true])
 }finally{await db.close()}
})
