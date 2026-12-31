import {test} from 'node:test'
import assert from 'node:assert/strict'
import {renderBrief,renderChecklist,renderQuestions,money} from '../app/services.mjs'
const review={records:[
{id:'1',status:'Confirmed',category:'Deliverable',description:'Website',quote:'website',modality:'mandatory'},
{id:'2',status:'Confirmed',category:'Feature',description:'Admin dashboard',quote:'no admin dashboard',modality:'excluded'},
{id:'3',status:'Unclear',category:'Design',description:'modern',quote:'modern',question:'Which references?',priority:'normal'},
{id:'4',status:'Missing',category:'Deadline',description:'Deadline',question:'Exact date?',priority:'blocking'}
]}
test('confirmed-only brief preserves evidence and unresolved section',()=>{const v=renderBrief(review);const [confirmed,unresolved]=v.split('To be confirmed:');assert.match(confirmed,/Website.*website/);assert.match(confirmed,/EXCLUDED: Admin dashboard/);assert.doesNotMatch(confirmed,/modern|Deadline/);assert.match(unresolved,/modern/);assert.match(unresolved,/Deadline: To be confirmed/)})
test('checklist omits excluded and unresolved requirements',()=>assert.equal(renderChecklist(review),'- [ ] Website'))
test('blocking questions are placed first',()=>assert.equal(renderQuestions(review),'1. Exact date?\n2. Which references?'))
test('minor-unit currency formats INR correctly',()=>assert.equal(money(3800000),'₹38,000'))
