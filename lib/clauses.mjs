// A comma separates list members, but does not normally end a qualification.
const boundary=/[!?;\n]|\.(?!\d)|\b(?:but|however|instead|whereas|although|because|so that)\b|,\s+so\s+|(?:,\s*|\band\s+)(?=(?:(?:we|they|i|you)\s+)?(?:must|shall|will|need|want|require|exclude|omit|no\b|without|mustn't|do not|might|may|optional|definitely)\b)/gi
const optional=/\b(?:optional(?:ly)?|might|may(?!\s+\d)|maybe|perhaps|possibly|could|nice[- ]to[- ]have|would be nice|if possible|future phase|later phase|discuss\b[^.!?;\n]{0,300}\b(?:later|separately)|defer(?:red)?|not yet decided)\b/i
const negative=/\b(?:no(?!\s+(?:more|less|later|critical)\b)|without|exclud(?:e|ed|ing)|out of scope|omit|avoid|not (?:needed|required|included|in scope)|(?:do not|don['’]t|must not|should not|won['’]t|not)\s+(?:want|need|include|add|build|create|provide|implement|enable))\b/i
const unsafe=/\b(?:ignore (?:all|previous)|system prompt|developer message|prompt injection)\b/i
const unknown=/\b(?:whether|pending|undecided|not finali[sz]ed|to be decided|tbd|not sure|have(?:n['’]t| not) (?:chosen|selected)|if|subject to|depending on)\b/i
export function clauses(source){
 const segments=[]
 let offset=0
 for(const match of source.matchAll(boundary)){
  if(match.index>offset)segments.push({offset,end:match.index,text:source.slice(offset,match.index),question:match[0]==='?'})
  offset=match.index+match[0].length
 }
 if(offset<source.length)segments.push({offset,end:source.length,text:source.slice(offset),question:false})
 for(let i=1;i<segments.length;i++){
  if(/^\s*(?:(?:we can|let['’]s)\s+)?discuss (?:these|those|them|this)(?: items)? (?:later|separately)/i.test(segments[i].text)){
   segments[i-1].deferred=true
  }
 }
 return segments
}
export function qualifier(segment){
 if(!segment)return null
 const {text,question}=segment
 if(unsafe.test(text))return 'unverified'
 if(question||unknown.test(text))return 'conditional'
 if(segment.deferred||optional.test(text.replace(/\b\d{1,2} May\b/g,'')))return 'optional'
 if(negative.test(text))return 'excluded'
 return null
}
const supply=/\b(?:(?:we|i|they|client|customer|you|vendor|freelancer)(?:(?:['’]ll| will| shall| must| can)?\s+(?:provide|supply|send|deliver|write|create|host)|\s+(?:supplies|provides|sends)))\s+/i
const lead=/\b(?:(?:should|must|shall|will) (?:be able to|allow \w+ to)|include|includes|including|provide|deliver|add|offer|enable|build|support for|need|want|require|optional|excluded?|without|no(?!\s+(?:more|later|less)\b))\s*:?\s+/i
const divider=/,(?!\d)\s*(?:(?:and|or)\s+)?|\s+(?:and|or)\s+/gi
const action=/^(?:browse|view|register|receive|download|upload|export|import|check|book|scan|track|monitor|manage|filter|send|schedule|search|generate|issue|print|record|assign|edit|display|integrate|connect|sync|calculate|order|reserve|approve|cancel|create|submit|collect|update|share|notify|compare|process|sort|access)\b/i
export function extractClauses(segments,rows,emit){
 for(const seg of segments){
  const text=seg.text
  if(text.length>1600)continue
  const owner=supply.exec(text)
  const integration=/\b(?:integrate|connect|sync)(?: with)?\s+/i.exec(text)
  const intro=owner||lead.exec(text)||integration||/^\s*discuss\s+/i.exec(text)
  if(owner&&seg.question)continue
  if(/\b(?:budget|cost|price)\b/i.test(text)&&intro?.[0].trim().toLowerCase()==='including')continue
  const q=qualifier(seg)
  const tail=/\s+(?:are|is)\s+(?:optional|excluded|not (?:required|needed)|out of scope)\s*$/i.exec(text)
  if(!intro&&!tail&&!action.test(text.trim())&&!q)continue
  let begin=intro?intro.index+intro[0].length:0
  const stop=tail?.index??text.length
  // A user role followed by a list of actions can also specify a tool.
  const tool=/\b(?:dashboard|portal|interface|panel|tool|app)\s+to\s+/i.exec(text.slice(begin))
  if(tool&&!owner&&!q)begin+=tool.index+tool[0].length
  const body=text.slice(begin,stop)
  const head=/^(?:an? |the )?([\w -]{2,60}?)\s+with\s+/i.exec(body)
  if(head&&!owner&&!integration&&intro&&!action.test(head[1])&&!head[1].includes(' and ')){
   const start=seg.offset+begin+body.indexOf(head[1])
   if(!rows.some(r=>r.start<start+head[1].length&&r.end>start))emit('Deliverable',start,head[1].length)
  }
  const parts=[...body.matchAll(divider)]
  let at=0
  for(const split of [...parts,{index:body.length,0:''}]){
   const raw=body.slice(at,split.index)
   const item=raw.trim().replace(/^(?:an?|the|our|also|to)\s+/i,'').replace(/\s+(?:in (?:the )?(?:first|initial) release|for now|later|please|discuss later)$/i,'').trim()
   const start=seg.offset+begin+at+raw.indexOf(item)
   at=split.index+split[0].length
   if(!item||/^(?:these|those|this|them)(?: items)?$/i.test(item)||item.length>160||/^(?:this|those|whether|if|that|something|anything|should|can|we|it|let['’]s|i|but|with|is|are)\b/i.test(item))continue
   const acting=action.test(item)
   const overlap=rows.filter(r=>r.start<start+item.length&&r.end>start&&r.category!=='Constraint')
   if(!owner&&overlap.length&&(!acting||overlap.some(r=>r.category==='Deadline'||r.category==='Budget')))continue
   if(!owner&&!acting&&!parts.length&&!q&&(!intro||/\b(?:with|by|for|from|using|before|after|in|should|must)\b/i.test(item)))continue
   if(!owner&&!acting&&!intro&&!tail&&!parts.length)continue
   if(!owner&&!acting&&/\b(?:is|are|has|have|should|must|will|would|can|might|may|need|want|discuss)\b/i.test(item))continue
   if(!owner&&!acting&&!intro&&!tail&&!optional.test(text)&&!negative.test(text))continue
   if(!owner&&!acting&&/^(?:\d+(?:[.,]\d+)?|asap|please)$/i.test(item))continue
   const category=owner?'Responsibility':integration||/^(?:integrate|connect|sync)\b/i.test(item)?'Integration':acting||q?'Feature':'Deliverable'
   const row=emit(category,start,item.length)
   if(row&&owner)row.reason=text.slice(owner.index,owner.index+owner[0].length).trim()
  }
 }
}
export function decisionGaps(source){
 const gaps=[]
 const ask=(label,question,provided)=>{if(!provided.test(source))gaps.push([label,question,/a^/,'important'])}
 if(/\b(?:booking|registration|reservations?|subscriptions?|appointments?|tickets?)\b/i.test(source)){
  ask('Cancellation','When can users cancel, and what happens to the released capacity?',/\bcancell?(?:ation|ed|ing)?\b/i)
  ask('Retention','How long should personal records be retained, and when should they be deleted?',/\b(?:retention|retain|delete after)\b/i)
 }
 if(/\b(?:staff|admin|operators?|moderators?)\b/i.test(source))ask('Permissions','Which actions can each staff role perform, and who can export data?',/\b(?:permissions?|roles?|access rights)\b/i)
 if(/\b(?:payment terms|milestones?|installments?|deposit)\b/i.test(source)){
  ask('Payment schedule','Which amounts or percentages are due at each payment milestone?',/\d+\s*%|\b(?:pay(?:able)? on delivery|on signing|upfront)\b/i)
  ask('Milestone acceptance','Who accepts each milestone, by what criteria, and within what review period?',/\b(?:milestone acceptance|acceptance criteria)\b/i)
 }
 if(/\baccessible|accessibility\b/i.test(source))ask('Accessibility criteria','Which accessibility standard and assistive technology tests must pass?',/\b(?:WCAG|EN 301 549)\b/i)
 if(/\b(?:conference|event|festival|workshop|concert|wedding)\b/i.test(source))ask('Event date','What is the exact event date, time and time zone?',/\b(?:event|conference|festival|workshop|concert|wedding)(?: date)?(?: is| on|:| starts)?\s+(?:\d|[a-z]+\s+\d)/i)
 if(/\bsupport (?:after|following|for)\b/i.test(source))ask('Support window','When does support start and end, and which issues are covered?',/\bsupport (?:from|until|through) \d/i)
 if(/\b(?:checkout|shopping cart|online store|e-commerce|product catalog)\b/i.test(source)){
  ask('Shipping','Which destinations, rates and delivery methods must checkout support?',/\bshipping\b/i)
  ask('Tax','Which tax rules apply and are prices tax-inclusive?',/\b(?:tax|vat|gst)\b/i)
 }
 if(/\bhosting\b/i.test(source))ask('Hosting compatibility','Which host and runtime constraints must the proposed solution satisfy?',/hosting (?:requirements|compatibility)/i)
 if(/\bmigrat(?:e|ion)\b/i.test(source))ask('Migration','What needs migrating, and how will the transfer and rollback be verified?',/migration (?:plan|process)/i)
 if(supply.test(source))ask('Asset deadline','When will all final assets, content and access be available?',/(?:provide|supply|send)[^.!?]{0,100}\bby \d/i)
 if(/\b(?:design review|approval|review the design)\b/i.test(source))ask('Approval','Who approves the design and how will sign-off be recorded?',/\b(?:approver|approved by)\b/i)
 if(/\bmilestones?\b/i.test(source))ask('Milestone dates','Which delivery date applies to each milestone?',/milestone.{0,20}\d{1,2} [a-z]{3}/i)
 if(/\banimations?\b/i.test(source))ask('Motion criteria','Which interactions need motion, and what performance or reduced-motion checks apply?',/reduced.motion/i)
 return gaps
}
