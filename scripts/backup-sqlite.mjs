import {DatabaseSync,backup} from 'node:sqlite'
import {existsSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
const [source,target]=process.argv.slice(2).map(p=>resolve(p))
if(!source||!target||!existsSync(source)||existsSync(target)||source===target)throw new Error('Usage: node scripts/backup-sqlite.mjs EXISTING_DB NEW_BACKUP_DB')
mkdirSync(dirname(target),{recursive:true})
const db=new DatabaseSync(source,{readOnly:true})
try{await backup(db,target);const copy=new DatabaseSync(target,{readOnly:true});try{const integrity=copy.prepare('PRAGMA integrity_check').get();if(Object.values(integrity)[0]!=='ok')throw new Error('Backup integrity check failed');console.log('Backup integrity verified.') }finally{copy.close()}}finally{db.close()}
