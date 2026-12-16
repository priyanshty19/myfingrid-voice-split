// Reject unusable recognition, never translate guessed words into financial instructions.
export function transcriptProblem(text){
  const letters=[...text.matchAll(/\p{L}/gu)].map(m=>m[0]);
  if(letters.length&&letters.filter(c=>!/[\p{Script=Latin}\p{Script=Devanagari}]/u.test(c)).length>letters.length/2)return 'unsupported_script';
  const words=text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[];
  for(let size=2;size<=Math.min(12,Math.floor(words.length/3));size++){
    if(words.length%size===0&&words.every((word,i)=>word===words[i%size]))return 'repeated_phrase';
  }
  return null;
}
export function commandTextIssue(text){
  if(text.length>800)return 'This command exceeds 800 characters. Shorten it or submit it in parts.';
  const problem=transcriptProblem(text);
  if(problem==='unsupported_script')return 'Check your words. Use Latin letters or Devanagari for this command.';
  if(problem==='repeated_phrase')return 'The same phrase repeats. Review your words before continuing.';
  return '';
}
