import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze,checklist,validateEvidence} from '../lib/review.mjs'
const cases=[
 ['Do not add analytics but include login.','analytics','login'],
 ["Don't build a dashboard. Add contact form.",'dashboard','contact form'],
 ['Avoid payment gateway, but add checkout.','payment gateway','checkout'],
 ['Please omit login; implement email verification.','login','email verification'],
 ['No analytics. Need search.','analytics','search'],
 ['Do not implement notifications. Need CSV export.','notifications','CSV export'],
 ['If budget allows, add authentication. Build website.','authentication','website'],
 ['Existing login works. Need password reset and email verification.','login','password reset'],
 ['Maybe include dark mode; definitely add search.','dark mode','search'],
 ['Can we add admin dashboard? Need a landing page.','admin dashboard','landing page'],
 ['Do not need a contact form. Add file upload.','contact form','file upload'],
 ['No checkout; booking system required.','checkout','booking system'],
]
for(const [input,notRequired,required] of cases)test('mixed polarity: '+input,()=>{const r=analyze(input),out=checklist(r).toLowerCase();assert(!out.includes(notRequired),out);assert(out.includes(required.toLowerCase()),out)})
test('price ceiling does not become a fixed quote',()=>assert(!analyze('Budget ₹50,000 is a ceiling, not an agreed price.').records.some(r=>r.category==='Budget'&&r.status==='Confirmed')))
test('Hinglish/unknown language never assumed translated requirements',()=>{const r=analyze('Mujhe ek app chahiye jisme kuch bhi decide nahi hua.');assert.equal(r.source,'Mujhe ek app chahiye jisme kuch bhi decide nahi hua.');assert(!r.records.some(x=>x.status==='Confirmed'));assert.match(r.warning,/conservative/i)})
test('bounded repeated text preserves all quoted spans and at least one blocker',()=>{const input='website '.repeat(1300),r=analyze(input);assert(r.records.length<=200);assert(r.records.some(x=>x.status==='Missing'));for(const x of r.records.filter(x=>x.quote))assert.equal(input.slice(x.start,x.end),x.quote)})
test('invalid range and mismatched evidence cannot appear as confirmed',()=>{const input='Website';for(const bad of [{start:-1,end:7,quote:'Website'},{start:0,end:999,quote:'Website'},{start:0,end:7,quote:'webpage'},{start:1,end:1,quote:''}])assert.equal(validateEvidence(input,[{...bad,status:'Confirmed',description:bad.quote}])[0].status,'Unclear')})
