import EmbeddedPostgres from 'embedded-postgres'
import {Pool} from 'pg'
import {readFileSync,mkdtempSync,rmSync,cpSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'briefready-pg-')),port=Number(process.env.BR_PG_TEST_PORT||55439),password=randomBytes(16).toString('hex'),appPass=randomBytes(16).toString('hex')
const pg=new EmbeddedPostgres({databaseDir:join(dir,'db'),user:'postgres',password,port,persistent:true,autoRehydrateSymlinks:true,initdbFlags:['--locale=C','--encoding=UTF8'],postgresFlags:['-h','127.0.0.1','-c','unix_socket_directories='],onLog:m=>console.log(String(m).trim()),onError:e=>console.error('postgres:',String(e).slice(0,200))})
let pool,app,started=false,restored,restoredStarted=false,restoredPool
try{
 await pg.initialise();await pg.start();started=true
 pool=new Pool({connectionString:'postgresql://postgres:'+password+'@127.0.0.1:'+port+'/postgres'})
 await pool.query("CREATE ROLE briefready_app LOGIN PASSWORD '"+appPass+"' NOSUPERUSER NOINHERIT NOBYPASSRLS")
 await pool.query('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;')
 await pool.query(readFileSync('db/schema.sql','utf8'));await pool.query(readFileSync('db/postgres.sql','utf8'))
 const url='postgresql://briefready_app:'+appPass+'@127.0.0.1:'+port+'/postgres'
 app=new Pool({connectionString:url})
 const who=await app.query("SELECT current_user,rolbypassrls FROM pg_roles WHERE rolname=current_user")
 assert.equal(who.rows[0].current_user,'briefready_app');assert.equal(who.rows[0].rolbypassrls,false)
 await new Promise((resolve,reject)=>{const p=spawn(process.execPath,['test/system.mjs'],{stdio:'inherit',env:{...process.env,DATABASE_URL:url,TEST_PORT:process.env.BR_PG_HTTP_PORT||'3318',RUN_BROWSER:process.env.PG_BROWSER||'0'}});p.on('exit',c=>c===0?resolve():reject(new Error('Postgres system test '+c)));p.on('error',reject)})
 const count=await app.query('SELECT count(*)::int AS n FROM br_projects');assert.equal(count.rows[0].n,0,'RLS without actor must deny all projects')
 const admin=await pool.query('SELECT id,freelancer_id,client_id FROM br_projects WHERE client_id IS NOT NULL LIMIT 1');assert(admin.rows.length)
 const client=await app.connect()
 try{await client.query('BEGIN');await client.query("SELECT set_config('briefready.actor_id',$1,true)",[admin.rows[0].freelancer_id]);const own=await client.query('SELECT id FROM br_projects WHERE id=$1',[admin.rows[0].id]);assert.equal(own.rowCount,1);const hist=await client.query("SELECT id FROM br_records WHERE project_id=$1 AND kind='history' LIMIT 1",[admin.rows[0].id]);assert.equal(hist.rowCount,1);await assert.rejects(client.query("UPDATE br_records SET body='tampered' WHERE project_id=$1 AND id=$2",[admin.rows[0].id,hist.rows[0].id]),/immutable/)}finally{await client.query('ROLLBACK');client.release()}
 const other=await app.connect();try{await other.query('BEGIN');await other.query("SELECT set_config('briefready.actor_id','unrelated',true)");assert.equal((await other.query('SELECT id FROM br_projects WHERE id=$1',[admin.rows[0].id])).rowCount,0);assert.equal((await other.query("UPDATE br_projects SET title='forged' WHERE id=$1",[admin.rows[0].id])).rowCount,0);assert.equal((await other.query('SELECT id FROM br_records WHERE project_id=$1',[admin.rows[0].id])).rowCount,0)}finally{await other.query('ROLLBACK');other.release()}
 const sourceTest=await app.connect();try{await sourceTest.query('BEGIN');await sourceTest.query("SELECT set_config('briefready.actor_id',$1,true)",[admin.rows[0].freelancer_id]);await assert.rejects(sourceTest.query("UPDATE br_projects SET review_json='{}' WHERE id=$1",[admin.rows[0].id]),/immutable/)}finally{await sourceTest.query('ROLLBACK');sourceTest.release()}
 const adminClient=await pool.connect();try{await adminClient.query('BEGIN');await adminClient.query('SET LOCAL ROLE anon');await assert.rejects(adminClient.query('SELECT * FROM br_projects'),/permission denied/)}finally{await adminClient.query('ROLLBACK');adminClient.release()}
 // Cold physical recovery rehearsal, separate cluster directory and port.
 // This intentionally does not represent an online pg_dump/PITR or hosted restore.
 const baseline=(await pool.query('SELECT count(*)::int AS n FROM br_projects')).rows[0].n
 await app.end();app=null;await pool.end();pool=null;await pg.stop();started=false
 cpSync(join(dir,'db'),join(dir,'restored'),{recursive:true,preserveTimestamps:true})
 restored=new EmbeddedPostgres({databaseDir:join(dir,'restored'),user:'postgres',password,port:port+1,persistent:true,autoRehydrateSymlinks:true,postgresFlags:['-h','127.0.0.1','-c','unix_socket_directories='],onLog:()=>{},onError:e=>console.error('restore:',String(e).slice(0,200))})
 await restored.start();restoredStarted=true
 restoredPool=new Pool({connectionString:'postgresql://postgres:'+password+'@127.0.0.1:'+(port+1)+'/postgres'})
 assert.equal((await restoredPool.query('SELECT count(*)::int AS n FROM br_projects')).rows[0].n,baseline)
 const restoreApp=new Pool({connectionString:'postgresql://briefready_app:'+appPass+'@127.0.0.1:'+(port+1)+'/postgres'})
 try{
  assert.equal((await restoreApp.query('SELECT count(*)::int AS n FROM br_projects')).rows[0].n,0)
  const c=await restoreApp.connect();try{await c.query('BEGIN');await c.query("SELECT set_config('briefready.actor_id',$1,true)",[admin.rows[0].freelancer_id]);assert.equal((await c.query('SELECT id FROM br_projects WHERE id=$1',[admin.rows[0].id])).rowCount,1);assert((await c.query("SELECT id FROM br_records WHERE project_id=$1 AND kind='history'",[admin.rows[0].id])).rowCount>0)}finally{await c.query('ROLLBACK');c.release()}
 }finally{await restoreApp.end()}
 console.log('PG RESTORE PASS: cold physical snapshot copied to independent cluster and port; project count, authorized access, audit history and default RLS denial verified.')
 console.log('POSTGRES PASS: real PostgreSQL, restricted non-owner role, RLS deny-by-default, actor access, immutable audit, cross-actor SQL reads/writes denied, direct browser role denied.')
}catch(e){throw e||new Error('Embedded PostgreSQL startup failed')}finally{if(restoredPool)await restoredPool.end();if(restoredStarted)try{await restored.stop()}catch{};if(app)await app.end();if(pool)await pool.end();if(started)try{await pg.stop()}catch{};rmSync(dir,{recursive:true,force:true})}
