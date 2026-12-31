import {analyzeWithModel,geminiConfig} from '../lib/review.mjs'

if(!geminiConfig().key){
 console.error('Missing server key. Set GEMINI_API_KEY in .env.local.')
 process.exitCode=1
}else{
 const review=await analyzeWithModel('Design a printed menu for a cafe. Supply a press-ready PDF and editable artwork.',{useAI:true})
 if(review.mode==='hybrid'){
  console.log('Gemini responded with valid JSON. Additional verified quotes:',review.records.filter(r=>r.reason==='AI suggestion requires human verification').length)
 }else{
  console.error(review.warning)
  process.exitCode=1
 }
}
