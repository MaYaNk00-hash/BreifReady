import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analyze,analyzeWithModel,checklist} from '../lib/review.mjs'
import {reviewLabel,sourceCandidate} from '../app/services.mjs'
import {reviewedSubmission} from '../lib/actions.mjs'

const brief=name=>readFileSync(new URL('./briefs/'+name+'.txt',import.meta.url),'utf8').replaceAll('\r','')
for(const [name,required,deferred] of [
 ['greenfield',['register for','speaker profiles','confirmation emails','QR-based entry pass','check attendees in','export attendance to CSV'],['SMS reminders','multilingual support','sponsor analytics']],
 ['oak',['order tracking','Razorpay','cash on delivery','product listing','admin dashboard'],['discount coupon','multilingual support','inventory sync']],
 ['packaging',['packaging artwork','brand guide'],['stickers','posters','window decals']],
 ['logistics',['scan parcels','print labels','track shipments'],[]],
 ['interiors',['elevations','renders'],['fixtures','fabrics','signage']]
])test('Scope and source integrity for '+name,()=>{
 const raw=brief(name),result=analyze(raw)
 assert.equal(raw,result.source)
 for(const term of required)assert(result.records.some(r=>r.quote.includes(term)&&reviewLabel(r)==='Confirmed'),term)
 for(const term of deferred){
  assert(result.records.some(r=>r.quote.includes(term)&&reviewLabel(r)==='Optional'),term)
  assert(!checklist(result).includes(term))
 }
 for(const r of result.records)if(r.quote)assert.equal(raw.slice(r.start,r.end),r.quote)
 assert.equal(new Set(result.records.filter(r=>r.quote).map(r=>r.start+'-'+r.end)).size,result.records.filter(r=>r.quote).length)
})
for(const [s,label] of [
 ['We might need login, checkout and search.','Optional'],
 ['We may add login, checkout and search.','Optional'],
 ['Login, checkout and search are optional.','Optional'],
 ['Include login, checkout and search. Discuss those later.','Optional'],
 ['Login, checkout and search are not required.','Excluded'],
 ['Excluded: login, checkout and search.','Excluded'],
 ['No login, checkout or search.','Excluded']
])test('Shared polarity '+s,()=>{
 const records=analyze(s).records.filter(r=>r.quote)
 for(const key of ['login','checkout','search'])assert(records.some(r=>r.quote.toLowerCase().includes(key)&&reviewLabel(r)===label))
 assert(!records.some(r=>reviewLabel(r)==='Confirmed'))
})
test('different milestones are not competing dates and calendar May is not a modal',()=>{
 const r=analyze(brief('greenfield')).records
 assert.equal(r.filter(x=>x.category==='Deadline'&&x.status==='Confirmed').length,2)
 assert(r.some(x=>x.question?.includes('800')&&x.question.includes('600')))
 assert(analyze('Deliver by 15 May 2027.').records.some(x=>x.category==='Deadline'&&x.status==='Confirmed'))
})
test('Manual questions remain unconfirmed and linked after server reconstruction',()=>{
 const review=sourceCandidate(analyze('Set up a gallery with framing.'),'framing','Feature','Who approves the frames?')
 const item=reviewedSubmission(review).records.find(r=>r.quote==='framing')
 assert.equal(item.status,'Unclear');assert.equal(item.question,'Who approves the frames?')
})
test('AI cannot attach a fabricated description to true evidence',async t=>{
 const source='Artwork finish: copper foil.'
 t.mock.method(globalThis,'fetch',async()=>Response.json({candidates:[{content:{parts:[{text:JSON.stringify([{quote:'copper foil',description:'Approved $4000 fee',category:'Design',status:'Confirmed'}])}]}}]}))
 const r=await analyzeWithModel(source,{useAI:true,key:'fixture'})
 const item=r.records.find(x=>x.quote==='copper foil')
 assert.equal(item.status,'Unclear');assert.equal(item.description,item.quote)
 assert(!JSON.stringify(r).includes('$4000'))
})

test('scope resets when a comma introduces an explicit opposing qualifier',()=>{
 const r=analyze('We need a storefront, no chat, and optional analytics.').records
 assert.deepEqual(r.filter(x=>x.quote).map(reviewLabel),['Confirmed','Excluded','Optional'])
})
test('list of providers preserves both integrations',()=>{
 const rows=analyze('Integrate with Stripe and PayPal.').records.filter(r=>r.category==='Integration')
 assert.equal(rows.length,2)
 assert(rows.every(x=>reviewLabel(x)==='Confirmed'))
})
