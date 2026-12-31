import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
const env={...process.env,HOSTNAME:process.env.BR_HOST||"127.0.0.1"}
if(!env.DATABASE_URL)env.BRIEFREADY_DB=resolve(env.BRIEFREADY_DB||'data/briefready-v1.sqlite')
// Keep SQLite outside .next: production builds replace .next/standalone.
const p=spawn(process.execPath,['.next/standalone/server.js'],{env,stdio:'inherit'})
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>p.kill(signal))
p.on('exit',(code)=>process.exitCode=code??1)
