export const initialTerms={title:'',scope:'',priceMinor:null,currency:'',deadline:'',responsibilities:'',revisions:'',paymentMilestones:'',notice:'',cancellation:'',handover:'',ownership:'',acceptance:''}
export const money=(n,currency='INR')=>currency==='INR'?'₹'+(Number(n)/100).toLocaleString('en-IN',{maximumFractionDigits:2}):new Intl.NumberFormat('en-US',{style:'currency',currency,minimumFractionDigits:0,maximumFractionDigits:2}).format(Number(n)/100)
export async function api(action,body={}){const r=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})});const data=await r.json();if(!r.ok){const error=new Error(data.error||'Request failed');error.status=r.status;error.requestId=data.requestId;throw error}return data}
const bounded=(text,max)=>text.length>max?text.slice(0,max-75)+'\n[Draft shortened; review all source records and refine before agreement.]':text
export function reviewLabel(r){
 if(r.modality==='optional')return 'Optional'
 if(r.modality==='excluded'&&r.status==='Confirmed')return 'Excluded'
 return r.status
}
export function renderBrief(v){return bounded( ['PROJECT BRIEF','Confirmed requirements:',...v.records.filter(x=>x.status==='Confirmed').map(x=>'- '+(x.modality==='excluded'?'EXCLUDED: ':'')+x.description+' [“'+x.quote+'”]'),'To be confirmed:',...v.records.filter(x=>x.status!=='Confirmed').map(x=>'- '+reviewLabel(x)+' · '+x.category+': '+(x.status==='Unclear'?x.description:'To be confirmed'))].join('\n'),20000)}
export function renderChecklist(v){return bounded( v.records.filter(x=>x.status==='Confirmed'&&x.modality!=='excluded'&&['Feature','Deliverable','Acceptance','Integration'].includes(x.category)).map(x=>'- [ ] '+x.description).join('\n'),12000)}
export function renderQuestions(v){return bounded( v.records.filter(x=>x.question&&x.status!=='Confirmed').sort((a,b)=>(a.priority==='blocking'?0:1)-(b.priority==='blocking'?0:1)).map((x,i)=>(i+1)+'. '+x.question).join('\n'),12000)}

export function sourceCandidate(review,quote,category='Other',question=''){
 if(!review||typeof quote!=='string'||!quote.trim()||quote.length>500)throw new Error('Enter a source quote (1–500 characters).')
 const start=review.source.indexOf(quote);if(start<0||review.source.indexOf(quote,start+1)>=0)throw new Error('Choose an exact, unique phrase from the original request.')
 if(review.records.some(r=>r.quote===quote&&r.category===category))throw new Error('This requirement already exists.')
 if(review.records.length>=200)throw new Error('Review limit reached.')
 return {...review,records:[...review.records,{id:'M'+crypto.randomUUID().slice(0,16),category,description:quote,quote,start,end:start+quote.length,status:'Unclear',modality:'unverified',reason:'User-added candidate; both parties must confirm',priority:'important',question:question.trim().slice(0,500)||'Confirm this proposed detail: '+quote.slice(0,450)+'?'}]}
}
