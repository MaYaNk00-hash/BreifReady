import {NextResponse} from 'next/server'
import {randomUUID} from 'node:crypto'
import {ZodError} from 'zod'
import {execute} from '../../../lib/actions.mjs'
import {AppError} from '../../../lib/errors.mjs'
import {assertOrigin,readJson,clientKey} from '../../../lib/http.mjs'
export const runtime='nodejs'
export const dynamic='force-dynamic'
export async function POST(req){
 const requestId=randomUUID()
 const reply=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store','X-Request-ID':requestId,'X-Content-Type-Options':'nosniff'}})
 try{
  assertOrigin(req)
  const input=await readJson(req),token=req.cookies.get('br_session')?.value
  const result=await execute(input,{token,ip:clientKey(req),requestId})
  const res=reply(result.data)
  const cookie={httpOnly:true,sameSite:'strict',secure:process.env.COOKIE_SECURE==='true',path:'/'}
  if(result.session)res.cookies.set('br_session',result.session.token,{...cookie,maxAge:result.session.maxAge})
  if(result.clear)res.cookies.set('br_session','',{...cookie,maxAge:0})
  return res
 }catch(e){
  if(e instanceof ZodError)return reply({error:'Check required fields and values.',requestId},400)
  if(e instanceof AppError)return reply({error:e.message,requestId},e.status)
  console.error(JSON.stringify({event:'request_failed',requestId,kind:e?.code||e?.name||'Error'}))
  return reply({error:'Request failed. Please retry.',requestId},500)
 }
}
