import {useState} from 'react'
import {money} from '../services.mjs'
import {label} from './portfolio'

export function Account({user,sessionCount,exportAccount,revokeAll,supportEmail,busy}){
 return <div className="view settings">
  <section><h2>Profile</h2><dl>
   <div><dt>Name</dt><dd>{user.name}</dd></div>
   <div><dt>Email</dt><dd>{user.email}</dd></div>
   <div><dt>Sign-in method</dt><dd>{user.auth_source==='supabase'?'Hosted account':'Local account'}</dd></div>
  </dl></section>
  <section><h2>Sessions</h2><p>Active BriefReady sessions, including this device <strong>{sessionCount}</strong></p><button className="ghost danger" disabled={busy} onClick={revokeAll}>Sign out all sessions</button></section>
  <section><h2>Project data</h2><p>Download your profile and project index. For complete source and decision records, use Export project inside each workspace. Keep exports private.</p><button className="ghost" onClick={exportAccount} disabled={busy}>Export account summary</button></section>
  <section><h2>Help and data handling</h2><p>For retention and deletion requests, contact {supportEmail?<a href={'mailto:'+supportEmail}>{supportEmail}</a>:'the operator of this installation'}.</p><div className="actions"><a href="/help">Help</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div></section>
 </div>
}

export function ProjectDirectory({projects,open,busy,newReview}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('All'),[role,setRole]=useState('all')
 const visible=projects.filter(p=>(role==='all'||p.role===role)&&(filter==='All'||label(p)===filter)&&[p.title,p.clientName,p.providerName].some(s=>s?.toLowerCase().includes(query.trim().toLowerCase())))
 return <div className="view panel directory">
  <div className="panel-heading"><h2>Project list</h2><button className="primary" onClick={newReview}>New review</button></div>
  <div className="directory-controls">
   <input type="search" aria-label="Search projects" placeholder="Search by project or participant" value={query} onChange={e=>setQuery(e.target.value)}/>
   <select aria-label="Your role" value={role} onChange={e=>setRole(e.target.value)}><option value="all">All roles</option><option value="freelancer">As freelancer</option><option value="client">As client</option></select>
   <div className="tabs">{['All','Draft','Proposed','Active','Closed'].map(f=><button type="button" aria-pressed={filter===f} key={f} onClick={()=>setFilter(f)}>{f}</button>)}</div>
  </div>
  {visible.length?<table><caption className="sr-only">Projects shared with this account</caption>
   <thead><tr>{['Project','Client','Status','Agreed price','Deadline','Last update'].map(t=><th scope="col" key={t}>{t}</th>)}</tr></thead>
   <tbody>{visible.map(p=><tr key={p.id}>
    <th scope="row"><button className="text-action" disabled={busy} onClick={()=>open(p.id,'overview')}>{p.title}</button><small>{p.role==='client'?'Provider · '+(p.providerName||'Freelancer'):'As freelancer'}</small></th>
    <td data-label="Client">{p.role==='client'?'You':p.clientName||(p.joined?'Joined':'Not joined')}</td>
    <td data-label="Status"><span className={'state '+label(p)}>{label(p)}</span></td>
    <td data-label="Agreed price">{p.priceMinor==null?'Not agreed':money(p.priceMinor,p.currency)}</td>
    <td data-label="Deadline">{p.deadline||'Not agreed'}</td>
    <td data-label="Last update">{p.latest.action}<small>{new Date(p.latest.at).toLocaleString()}</small></td>
   </tr>)}</tbody>
  </table>:<div className="empty"><h3>{projects.length?'No matching projects':'No projects yet'}</h3><p>{projects.length?'Try another name, role or status.':'Start with a brief review or open a client invitation.'}</p></div>}
 </div>
}
