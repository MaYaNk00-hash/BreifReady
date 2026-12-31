// Fixed semantic targets. Each prediction and each target can be matched once.
// C = confirmed, U = needs clarification, M = missing, O = optional, E = excluded.
import {readFileSync} from 'node:fs'
import {analyzeWithModel} from '../lib/review.mjs'
import {reviewLabel} from '../app/services.mjs'

const cases={
 greenfield:{
 C:'event schedule|speaker profiles|register for|confirmation email|QR-based|dashboard|check attendees in|export attendance|work on mobile|accessible|testing|training|weeks of support|55,000|20 January 2027|5 February 2027|conference in February|logo|speaker photographs|biographies|event schedule|venue information',
 U:'800|waiting list|homepage earlier|hosting|fast|Speaker details',
 M:'Accessibility criteria|Support window|Payment schedule|Milestone acceptance|Retention|Permissions|Cancellation|Event date',
 E:'native mobile app|online payment',O:'SMS reminders|multilingual support|sponsor analytics'
 },
 oak:{
 C:'redesign|responsive website|homepage|product listing|product details|cart|checkout|customer login|order tracking|admin dashboard|WhatsApp|SEO|Razorpay|cash on delivery|65,000|hosting and a domain|WordPress|must not be lost|month of support|review the design|logo|product photos|brand guidelines|descriptions are still',
 U:'120 products|40 need|better technology|25 January|20 January|main pages|premium look|fast|unlimited',
 O:'discount coupon|multilingual support|inventory sync',
 M:'Hosting compatibility|Migration|Motion criteria|Support window|Payment schedule|Milestone dates|Milestone acceptance|Shipping|Tax|Asset deadline|Approval|Revisions'
 },
 packaging:{C:'packaging artwork|print proofs|brand guide|USD 900',O:'stickers|posters|window decals',E:'photography'},
 logistics:{C:'scan parcels|print labels|track shipments|ShipStation|2027-04-06',E:'Reports|alerts|route maps'},
 interiors:{C:'floor plans|lighting references|dimensions|elevations|furniture layouts|renders|EUR 800',O:'fixtures|fabrics|signage'}
}
for(const [name,labels] of Object.entries(cases)){
 const source=readFileSync(new URL('../test/briefs/'+name+'.txt',import.meta.url),'utf8').replaceAll('\r','')
 for(const useAI of process.argv.includes('--gemini')?[false,true]:[false]){
  const result=await analyzeWithModel(source,{useAI})
  if(useAI&&result.mode!=='hybrid'){console.log(name,'Gemini NOT TESTED, rules fallback',result.warning.slice(0,75));process.exitCode=1;continue}
  const rows=result.records
  const used=new Set(),misses=[]
  for(const [label,list] of Object.entries(labels))for(const term of list.split('|')){
   const row=rows.find(r=>!used.has(r.id)&&reviewLabel(r)[0]===label&&
    (label==='M'?r.category===term:r.quote.toLowerCase().includes(term.toLowerCase())))
   if(row)used.add(row.id)
   else misses.push(term)
  }
  const evidence=rows.filter(r=>r.quote)
  const unsupported=rows.filter(r=>reviewLabel(r)==='Confirmed'&&!used.has(r.id))
  console.log(JSON.stringify({name,mode:result.mode,matched:used.size,returned:rows.length,expected:used.size+misses.length,misses,
   correctQuotes:evidence.filter(r=>source.slice(r.start,r.end)===r.quote).length,quoted:evidence.length,
   unmatchedConfirmed:unsupported.map(r=>r.quote),extra:rows.filter(r=>!used.has(r.id)).map(r=>r.quote||r.category)}))
 }
}
