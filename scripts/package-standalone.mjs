import {cpSync,existsSync,mkdirSync,rmSync} from 'node:fs'
const root='.next/standalone'
if(!existsSync(root+'/server.js'))throw new Error('Standalone server missing')
// Standalone builds can copy development credentials. Load secrets at runtime only.
for(const env of ['.env','.env.local','.env.production','.env.production.local']){
 rmSync(root+'/'+env,{force:true})
}
mkdirSync(root+'/.next',{recursive:true})
cpSync('.next/static',root+'/.next/static',{recursive:true})
cpSync('db',root+'/db',{recursive:true})
if(existsSync('public'))cpSync('public',root+'/public',{recursive:true})
console.log('Standalone assets and database schema packaged.')
