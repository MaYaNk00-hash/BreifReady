import {useState} from 'react'
import {Icon} from '../components/ui'
import {money} from '../services.mjs'

function day(offset=0){
 const d=new Date()
 d.setDate(d.getDate()+offset)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
const shortDate=value=>new Date(value+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'})
const accepted=p=>p.milestones.filter(m=>m.status==='accepted').length
export const label=p=>p.closed?'Closed':p.active?'Active':p.pending?'Proposed':'Draft'
const eventNames={'Version approve':'Version approved','Version reject':'Version rejected','Milestone submit':'Milestone submitted','Milestone accept':'Milestone accepted','Milestone correct':'Corrections requested','Termination approve':'Termination approved','Termination reject':'Termination rejected','Milestone proposeCancellation':'Cancellation requested','Milestone acceptCancellation':'Milestone cancelled','Milestone rejectCancellation':'Cancellation declined'}

function nextAction(p){
 if(p.closed)return ['View project history','activity']
 if(p.pending==='review')return [p.pendingKind==='change'?'Review scope change':'Review agreement','agreement']
 if(p.noticeReview)return ['Review notice','delivery']
 if(p.milestones.some(m=>m.cancellation==='review'))return ['Review cancellation','delivery']
 if(p.role==='client'&&p.milestones.some(m=>!m.cancellation&&m.status==='review'))return ['Review delivery','delivery']
 if(p.role==='freelancer'&&p.milestones.some(m=>!m.cancellation&&m.status==='correction'))return ['Revise delivery','delivery']
 if(!p.joined)return ['Invite client','overview']
 if(p.pending)return ['Awaiting approval','agreement']
 if(!p.active)return [p.role==='client'?'Clarify scope':'Draft agreement',p.role==='client'?'clarify':'agreement']
 if(!p.milestones.length)return [p.role==='client'?'View delivery':'Plan delivery','delivery']
 if(p.readyForHandover)return ['Review handover','delivery']
 return ['Track delivery','delivery']
}

export function Portfolio({projects,user,open,busy,newReview,allProjects,refresh}){
 const [filter,setFilter]=useState('All')
 const [role,setRole]=useState('all')
 const data=projects.filter(p=>role==='all'||p.role===role)
 const client=data.length>0&&data.every(p=>p.role==='client')
 const current=data.filter(p=>!p.closed)
 const milestones=current.flatMap(p=>p.milestones)
 const done=milestones.filter(m=>m.status==='accepted').length
 const review=milestones.filter(m=>m.status==='review').length
 const handover=p=>p.role==='client'&&p.readyForHandover
 const decisions=current.filter(p=>handover(p)||p.noticeReview||p.pending==='review'||p.milestones.some(m=>m.cancellation==='review'||(!m.cancellation&&p.role==='client'&&m.status==='review')))
 const schedules=current.flatMap(p=>[
  ...p.milestones.filter(m=>m.due&&m.status!=='accepted').map(m=>({p,title:m.title,date:m.due,stage:'delivery'})),
  ...(p.deadline?[{p,title:'Project deadline',date:p.deadline,stage:'agreement'}]:[])
 ]).sort((a,b)=>a.date.localeCompare(b.date))
 const today=day()
 const due=schedules.filter(s=>s.date<=day(6))
 const groups={'All':data,'Active':current.filter(p=>p.active),'Decisions':decisions,'Due':current.filter(p=>due.some(s=>s.p===p))}
 const visible=groups[filter]
 const recent=[...data].sort((a,b)=>b.latest.at.localeCompare(a.latest.at))
 const stats=[['All','Total projects',data.filter(p=>p.closed).length+' closed'],['Active','Active projects',current.filter(p=>!p.active).length+' without an agreement'],['Decisions','Your decisions','Projects awaiting your review'],['Due','Due soon or overdue','Next 7 days and earlier']]
 return <div className="view portfolio">
  <div className="portfolio-head">
   <div><div className="dateline">{new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div>
    <h1>{client?'Client dashboard':'Welcome back, '+user.name.split(' ')[0]+'.'}</h1>
    {client&&<p>Review proposals and accept deliveries for your projects.</p>}
   </div>
   <div className="row wrap">
    {new Set(projects.map(p=>p.role)).size>1&&<select aria-label="Filter dashboard by role" value={role} onChange={e=>{setRole(e.target.value);setFilter('All')}}>
     <option value="all">All projects</option><option value="client">As client</option><option value="freelancer">As freelancer</option>
    </select>}
    <button className="ghost" disabled={busy} onClick={refresh}>Refresh</button>
    <button className="primary" disabled={busy} onClick={client?allProjects:newReview}>{client?'View projects':'Start a brief review'} <Icon name="arrow" size={16}/></button>
   </div>
  </div>
  {!data.length?<section className="panel empty">
   <h3>No projects yet</h3>
   <p>Start a brief review to create your first project. If you are a client, open the invitation link from your freelancer.</p>
  </section>:<>
  <div className="summary-strip panel" role="group" aria-label="Filter projects">
   {stats.map(([key,title,note])=><button key={key} aria-pressed={filter===key} onClick={()=>setFilter(key===filter?'All':key)}>
    <span>{title}</span><strong>{groups[key].length}</strong><small>{note}</small>
   </button>)}
  </div>
  <div className="portfolio-grid">
   <section className="panel ledger">
    <div className="panel-bar"><h2>Projects <span>{visible.length}</span></h2>
     {filter!=='All'?<button className="plain-action" onClick={()=>setFilter('All')}>Clear filter</button>:user&&<button className="plain-action" onClick={allProjects}>All projects <Icon name="arrow" size={14}/></button>}
    </div>
    <div className="ledger-list">
     <div className="ledger-line ledger-head"><span>Project / next step</span><span>Status</span><span>Milestones</span><span>Agreed price</span></div>
     {visible.map(p=>{
      const [action,stage]=nextAction(p)
      const total=p.milestones.length,n=accepted(p)
      return <div key={p.id}>
       <button className="ledger-line project-entry"  disabled={busy} onClick={()=>open(p.id,stage)}>
        <span className="entry-name"><b aria-hidden="true">{p.title.split(/ +/).slice(0,2).map(t=>t[0]).join('').toUpperCase()}</b><span><strong>{p.title}</strong><small>{p.role==='client'?'Client · ':''}{action}</small></span></span>
        <span className={'state '+label(p)}>{label(p)}</span>
        <span className="completion">{total?<><span>{n} / {total}</span><progress value={n} max={total} aria-label="Accepted milestones"/></>:<small>Unplanned</small>}</span>
        <span className="amount">{p.priceMinor==null?'Not agreed':money(p.priceMinor,p.currency)}</span>
       </button>
      </div>
     })}
     {!visible.length&&<div className="empty"><h3>No projects match this filter</h3><p>Select Total projects to see the full list.</p></div>}
    </div>
   </section>
   <section className="panel calendar">
    <div className="panel-bar"><h2>Deadlines</h2><span>{schedules.length+' scheduled'}</span></div>
    <div className="agenda-list">{schedules.map(({p,date,title,stage},i)=><button key={i} disabled={busy} className="agenda-item" onClick={()=>open(p.id,stage)}>
     <time className={date<today?'late':''} dateTime={date}>{shortDate(date)}</time>
     <span><strong>{title}</strong><small>{p.title}{date<today?' / Overdue':''}</small></span>
    </button>)}
    </div>{!schedules.length&&<p className="quiet">No outstanding dates. Approved deadlines and scheduled milestones appear here.</p>}
   </section>
   <section className="panel updates">
    <div className="panel-bar"><h2>Latest project updates</h2></div>
    {recent.slice(0,5).map(p=><button key={p.id} disabled={busy} onClick={()=>open(p.id,'activity')}><strong>{p.title}</strong><span>{eventNames[p.latest.action]||p.latest.action}</span><time>{new Date(p.latest.at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}</time></button>)}
   </section>
   <section className="panel delivery-summary">
    <div className="panel-bar"><h2>Open project milestones</h2></div>
    <div className="ring-layout">
     <div className="ring" style={{'--accepted':100*done/(milestones.length||1)+'%','--submitted':100*(done+review)/(milestones.length||1)+'%'}}><strong>{milestones.length}</strong></div>
     <dl>{[['Accepted',done],['In review',review],['To deliver',milestones.length-done-review]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </div>
   </section>
  </div>
  </>}
 </div>
}
