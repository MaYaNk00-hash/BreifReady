import {AppError,fail} from './errors.mjs'
export function assertOrigin(req,configuredOrigin=process.env.APP_ORIGIN){
 const origin=req.headers.get('origin'),site=req.headers.get('sec-fetch-site')
 if(site==='cross-site')fail('Invalid origin.',403)
 if(origin){
  let expected
  try{expected=configuredOrigin?new URL(configuredOrigin).origin:new URL(req.url).origin;if(new URL(origin).origin!==expected)fail('Invalid origin.',403)}
  catch(e){if(e instanceof AppError)throw e;fail('Invalid origin.',403)}
 }
}
export async function readJson(req,max=262144){
 const content=req.headers.get('content-type')||''
 if(!/^application\/json(?:;|$)/i.test(content))fail('Use application/json.',415)
 const length=Number(req.headers.get('content-length')||0);if(length>max)fail('Request too large.',413)
 if(!req.body)fail('Invalid JSON.')
 const reader=req.body.getReader(),chunks=[];let count=0
 try{for(;;){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>max){await reader.cancel();fail('Request too large.',413)}chunks.push(Buffer.from(value))}}
 finally{reader.releaseLock()}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))}catch{fail('Invalid JSON.')}
}
export function clientKey(req){
 // Only enable this if ingress strips arbitrary client-supplied forwarding headers.
 if(process.env.TRUST_PROXY==='true'){const key=req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')?.split(',')[0].trim();if(key&&/^[\da-f:.]{1,60}$/i.test(key))return key}
 return 'shared'
}
