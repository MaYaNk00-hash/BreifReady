import EmbeddedPostgres from 'embedded-postgres'
import {writeFileSync,mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {Client} from 'pg'
import {openStore} from '../lib/store.mjs'
import {rlsCheck} from '../lib/postgres.mjs'
import assert from 'node:assert/strict'

const dir=mkdtempSync(join(tmpdir(),'br-tls-'))
const password=randomBytes(24).toString('hex'),appPassword=randomBytes(24).toString('hex')
const port=55447,db=join(dir,'db')
const pg=new EmbeddedPostgres({databaseDir:db,user:'postgres',password,port,persistent:true,
 autoRehydrateSymlinks:true,initdbFlags:['--locale=C','--encoding=UTF8'],
 postgresFlags:['-h','127.0.0.1','-c','unix_socket_directories=','-c','ssl=on'],onLog:()=>{},onError:()=>{}})
let started=false,store
try{
 await pg.initialise()
 writeFileSync(join(db,'test.cnf'),'[req]\ndistinguished_name=dn\n[dn]\n')
 execFileSync('openssl',['req','-config','test.cnf','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost',
  '-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-keyout','server.key','-out','server.crt'],{cwd:db,stdio:['ignore','ignore','inherit']})
 await pg.start()
 started=true
 const ca=readFileSync(join(db,'server.crt'),'utf8')
 const suffix='@127.0.0.1:'+port+'/postgres'
 const admin='postgresql://postgres:'+password+suffix
 const client=new Client({connectionString:admin,ssl:{ca,rejectUnauthorized:true}})
 await client.connect()
 try{
  await client.query("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN")
 }finally{await client.end()}
 const env={...process.env,ADMIN_DATABASE_URL:admin,SUPABASE_URL:'',DATABASE_URL:'postgresql://briefready_app:'+appPassword+suffix,PG_CA_CERT:ca}
 Object.assign(process.env,env)
 const {migrate}=await import('../scripts/migration.mjs')
 let prepared=false
 await migrate({initialPassword:appPassword,beforeCommit(){prepared=true}})
 assert.ok(prepared&&!process.exitCode)
 execFileSync(process.execPath,['scripts/migrate.mjs'],{env,stdio:'inherit'})
 Object.assign(process.env,{AUTH_MODE:'supabase',PG_CA_CERT:ca,DATABASE_URL:env.DATABASE_URL})
 store=openStore()
 await store.transaction(async tx=>assert.equal((await tx.one(rlsCheck)).secured,6))
 await store.close()
 delete process.env.PG_CA_CERT
 store=openStore({url:env.DATABASE_URL+'?sslmode=verify-full'})
 await assert.rejects(store.transaction(()=>{}),/self.signed|certificate/i)
 console.log('Verified TLS, rejected untrusted certificate, repeat migrations and restricted role passed.')
}finally{
 await store?.close()
 if(started)await pg.stop()
 rmSync(dir,{recursive:true,force:true})
}
