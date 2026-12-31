'use client'
import {useState} from 'react'
import {SiteHeader,SiteFooter} from '../components/site'
import {reviewLabel} from '../services.mjs'

const example='Build a booking portal. Visitors should be able to search classes, reserve a seat and download a receipt. We may add notifications, reporting and a chatbot later. No payment gateway. Budget ₹25,000.'

export default function Demo(){
 const [source,setSource]=useState(example)
 const [review,setReview]=useState(null)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 async function analyze(){
  setBusy(true);setError('');setReview(null)
  try{
   const response=await fetch('/api/action',{method:'POST',credentials:'omit',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'analyze',source,useAI:false})})
   const result=await response.json()
   if(!response.ok)throw new Error(result.error||'Review unavailable.')
   setReview(result)
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <div className="site"><SiteHeader/>
  <main className="reading">
   <span className="kicker">Isolated demo · Rules only</span>
   <h1>Try a brief review</h1>
   <p>Use fictional text. This demo sends the brief to BriefReady for analysis without an account or Gemini. It cannot open or save projects.</p>
   <textarea className="source" aria-label="Original project request" maxLength={12000} disabled={busy}
    value={source} onChange={e=>{setSource(e.target.value);setReview(null);setError('')}}/>
   <div className="actions"><button className="primary" disabled={busy||!source.trim()} onClick={analyze}>{busy?'Reviewing…':'Analyze request'}</button>
    <a href="/?auth=login">Sign in for project tools</a></div>
   {error&&<p role="alert">{error}</p>}
   {review&&<section aria-label="Review results"><h2>Requirement review</h2>
    <p role="status">{review.records.length} findings · Check each quote before agreeing to scope.</p>
    {review.records.map(r=><article key={r.id}><h3>{reviewLabel(r)} · {r.category}</h3>
     {r.quote&&<blockquote>“{r.quote}”</blockquote>}
     {['Deadline','Responsibility','Budget'].includes(r.category)&&r.quote&&<small>{r.reason}</small>}
     {r.question&&<p>{r.question}</p>}</article>)}
   </section>}
  </main><SiteFooter/></div>
}
