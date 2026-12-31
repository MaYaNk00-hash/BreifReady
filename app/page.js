'use client'
import {useState,useEffect,useRef} from 'react'
import {Landing,SiteHeader,SiteFooter} from './components/site'
import {initialTerms,api,renderBrief,renderChecklist,renderQuestions,sourceCandidate} from './services.mjs'
import {Badge} from './components/ui'
import {Sidebar,AuthDialog} from './components/shell'
import {ReviewScreen} from './features/review'
import {Portfolio} from './features/portfolio'
import {Account,ProjectDirectory} from './features/projects'
import {WorkspaceScreen} from './features/workspace'
export default function Home(){
 const [user,setUser]=useState(null),[projects,setProjects]=useState([]),[tab,setTab]=useState('dashboard'),[stage,setStage]=useState('overview'),[source,setSource]=useState(''),[review,setReview]=useState(null)
 const [brief,setBrief]=useState(''),[check,setCheck]=useState(''),[qs,setQs]=useState(''),[filter,setFilter]=useState('All'),[selected,setSelected]=useState(null),[useAI,setUseAI]=useState(false)
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState(''),[auth,setAuth]=useState(false),[newAccount,setNewAccount]=useState(true),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState('')
 const [project,setProject]=useState(null),[ptitle,setPtitle]=useState(''),[joinInfo,setJoinInfo]=useState(null),[terms,setTerms]=useState(initialTerms),[inviteUrl,setInviteUrl]=useState('')
 const [resolutionIds,setResolutionIds]=useState([]),[backupDraft,setBackupDraft]=useState(null),[aiRequiresSignIn,setAiRequiresSignIn]=useState(false),[aiConfigured,setAiConfigured]=useState(false),[supportEmail,setSupportEmail]=useState(null)
 const [answers,setAnswers]=useState({}),[request,setRequest]=useState(''),[hours,setHours]=useState(''),[rate,setRate]=useState(''),[date,setDate]=useState(''),[classification,setClassification]=useState('needs review'),[impact,setImpact]=useState(null)
 const [milTitle,setMilTitle]=useState(''),[milDue,setMilDue]=useState(''),[reason,setReason]=useState(''),[noticeDate,setNoticeDate]=useState(''),[obligations,setObligations]=useState('')
 const [sessionCount,setSessionCount]=useState(null),[listState,setListState]=useState('loading')
 const [ready,setReady]=useState(false)
 const inFlight=useRef(false),toastTimer=useRef(null)
 const [authNotice,setAuthNotice]=useState('')
 const [recoveryEnabled,setRecoveryEnabled]=useState(false),[recoveryMode,setRecoveryMode]=useState(false),[recoveryToken,setRecoveryToken]=useState('')
 function flash(t){clearTimeout(toastTimer.current);setToast(t);toastTimer.current=setTimeout(()=>setToast(''),3500)}
 async function run(fn){if(inFlight.current)return false;inFlight.current=true;setBusy(true);setError('');try{await fn();return true}catch(e){setError([403,404].includes(e.status)?'Access unavailable. Check the account and project invitation. '+e.message:e.message);if(user&&e.status===401){clearPrivate();setNewAccount(false);setAuth(true)}
 else if(user&&[403,404].includes(e.status)&&project){setProject(null);resetProjectDrafts();setBackupDraft(null);setTab('dashboard');setProjects([]);setListState('error')}return false}finally{inFlight.current=false;setBusy(false)}}
 async function list(){
  setListState('loading')
  try{
   const d=await api('list')
   setProjects(d.projects);setSessionCount(d.sessionCount);setUser(previous=>previous?{...previous,auth_source:d.authSource}:previous);setListState('ready')
  }catch(e){setListState('error');throw e}
 }
 function clearPrivate(){setListState('loading');setSessionCount(null);setPtitle('');setEmail('');setName('');setPassword('');setFilter('All');setUser(null);setProjects([]);setProject(null);setTab('dashboard');setStage('overview');setSource('');setReview(null);setBrief('');setCheck('');setQs('');setSelected(null);setTerms(initialTerms);setResolutionIds([]);setBackupDraft(null);setJoinInfo(null);setUseAI(false);resetProjectDrafts()}
 function resetProjectDrafts(){setInviteUrl('');setImpact(null);setAnswers({});setRequest('');setHours('');setRate('');setDate('');setClassification('needs review');setMilTitle('');setMilDue('');setReason('');setNoticeDate('');setObligations('')}
 function projectTerms(p){const v=p.versions.find(v=>v.id===(p.pendingVersion||p.activeVersion));return v?{...v.terms}:{...initialTerms,title:p.title,scope:p.review.records.filter(r=>r.status==='Confirmed'&&(r.modality==='excluded'||['Feature','Deliverable','Integration','Policy','Acceptance'].includes(r.category))).map(r=>(r.modality==='excluded'?'EXCLUDED: ':'')+r.description).join('\n')}}
 function load(p){setProject(p);const v=p.versions.find(v=>v.id===(p.pendingVersion||p.activeVersion));setTerms(projectTerms(p));setResolutionIds(v?.resolutions?.map(r=>r.id)||[]);setTab('workspace')}
 useEffect(()=>{const fragment=new URLSearchParams(window.location.hash.slice(1));if(fragment.get('error')||fragment.get('error_code')){
  window.history.replaceState({},'',window.location.pathname+window.location.search)
  showAuth()
  setAuthNotice('This email link is invalid or expired. Request a new link and try again.')
 }else if(fragment.get('type')==='signup'&&fragment.get('access_token')){
  window.history.replaceState({},'',window.location.pathname+window.location.search)
  showAuth()
  setAuthNotice('Email confirmed. Sign in to open your dashboard.')
 }else if(fragment.get('type')==='recovery'&&fragment.get('access_token')){setRecoveryToken(fragment.get('access_token'));setAuth(true);setNewAccount(false);window.history.replaceState({},'',window.location.pathname+window.location.search)}api('capabilities').then(d=>{setRecoveryEnabled(d.recovery);setAiRequiresSignIn(d.aiRequiresSignIn);setAiConfigured(d.aiConfigured);setSupportEmail(d.supportEmail)}).catch(()=>{});const q=new URLSearchParams(window.location.search),inv=fragment.get('invite')?fragment:q;if(inv.get('invite')&&inv.get('project')){setJoinInfo({projectId:inv.get('project'),token:inv.get('invite')});window.history.replaceState({},'',window.location.pathname)};run(async()=>{const d=await api('me');setUser(d.user);if(d.user)await list()
 else if(q.get('auth')==='login'&&!fragment.get('access_token')){showAuth();window.history.replaceState({},'',window.location.pathname)}}).finally(()=>setReady(true))},[])
 useEffect(()=>{window.scrollTo({top:0,behavior:'instant'})},[tab,stage])
 function resetAuthFeedback(){setError('');setAuthNotice('');setPassword('')}
 async function authorize(){
  setAuthNotice('')
  await run(async()=>{
   if(recoveryToken){
    await api('resetPassword',{recoveryToken,password})
    setRecoveryToken('');clearPrivate();setNewAccount(false)
    setAuthNotice('Password updated. Sign in with your new password.')
    return
   }
   if(recoveryMode){
    await api('forgotPassword',{email:email.trim()})
    setRecoveryMode(false)
    setAuthNotice('If your account exists, check your inbox and spam folder for the recovery link.')
    return
   }
   const a=await api(newAccount?'signup':'login',{email:email.trim(),password,...(newAccount?{name:name.trim()}:{})})
   setPassword('');setNewAccount(false)
   if(a.verificationRequired){
    setAuthNotice('Check your inbox and spam folder for a confirmation link. If you already have an account, sign in.')
    return
   }
   setUser(a.user);setTab('dashboard');setAuth(false);await list();flash('Signed in')
  })
 }
 async function signout(){await run(async()=>{await api('logout');clearPrivate();flash('Signed out')})}
 function addCandidate(quote,category,question){try{const next=sourceCandidate(review,quote,category,question);setReview(next);setQs(q=>q+'\n- '+next.records.at(-1).question);setBrief(b=>b+'\n- '+category+': proposed detail — '+quote);setError('');flash('Source-backed candidate added; not confirmed');return true}catch(e){setError(e.message);return false}}
 async function examine(){setUseAI(false);await run(async()=>{const r=await api('analyze',{source,useAI});setReview(r);setBrief(renderBrief(r));setCheck(renderChecklist(r));setQs(renderQuestions(r));setSelected(null);setFilter('All');flash(useAI&&r.mode==='rules'?'Gemini unavailable. Showing rule-based results.':'Review generated')})}
 async function copy(t){try{await navigator.clipboard.writeText(t);flash('Copied')}catch{flash('Select and copy the text manually')}}
 async function createProject(){if(review?.source!==source){setError('Analyze the latest request before creating a project.');return}if(!user){setAuth(true);return}if(!review){setError('Analyze a request first.');return}await run(async()=>{const d=await api('create',{title:ptitle,review:{...review,records:review.records.filter(r=>r.id.startsWith('M')||r.reason==='AI suggestion requires human verification')},draftArtifacts:{brief,checklist:check,questions:qs}});setBackupDraft(null);load(d.project);setStage('overview');resetProjectDrafts();await list();flash('Private project created')})}
 async function open(id,target){await run(async()=>{const d=await api('get',{projectId:id});const changed=id!==project?.id;if(!changed){if(JSON.stringify(terms)!==JSON.stringify(projectTerms(project)))setBackupDraft({terms,resolutionIds})}else setBackupDraft(null);load(d.project);setImpact(null);if(changed)resetProjectDrafts();if(target||changed)setStage(target||'overview')})}
 async function mutate(action,payload={},reloadTerms=false){return await run(async()=>{const d=await api(action,{projectId:project.id,expectedRevision:project.revision,...payload});if(d.project){if(reloadTerms)load(d.project);else setProject(d.project)}if(action==='revokeInvite')setInviteUrl('');if(d.inviteToken){const url=window.location.origin+'/#project='+project.id+'&invite='+d.inviteToken;setInviteUrl(url);flash('Invite created')}else flash('Saved');if(['close','approve','terminate'].includes(action))await list().catch(()=>flash('Saved; refresh project directory to update status'))})}
 function downloadJson(d,name){const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 async function exportAccount(){await run(async()=>{downloadJson(await api('accountExport'),'briefready-account.json');flash('Account summary exported')})}
 async function revokeAll(){if(!window.confirm('Sign out all BriefReady sessions, including this device?'))return;await run(async()=>{await api('revokeAllSessions');clearPrivate();flash('All BriefReady sessions signed out')})}
 async function exportProject(){await run(async()=>{const d=await api('export',{projectId:project.id});const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='briefready-'+project.id.slice(0,8)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);flash('Project snapshot exported')})}
 async function join(){if(!user){setAuth(true);return}await run(async()=>{const d=await api('join',joinInfo);setJoinInfo(null);window.history.replaceState({},'',window.location.pathname);setBackupDraft(null);load(d.project);setStage('overview');resetProjectDrafts();await list();flash('Joined project')})}
 const active=project?.versions.find(v=>v.id===project.activeVersion),pending=project?.versions.find(v=>v.id===project.pendingVersion)
 const controls=project?.role==='freelancer'
 const go=(screen)=>{if(inFlight.current||(!user&&screen!=='dashboard'))return;setTab(screen);setError('');if(user&&['dashboard','projects','account'].includes(screen))run(list)}
 const titles={dashboard:'Dashboard',account:'Account settings',review:'Brief reviewer',projects:'Your projects',workspace:project?.title||'Project workspace'}
 function showAuth(register=false){resetAuthFeedback();setRecoveryMode(false);setNewAccount(register);setAuth(true)}
 if(!ready)return <div className="site"><SiteHeader/><main><div className="busy-line" role="status">Checking session…</div><Landing showAuth={showAuth}/></main><SiteFooter/></div>
 return <div className={user?"app":"site"}>
 {user?<Sidebar {...{tab,setTab:go,auth,user,projects,signout,busy}}/>:<div inert={auth}><SiteHeader showAuth={showAuth}/></div>}
 <main inert={auth}>{busy&&!auth&&<div className="busy-line" role="status">Updating workspace…</div>}{user&&tab!=='dashboard'&&<header><div><span className="crumb">BriefReady / {tab==='workspace'?'Projects / '+(project?.title||'Workspace'):tab.charAt(0).toUpperCase()+tab.slice(1)}</span><h1>{titles[tab]}</h1></div><Badge type="confirmed">{tab==='workspace'?project.role:'Private workspace'}</Badge></header>}
 {error&&!auth&&<div role="alert" className="alert">{error}<button aria-label="Dismiss error" onClick={()=>setError('')}>×</button></div>}{toast&&<div className="toast" role="status">{toast}</div>}
 {joinInfo&&<div className="notice"><div><strong>Client invitation</strong><p>{user?'Accept to join this project as the client.':'Sign in or create an account to join this project.'}</p></div><button className="primary" disabled={busy} onClick={join}>Accept invitation</button></div>}
 {!user?<Landing showAuth={showAuth}/>:['dashboard','projects','account'].includes(tab)&&listState!=='ready'?
  <div className="panel empty">{listState==='error'?<><h2>Workspace unavailable</h2><button className="ghost" onClick={()=>run(list)}>Retry</button></>:<p role="status">Loading projects…</p>}</div>:
  tab==='dashboard'?<Portfolio {...{projects,user,open,busy}} newReview={()=>go('review')} allProjects={()=>go('projects')} refresh={()=>run(list)}/>:
  tab==='account'?<Account {...{user,sessionCount,exportAccount,revokeAll,supportEmail,busy}}/>:
  tab==='projects'?<ProjectDirectory {...{projects,open,busy}} newReview={()=>go('review')}/>:null}
 {tab==='review'&&user&&<ReviewScreen {...{source,setSource,review,brief,setBrief,check,setCheck,qs,setQs,filter,setFilter,selected,setSelected,useAI,setUseAI,busy,examine,copy,ptitle,setPtitle,createProject,addCandidate,aiRequiresSignIn,aiConfigured,user}}/>}
 {tab==='workspace'&&user&&project&&<WorkspaceScreen {...{project,user,active,pending,controls,stage,setStage,busy,mutate,inviteUrl,copy,setTerms,terms,resolutionIds,setResolutionIds,backupDraft,setBackupDraft,answers,setAnswers,flash,request,setRequest,hours,setHours,rate,setRate,date,setDate,classification,setClassification,impact,setImpact,run,milTitle,setMilTitle,milDue,setMilDue,reason,setReason,noticeDate,setNoticeDate,obligations,setObligations}} exportProject={exportProject} refresh={()=>open(project.id)} back={()=>go('projects')}/>}
 </main>{!user&&<div inert={auth}><SiteFooter/></div>}<AuthDialog {...{auth,authNotice,resetAuthFeedback,newAccount,setNewAccount,name,setName,email,setEmail,password,setPassword,error,busy,setAuth,authorize,recoveryEnabled,recoveryMode,setRecoveryMode,recoveryToken,setRecoveryToken}}/>
 </div>
}
