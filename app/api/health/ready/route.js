import {NextResponse} from 'next/server'
import {rlsCheck} from '../../../../lib/postgres.mjs'
import {store,databaseKind} from '../../../../lib/store.mjs'
export const runtime='nodejs';export const dynamic='force-dynamic'
export async function GET(){
 const headers={'Cache-Control':'no-store'}
 try{
  await store().transaction(async tx=>{
   if(!await tx.one('SELECT version FROM br_schema_version WHERE version=1'))throw new Error('schema')
   if(databaseKind()==='postgres'&&(await tx.one(rlsCheck)).secured!==6)throw new Error('RLS')
  })
  return NextResponse.json({status:'ready',schema:1},{headers})
 }catch{return NextResponse.json({status:'not_ready'},{status:503,headers})}
}
