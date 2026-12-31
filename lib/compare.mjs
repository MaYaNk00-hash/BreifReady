export function scopeDiff(before='',after=''){
 const lines=v=>String(v).split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 const a=lines(before),b=lines(after)
 const count=list=>{const m=new Map();for(const line of list)m.set(line,(m.get(line)||0)+1);return m}
 const old=count(a),next=count(b),added=[],removed=[]
 for(const [line,n] of next)for(let i=0;i<n-(old.get(line)||0);i++)added.push(line)
 for(const [line,n] of old)for(let i=0;i<n-(next.get(line)||0);i++)removed.push(line)
 return {added,removed}
}
export function agreementDiff(previous,next){
 const a=previous?.terms||{},b=next?.terms||{}
 const keys=new Set([...Object.keys(a),...Object.keys(b)])
 const fields=[...keys].filter(k=>k!=='scope'&&(a[k]??'')!==(b[k]??'')).map(key=>({key,before:a[key]??'',after:b[key]??''}))
 return {...scopeDiff(a.scope,b.scope),fields}
}
export function closureReady(p){
 return !!p.activeVersion&&!p.pendingVersion&&p.milestones.length>0&&p.milestones.every(m=>['accepted','cancelled'].includes(m.status)&&m.cancellation?.status!=='pending')&&p.milestones.some(m=>m.version===p.activeVersion&&m.status==='accepted')
}
