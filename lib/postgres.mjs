export function verifiedDatabase(url,ca=process.env.PG_CA_CERT){
 let db
 try{db=new URL(url)}catch{throw new Error('Invalid database URL')}
 // pg connection string options can override an explicit CA.
 if(!['postgres:','postgresql:'].includes(db.protocol)||!db.hostname||db.hash||
    (ca ? db.search!=='' : db.search!=='?sslmode=verify-full')){
  throw new Error('Database requires verified TLS. Use only ?sslmode=verify-full or PG_CA_CERT without query parameters.')
 }
 return db
}

export function postgresOptions(url){
 return {connectionString:url,connectionTimeoutMillis:10000,
  ...(process.env.PG_CA_CERT?{ssl:{ca:process.env.PG_CA_CERT.replace(/\\n/g,'\n'),rejectUnauthorized:true}}:{})}
}

export function matchProject(db,origin,role){
 const ref=/^https:\/\/([a-z0-9-]+)\.supabase\.co\/?$/.exec(origin)?.[1]
 const pool=/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(db.hostname)
 if(!ref||!db.password||db.pathname!=='/postgres'||
    !(pool ? db.username===role+'.'+ref && ['5432','6543'].includes(db.port)
           : db.hostname==='db.'+ref+'.supabase.co' && db.username===role && (!db.port||db.port==='5432'))){
  throw new Error('Check Supabase project, database, port and role.')
 }
}

export async function checkSession(client){
 const row=(await client.query(`SELECT current_user AS role,rolsuper,rolbypassrls,rolcreatedb,rolcreaterole,rolreplication,rolinherit,
   (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS tls
   FROM pg_roles WHERE rolname=current_user`)).rows[0]
 if(row?.role!=='briefready_app'||row.rolsuper||row.rolbypassrls||row.rolcreatedb||row.rolcreaterole||row.rolreplication||row.rolinherit)
  throw new Error('Requires the restricted briefready_app role')
 if(row.tls!==true)throw new Error('Database session must use TLS')
}

export const rlsCheck=`SELECT count(*)::int AS secured FROM pg_class
 WHERE relnamespace='public'::regnamespace AND relkind='r'
 AND relname IN ('br_accounts','br_projects','br_records','br_sessions','br_rate_limits','br_schema_version')
 AND relrowsecurity AND relowner <> 'briefready_app'::regrole
 AND EXISTS (SELECT FROM pg_policy WHERE polrelid=pg_class.oid)
 AND NOT EXISTS (SELECT FROM pg_roles WHERE rolname IN ('anon','authenticated')
  AND has_table_privilege(pg_roles.oid,pg_class.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))`
