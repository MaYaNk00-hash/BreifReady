// Rules describe decisions that may block implementation; they never add confirmed requirements.
const specs=[
 {match:/contact form/i,needs:['Form destination','Responsibilities','Acceptance'],potential:['form fields','submission destination','validation']},
 {match:/admin (?:dashboard|panel)/i,needs:['Acceptance','Responsibilities'],potential:['authentication','authorization/roles','data storage','admin acceptance criteria']},
 {match:/payment (?:integration|gateway)/i,needs:['Payment provider','Acceptance','Budget'],potential:['payment provider','currency','transaction behavior','error handling']},
 {match:/website|web app|landing page/i,needs:['Pages','Deadline','Responsibilities','Acceptance'],potential:['page inventory','content ownership','acceptance criteria']},
 {match:/login|authentication/i,needs:['Acceptance','Responsibilities'],potential:['user roles','authentication flow','session security']}
]
export function dependencyGraph(records){const edges=[];for(const f of records.filter(r=>r.status==='Confirmed'&&r.modality!=='excluded'&&['Feature','Deliverable'].includes(r.category))){for(const rule of specs.filter(x=>x.match.test(f.description)))for(const category of rule.needs){for(const blocker of records.filter(r=>r.category===category&&r.status!=='Confirmed'))edges.push({from:f.id,to:blocker.id,reason:category+' unresolved'})}}return edges}
export function proposedDependencies(text){return [...new Set(specs.filter(x=>x.match.test(text)).flatMap(x=>x.potential))]}
