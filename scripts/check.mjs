import {spawnSync} from 'node:child_process'
function gate(label,file,args,env={}){console.log('\n=== '+label+' ===');const r=spawnSync(file,args,{stdio:'inherit',env:{...process.env,...env}});if(r.status!==0)throw new Error('Gate failed: '+label)}
const npm=process.env.npm_execpath
if(!npm)throw new Error('Invoke through npm run test:all')
gate('Unit and contract tests',process.execPath,[npm,'test'])
gate('Standalone production build',process.execPath,[npm,'run','build'])
gate('Provider HTTP contract workflow',process.execPath,['test/provider-http.mjs'])
gate('SQLite HTTP / restart / security',process.execPath,['test/system.mjs'])
gate('PostgreSQL HTTP / RLS / restart / security',process.execPath,['test/postgres.mjs'])
console.log('ALL REQUIRED GATES PASSED. Browser checks run when RUN_BROWSER=1.')
