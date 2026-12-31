import {readFileSync} from 'node:fs'
import {Pool} from 'pg'
import {verifiedDatabase,matchProject,postgresOptions,rlsCheck} from '../lib/postgres.mjs'

export async function migrate({initialPassword,beforeCommit}={}){
const {ADMIN_DATABASE_URL:url,DATABASE_URL:runtime,SUPABASE_URL:origin}=process.env
let pool,client,stage='owner URL and verified TLS'
try{
 const db=verifiedDatabase(url)
 if(origin||db.hostname.endsWith('.supabase.co')||db.hostname.endsWith('.pooler.supabase.com')){
  stage='matching Supabase owner and app project URLs'
  matchProject(db,origin,'postgres')
  matchProject(verifiedDatabase(runtime),origin,'briefready_app')
  if(db.port==='6543'||process.env.AUTH_MODE!=='supabase')throw new Error()
 }
 stage='owner connection'
 pool=new Pool({...postgresOptions(url),max:1})
 client=await pool.connect()
 await client.query('BEGIN')
 await client.query("SET LOCAL search_path=public; SET LOCAL lock_timeout='5s'")
 if(initialPassword){
  stage='confirming a fresh database, owner, TLS and unused role name'
  const fresh=await client.query(`SELECT 1 WHERE current_user='postgres'
   AND current_database()='postgres' AND (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid())
   AND NOT EXISTS (SELECT FROM pg_roles WHERE rolname='briefready_app')
   AND NOT EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p','v','m','f') AND NOT EXISTS
    (SELECT FROM pg_depend WHERE classid='pg_class'::regclass AND objid=pg_class.oid AND deptype='e'))`)
  if(!fresh.rowCount)throw new Error()
  stage='creating restricted role'
  await client.query("SET LOCAL password_encryption='scram-sha-256'")
  await client.query(`CREATE FUNCTION pg_temp.br_new_login(p text) RETURNS void LANGUAGE plpgsql AS $$
    BEGIN
     EXECUTE format('CREATE ROLE briefready_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD %L',p);
    END $$`)
  await client.query('SELECT pg_temp.br_new_login($1)',[initialPassword])
 }
 stage='TLS and application role preflight'
 const check=await client.query(`SELECT 1 FROM pg_roles WHERE rolname='briefready_app'
   AND rolcanlogin AND NOT (rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole OR rolreplication OR rolinherit)
   AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member=pg_roles.oid)
   AND current_user <> rolname AND (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid())`)
 if(!check.rowCount)throw new Error()
 for(const file of ['db/schema.sql','db/postgres.sql']){
  stage=file
  await client.query(readFileSync(file,'utf8'))
 }
 stage='RLS and browser privileges'
 if((await client.query(rlsCheck)).rows[0].secured!==6)throw new Error()
 if(beforeCommit){
  stage='saving the app connection in .env.local'
  beforeCommit()
 }
 stage='commit'
 await client.query('COMMIT')
 console.log('Schema v1 migration complete. RLS checked on six tables.')
}catch{
 await client?.query('ROLLBACK').catch(()=>{})
 console.error('Migration failed during '+stage+'. See docs/DEPLOYMENT.md.')
 process.exitCode=1
}finally{client?.release();await pool?.end()}

}
