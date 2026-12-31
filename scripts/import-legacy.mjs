import {DatabaseSync} from 'node:sqlite'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {openStore} from '../lib/store.mjs'
const args=process.argv.slice(2)
if(args.length!==2)throw new Error('Usage: node scripts/import-legacy.mjs OLD_SQLITE NEW_SQLITE')
const [source,target]=args.map(x=>resolve(x))
if(!existsSync(source)||existsSync(target)||source===target)throw new Error('Source must exist and target must be a new SQLite file.')
const old=new DatabaseSync(source,{readOnly:true});let state
try{state=JSON.parse(old.prepare('SELECT value FROM state WHERE id=1').get().value)}finally{old.close()}
if(!Array.isArray(state.users)||!Array.isArray(state.projects))throw new Error('Unrecognized legacy schema')
const store=openStore({url:'',path:target})
try{await store.transaction(async tx=>{
 for(const u of state.users){if(!u.id||!u.email||!u.salt||!u.passwordHash)throw new Error('Invalid legacy user')
  await tx.run('INSERT INTO br_accounts(id,email,name,auth_source,salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?)',u.id,u.email,u.name||u.email.split('@')[0],'local',u.salt,u.passwordHash,new Date().toISOString())}
 for(const p of state.projects){await tx.context(p.freelancer);delete p.invite;await tx.insertProject(p)}
});console.log('Imported '+state.users.length+' accounts and '+state.projects.length+' projects. Old sessions and invitations intentionally revoked. Source unchanged.')}
finally{await store.close()}
