import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyze,analyzeWithModel,briefText,checklist,questions,validateEvidence} from '../lib/review.mjs'
const sample='Build a modern website quickly with a contact form. Budget: ₹30,000. No admin dashboard.'
test('original source and all evidence offsets preserved',()=>{const r=analyze(sample);assert.equal(r.source,sample);for(const x of r.records.filter(x=>x.quote))assert.equal(sample.slice(x.start,x.end),x.quote)})
test('explicit facts, uncertain language and missing dependencies',()=>{const r=analyze(sample);assert(r.records.some(x=>x.quote==='₹30,000'&&x.status==='Confirmed'));assert(r.records.some(x=>x.quote==='quickly'&&x.status==='Unclear'));assert(r.records.some(x=>x.category==='Form destination'&&x.status==='Missing'));assert.match(questions(r),/submissions/);assert.match(briefText(r),/To be confirmed/);assert.doesNotMatch(checklist(r),/admin dashboard/i)})
test('no login and optional analytics are never mandatory',()=>{const r=analyze('No login required. Analytics would be nice.');assert.doesNotMatch(checklist(r),/login|analytics/i)})
test('conflicting dates unresolved',()=>{const r=analyze('Build a website by 2027-01-10. Launch by 2027-01-15.');assert.equal(r.records.filter(x=>x.category==='Deadline'&&x.status==='Confirmed').length,0)})
test('invalid evidence downgraded',()=>{assert.equal(validateEvidence('Build a website',[{status:'Confirmed',quote:'dashboard',start:0,end:9}])[0].status,'Unclear')})
test('empty and oversize requests rejected',()=>{assert.throws(()=>analyze(' '));assert.throws(()=>analyze('a'.repeat(12001)))})
test('no key fallback explicit',async()=>{const r=await analyzeWithModel(sample,{useAI:true,key:''});assert.equal(r.mode,'rules');assert.match(r.warning,/No Gemini/)})
test('dependency graph links contact form to missing destination',()=>{const r=analyze(sample);const form=r.records.find(r=>r.quote==='contact form');const dep=r.records.find(r=>r.category==='Form destination');assert(r.dependencies.some(e=>e.from===form.id&&e.to===dep.id));assert.equal(dep.priority,'blocking')})
