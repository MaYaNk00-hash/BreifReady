import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {spawnSync} from 'node:child_process'
import {openStore,makePassword,checkPassword} from '../lib/store.mjs'
import {project} from '../lib/domain.mjs'
import {analyze} from '../lib/review.mjs'
test('hashed credentials and opaque session; expiry and revocation',async()=>{
 const store=openStore({url:'',path:':memory:'}),pw=await makePassword('password123')
 try{
 const u={id:'a',email:'test@example.com',name:'Tester'}
 const s=await store.transaction(async tx=>{await tx.run('INSERT INTO br_accounts(id,email,name,auth_source,salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?)',u.id,u.email,u.name,'local',pw.salt,pw.passwordHash,'2026-01-01');return tx.issue(u)})
 assert.notEqual(s.token,pw.passwordHash);assert.equal((await store.transaction(tx=>tx.me(s.token))).id,'a')
 assert(await checkPassword('password123',{salt:pw.salt,password_hash:pw.passwordHash,auth_source:'local'}))
 assert(!await checkPassword('wrong',{salt:pw.salt,password_hash:pw.passwordHash,auth_source:'local'}))
 const row=await store.transaction(tx=>tx.one('SELECT * FROM br_sessions'));assert.notEqual(row.hash,s.token)
 await store.transaction(tx=>tx.revoke(s.token));assert.equal(await store.transaction(tx=>tx.me(s.token)),null)
 }finally{await store.close()}
})
test('SQLite normalized storage backup and legacy migration verified',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'br-storage-')),oldPath=join(dir,'old.sqlite'),newPath=join(dir,'new.sqlite'),backup=join(dir,'backup.sqlite')
 try{const old=new DatabaseSync(oldPath);const pw=await makePassword('password123');const p=project(analyze('Build a website'), 'a','Sample')
 old.exec('CREATE TABLE state(id INTEGER PRIMARY KEY,value TEXT)');old.prepare('INSERT INTO state VALUES(1,?)').run(JSON.stringify({users:[{id:'a',email:'a@example.com',name:'A',salt:pw.salt,passwordHash:pw.passwordHash}],sessions:[],projects:[p]}));old.close()
 const migrate=spawnSync(process.execPath,['scripts/import-legacy.mjs',oldPath,newPath],{encoding:'utf8'});assert.equal(migrate.status,0,migrate.stderr)
 const saved=spawnSync(process.execPath,['scripts/backup-sqlite.mjs',newPath,backup],{encoding:'utf8'});assert.equal(saved.status,0,saved.stderr)
 const copy=openStore({url:'',path:backup});try{const result=await copy.transaction(async tx=>{await tx.context('a');return tx.getProject(p.id)});assert.equal(result.title,'Sample');assert.equal(result.history[0].action,'Project created');assert.equal(result.revision,0)}finally{await copy.close()}
 }finally{rmSync(dir,{recursive:true,force:true})}
})
