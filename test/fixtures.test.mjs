import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyze,checklist} from '../lib/review.mjs'
const fixtures=[
 ['website','Build a website.',r=>r.records.some(x=>x.quote==='website'&&x.status==='Confirmed')],
 ['landing page','Build a landing page.',r=>r.records.some(x=>x.quote==='landing page')],
 ['mobile app','Build a mobile app.',r=>r.records.some(x=>x.quote==='mobile app')],
 ['contact form','Add a contact form.',r=>r.records.some(x=>x.quote==='contact form'&&x.status==='Confirmed')],
 ['payment','Need payment integration.',r=>r.records.some(x=>x.category==='Payment provider'&&x.status==='Missing')],
 ['provider specified','Payment integration using Stripe.',r=>!r.records.some(x=>x.category==='Payment provider')],
 ['rupee price','Budget ₹12,500.',r=>r.records.some(x=>x.quote==='₹12,500'&&x.status==='Confirmed')],
 ['INR price','Budget INR 25000.',r=>r.records.some(x=>x.category==='Budget'&&x.status==='Confirmed')],
 ['USD price','Budget $500.',r=>r.records.some(x=>x.quote==='$500')],
 ['ISO date','Deliver by 2027-01-15.',r=>r.records.some(x=>x.category==='Deadline'&&x.status==='Confirmed')],
 ['named date','Launch by 15 January.',r=>r.records.some(x=>x.category==='Deadline'&&x.status==='Confirmed')],
 ['duration','Deliver within 3 weeks.',r=>r.records.some(x=>x.category==='Deadline'&&x.status==='Confirmed')],
 ['modern','A modern website.',r=>r.records.some(x=>x.quote==='modern'&&x.status==='Unclear')],
 ['simple','A simple dashboard.',r=>r.records.some(x=>x.quote==='simple'&&x.status==='Unclear')],
 ['ASAP','Launch ASAP.',r=>r.records.some(x=>x.quote==='ASAP'&&x.status==='Unclear')],
 ['quickly','Build quickly.',r=>r.records.some(x=>x.quote==='quickly'&&x.status==='Unclear')],
 ['exclusion','No login required.',r=>!checklist(r).includes('login')],
 ['admin exclusion','No admin dashboard.',r=>!checklist(r).includes('admin dashboard')],
 ['optional','Analytics would be nice.',r=>!checklist(r).includes('Analytics')],
 ['conditional','If needed, add authentication.',r=>!checklist(r).includes('authentication')],
 ['responsibility','We will provide the logo.',r=>r.records.some(x=>x.category==='Responsibility')],
 ['revision','Include 2 revisions.',r=>r.records.some(x=>x.category==='Acceptance'&&x.status==='Confirmed')],
 ['conflicting dates','Launch 2027-01-01. Launch 2027-02-01.',r=>!r.records.some(x=>x.category==='Deadline'&&x.status==='Confirmed')],
 ['conflicting prices','Budget ₹1000. Budget ₹2000.',r=>!r.records.some(x=>x.category==='Budget'&&x.status==='Confirmed')],
 ['missing pages','Build a website.',r=>r.records.some(x=>x.category==='Pages'&&x.status==='Missing')],
 ['missing destination','Add a contact form.',r=>r.records.some(x=>x.category==='Form destination'&&x.status==='Missing')],
 ['specified destination','Contact form; send submissions to support inbox.',r=>!r.records.some(x=>x.category==='Form destination')],
 ['body preservation','  Build a website.  ',r=>r.source==='  Build a website.  '],
 ['unknown request','Make something great.',r=>r.records.every(x=>x.status!=='Confirmed')],
 ['multiple entities','Website and contact form with file upload.',r=>['website','contact form','file upload'].every(q=>r.records.some(x=>x.quote.toLowerCase()===q))]
]
for(const [name,input,check] of fixtures)test('fixture: '+name,()=>{const r=analyze(input);assert(check(r));for(const x of r.records.filter(x=>x.quote))assert.equal(input.slice(x.start,x.end),x.quote)})
