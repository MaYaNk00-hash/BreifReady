import {config,localAuth,providerSession} from './store.mjs'
import {fail} from './errors.mjs'
async function providerFailure(response,action){
 // Only expose allowlisted guidance. Provider messages can contain personal data.
 const body=await response.json().catch(()=>null)
 const code=body?.error_code||body?.code
 if(response.status>=500)fail('Authentication service unavailable. Try again later.',503)
 if(code==='over_email_send_rate_limit'||code==='over_request_rate_limit'||response.status===429)
  fail('Too many requests. Wait before trying again or check your inbox for an earlier email.',429)
 if(code==='weak_password')fail('Choose a stronger password with uppercase and lowercase letters, numbers and symbols.',400)
 if(code==='same_password')fail('Choose a different password from your current one.',400)
 if(action==='signup'){
  if(code==='email_address_not_authorized')fail('Email delivery is restricted. The site administrator needs to configure an email provider for signups.',503)
  if(code==='email_address_invalid')fail('Enter a valid email address that can receive verification messages.',400)
  if(code==='signup_disabled'||code==='email_provider_disabled')fail('Email registration is disabled. Contact support.',503)
  if(code==='user_already_exists'||code==='email_exists')return {verificationRequired:true}
  fail('Registration failed. Check your email address and password, or try again later.',400)
 }
 if(action==='reset')fail('Password update failed. Request a new recovery link.',400)
 if(code==='email_not_confirmed')fail('Confirm your email using the link in your inbox before signing in.',401)
 fail('Invalid email or password. If you have not registered here, create an account first.',401)
}
export async function supabaseIdentity(action,b,{fetcher=fetch,url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY}={}){
 const base=new URL(url)
 if(base.protocol!=='https:'&&!(base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname)))throw new Error('Supabase endpoint must use HTTPS.')
 const headers={apikey:key,'Content-Type':'application/json'}
 const options={method:'POST',redirect:'error',headers,signal:AbortSignal.timeout(10000),body:JSON.stringify({email:b.email,password:b.password,...(action==='signup'?{data:{name:b.name||b.email.split('@')[0]}}:{})})}
 let r
 const signupPath='signup'+(process.env.APP_ORIGIN?'?redirect_to='+encodeURIComponent(new URL('/',process.env.APP_ORIGIN).href):'')
 try{r=await fetcher(base.origin+'/auth/v1/'+(action==='signup'?signupPath:'token?grant_type=password'),options)}catch{fail('Sign-in service unavailable. Try again.',503)}
 if(!r.ok)return providerFailure(r,action)
 const data=await r.json()
 if(action==='signup'&&!data.access_token)return {verificationRequired:true}
 if(typeof data.access_token!=='string')fail('Authentication failed.',401)
 try{r=await fetcher(base.origin+'/auth/v1/user',{headers:{...headers,Authorization:'Bearer '+data.access_token},signal:AbortSignal.timeout(10000)})}catch{fail('Sign-in service unavailable. Try again.',503)}
 if(!r.ok)fail('Could not verify account.',401)
 const user=await r.json()
 if(typeof user.id!=='string'||typeof user.email!=='string'||!user.email_confirmed_at)fail('Verify your email before signing in.',401)
 return {id:user.id,email:user.email.toLowerCase(),name:String(user.user_metadata?.name||user.email.split('@')[0]).slice(0,100),ttl:Math.max(1000,Math.min(Number(data.expires_in)||3600,3600)*1000)}
}
export async function authenticate(action,b,oldToken){
 if(config().authMode==='local')return localAuth(action,b,oldToken)
 const identity=await supabaseIdentity(action,b)
 if(identity.verificationRequired)return identity
 return providerSession(identity,oldToken)
}
export async function recoverProvider(email,{fetcher=fetch,url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY,origin=process.env.APP_ORIGIN}={}){
 const base=new URL(url)
 if(base.protocol!=='https:'&&!(base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname)))throw new Error('Supabase endpoint must use HTTPS.')
 const redirect=new URL('/',origin).href
 let r;try{r=await fetcher(base.origin+'/auth/v1/recover?redirect_to='+encodeURIComponent(redirect),{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email}),signal:AbortSignal.timeout(10000)})}catch{fail('Recovery service unavailable.',503)}
 if(r.status>=500)fail('Recovery service unavailable.',503)
 // Return same answer for registered/unregistered email. Provider controls delivery/rate limits.
 return {ok:true}
}
export async function resetProvider(accessToken,password,{fetcher=fetch,url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY}={}){
 const base=new URL(url)
 if(base.protocol!=='https:'&&!(base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname)))throw new Error('Supabase endpoint must use HTTPS.')
 const headers={apikey:key,'Content-Type':'application/json',Authorization:'Bearer '+accessToken}
 let r;try{r=await fetcher(base.origin+'/auth/v1/user',{headers,signal:AbortSignal.timeout(10000)})}catch{fail('Recovery service unavailable.',503)}
 if(!r.ok)fail('Recovery link is invalid or expired.',401)
 const identity=await r.json();if(typeof identity.id!=='string')fail('Recovery link is invalid or expired.',401)
 try{r=await fetcher(base.origin+'/auth/v1/user',{method:'PUT',headers,body:JSON.stringify({password}),signal:AbortSignal.timeout(10000)})}catch{fail('Recovery service unavailable.',503)}
 if(!r.ok)return providerFailure(r,'reset')
 return identity.id
}
