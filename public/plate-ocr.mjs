import { plateImageVariants, pgmBytes } from './plate-image.mjs';
import { plateCandidates } from './plate-utils.mjs';

export function selectPlateReading(attempts,componentCount=0){const groups=new Map();
 for(const a of attempts){const plate=plateCandidates(a.text)[0];if(!plate)continue;const group=groups.get(plate)||{plate,attempts:[],score:0};group.attempts.push(a);group.score+=Math.max(0,a.confidence);groups.set(plate,group);}
 const ranked=[...groups.values()].map(g=>{const best=[...g.attempts].sort((a,b)=>b.confidence-a.confidence)[0],votes=g.attempts.length,partial=componentCount>=4&&g.plate.length<componentCount-1,lengthPenalty=componentCount>=4?Math.abs(g.plate.length-componentCount)*20:0;return {...g,best,votes,partial,rank:(partial?-100:0)-lengthPenalty+Math.min(3,votes)*15+g.score/votes};}).sort((a,b)=>b.rank-a.rank);
 const first=ranked[0],runner=ranked[1],ambiguous=!!first&&!!runner&&first.rank-runner.rank<12;
 const accepted=!!first&&!first.partial&&!ambiguous&&first.best.confidence>=60&&(first.votes>=2||first.best.confidence>=85);
 return {candidate:first?.plate||'',display:first?.best.text.trim()||'',confidence:first?.best.confidence||0,text:first?.best.text||'',accepted,ambiguous,partial:first?.partial||false,alternatives:ranked.slice(1,4).map(g=>g.plate),attempts};
}
export async function readPlatePixels(worker,image,report=()=>{},isCurrent=()=>true){const prepared=plateImageVariants(image),attempts=[];
 await worker.setParameters({tessedit_pageseg_mode:'7'});
 for(const [i,variant]of prepared.variants.entries()){if(!isCurrent())throw new Error('Capture changed.');report(`Reading plate · pass ${i+1}/${prepared.variants.length}`);const {data}=await worker.recognize(pgmBytes(variant));if(!isCurrent())throw new Error('Capture changed.');attempts.push({text:data.text||'',confidence:data.confidence||0,variant:variant.name});}
 const selected=selectPlateReading(attempts,prepared.componentCount),best=selected.attempts.filter(a=>plateCandidates(a.text)[0]===selected.candidate).sort((a,b)=>b.confidence-a.confidence)[0];
 return {...selected,angleDegrees:prepared.angleDegrees,componentCount:prepared.componentCount,regionFound:prepared.regionFound,preview:prepared.variants.find(v=>v.name===best?.variant)||prepared.variants[0]};
}
