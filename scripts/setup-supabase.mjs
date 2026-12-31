import {existsSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {parseEnv} from 'node:util'
import {verifiedDatabase,matchProject} from '../lib/postgres.mjs'

import {createInterface} from 'node:readline/promises'
import {Writable} from 'node:stream'

// Terminal input never goes into command history or the migration file.
async function hiddenInput(label){
 if(!process.stdin.isTTY||!process.stderr.isTTY)return ''
 const silent=new Writable({write(chunk,encoding,done){done()}})
 const reader=createInterface({input:process.stdin,output:silent,terminal:true,historySize:0})
 process.stderr.write(label+' (hidden): ')
 try{return await reader.question('')}
 finally{reader.close();process.stderr.write('\n')}
}

let stage='reading .env.local and .env.migrate'
try{
 const source=readFileSync('.env.local','utf8')
 const local=parseEnv(source)
 if(local.AUTH_MODE!=='supabase'||local.DATABASE_URL||
    source.match(/^DATABASE_URL=/gm)?.length!==1||!/^DATABASE_URL=[ \t]*$/m.test(source))throw new Error()
 const saved=existsSync('.env.migrate')?parseEnv(readFileSync('.env.migrate','utf8')).ADMIN_DATABASE_URL:''
 const admin=saved||(await hiddenInput('Paste the dedicated Supabase Session pooler URI, port 5432')).trim()
 if(!admin)throw new Error()
 stage='checking the dedicated project and session pooler URL'
 const owner=new URL(admin)
 if(!owner.search&&!local.PG_CA_CERT)owner.search='?sslmode=verify-full'
 verifiedDatabase(owner.href,local.PG_CA_CERT||'')
 if(!owner.password||/^\[YOUR-(?:DATABASE-)?PASSWORD\]$/i.test(decodeURIComponent(owner.password))){
  const password=await hiddenInput('Enter the database password')
  if(!password)throw new Error()
  owner.password=encodeURIComponent(password)
 }
 matchProject(owner,local.SUPABASE_URL,'postgres')
 if(owner.port!=='5432'||!owner.hostname.endsWith('.pooler.supabase.com')||
    /[\[\]<>]/.test(decodeURIComponent(owner.password)))throw new Error()
 const app=new URL(owner)
 app.username=owner.username.replace(/^postgres\./,'briefready_app.')
 app.password=randomBytes(32).toString('hex')
 matchProject(app,local.SUPABASE_URL,'briefready_app')
 const updated=source.replace(/^DATABASE_URL=[ \t]*$/m,()=> 'DATABASE_URL='+app.href)
 if(parseEnv(updated).DATABASE_URL!==app.href)throw new Error()
 Object.assign(process.env,{ADMIN_DATABASE_URL:owner.href,DATABASE_URL:app.href,
  SUPABASE_URL:local.SUPABASE_URL,AUTH_MODE:local.AUTH_MODE,PG_CA_CERT:local.PG_CA_CERT||''})
 stage='running migration'
 const {migrate}=await import('./migration.mjs')
 await migrate({initialPassword:app.password,beforeCommit(){
  if(readFileSync('.env.local','utf8')!==source)throw new Error()
  const tmp='.env.setup-'+randomBytes(12).toString('hex')
  writeFileSync(tmp,updated,{flag:'wx',mode:0o600})
  try{renameSync(tmp,'.env.local')}catch{unlinkSync(tmp);throw new Error()}
 }})
}catch{
 console.error('Setup failed while '+stage+'. Check docs/DEPLOYMENT.md.')
 process.exitCode=1
}
