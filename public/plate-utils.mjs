// Candidate extraction only. No O/0 or I/1 substitutions: the operator reviews the crop.
export function plateCandidates(text) {
 const ignored=new Set(['TEXAS','USA','LONESTAR','STATE','DEALER','TRUCK']);
 return [...new Set(String(text).toUpperCase().split(/\n/).flatMap(line=>{
   const words=line.match(/[A-Z0-9]+/g)||[];
   return [words.filter(w=>!ignored.has(w)).join(''),...words];
 }).filter(s=>/^[A-Z0-9]{3,10}$/.test(s)&&!ignored.has(s)))];
}
