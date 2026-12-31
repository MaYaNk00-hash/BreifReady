import {useEffect,useRef} from 'react'
import {Brand} from './site'
import {Icon,Badge,Field} from './ui'
export function Sidebar({tab,setTab,auth,user,projects,signout,busy}){
 const links=[['dashboard','Dashboard'],['projects','Projects'],['review','Brief reviewer'],['account','Account']]
 return <aside inert={auth} className="sidebar">
  <Brand/>
  <nav aria-label="Main">
   {links.map(([id,label])=>{
    const current=tab===id||(tab==='workspace'&&id==='projects')
    return <button key={id} disabled={busy} className={current?'nav active':'nav'} onClick={()=>setTab(id)} aria-current={current?'page':undefined}>
     <Icon name={id}/><span>{label}</span>{id==='projects'&&<Badge>{projects.length}</Badge>}
    </button>
   })}
  </nav>
  <div className="sidebar-bottom"><a href="/help" target="_blank" rel="noreferrer">Help &amp; support ↗</a>
   <div className="user"><span className="avatar">{user.name.slice(0,1).toUpperCase()}</span><div><strong>{user.name}</strong><small>{user.email}</small></div></div>
   <button className="ghost full" disabled={busy} onClick={signout}>Sign out</button>
  </div>
 </aside>
}
export function AuthDialog({auth,authNotice,resetAuthFeedback,newAccount,setNewAccount,name,setName,email,setEmail,password,setPassword,error,busy,setAuth,authorize,recoveryEnabled,recoveryMode,setRecoveryMode,recoveryToken,setRecoveryToken}){
 const ref=useRef(null)
 useEffect(()=>{if(!auth)return;const previous=document.activeElement;ref.current?.querySelector('input')?.focus();return()=>previous?.focus?.()},[auth])
 useEffect(()=>{
  if(auth&&!busy&&!ref.current?.contains(document.activeElement)){
   ref.current?.querySelector('input')?.focus()
  }
 },[auth,busy,recoveryMode,recoveryToken,newAccount])
 const title=recoveryToken?'Set new password':recoveryMode?'Recover account':newAccount?'Create account':'Sign in'
 function close(){if(busy)return;resetAuthFeedback();setAuth(false);setRecoveryMode(false);setRecoveryToken('')}
 function trap(e){if(e.key==='Escape'){e.preventDefault();close();return}if(e.key!=='Tab')return;const nodes=[...ref.current.querySelectorAll('button:not(:disabled),input:not(:disabled)')];if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus()}}
 return auth&&<div className="modal-backdrop"><form ref={ref} className="modal" role="dialog" aria-modal="true" aria-label={title} onKeyDown={trap} onSubmit={e=>{e.preventDefault();authorize()}}>
 <div className="panel-heading"><h2>{title}</h2><button type="button" className="ghost" aria-label="Close dialog" disabled={busy} onClick={close}>×</button></div>
 {newAccount&&!recoveryToken&&!recoveryMode&&<Field label="Name" required value={name} onChange={setName} autoComplete="name"/>}
 {!recoveryToken&&<Field type="email" label="Email" value={email} onChange={setEmail} required autoComplete="email"/>}
 {!recoveryMode&&<Field type="password" label="Password (8+ characters)" value={password} onChange={setPassword} minLength={8} required autoComplete={newAccount||recoveryToken?'new-password':'current-password'}/>}
 {authNotice&&<p role="status">{authNotice}</p>}
 {error&&<p role="alert" className="alert">{error}</p>}
 <button type="submit" className="primary full" disabled={busy}>{recoveryToken?'Update password':recoveryMode?'Send recovery email':title}</button>
 {!recoveryToken&&(recoveryMode?<button type="button" className="ghost full" disabled={busy} onClick={()=>{resetAuthFeedback();setRecoveryMode(false)}}>Back to sign in</button>:<>
 <button type="button" className="ghost full" disabled={busy} onClick={()=>{resetAuthFeedback();setNewAccount(!newAccount)}}>{newAccount?'Already have an account? Sign in':'Need an account? Register'}</button>
 {recoveryEnabled&&!newAccount&&<button type="button" className="ghost full" disabled={busy} onClick={()=>{resetAuthFeedback();setRecoveryMode(true)}}>Forgot password?</button>}
 </>)}</form></div>
}
