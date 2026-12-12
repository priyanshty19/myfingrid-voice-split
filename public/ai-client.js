import { serviceAvailability } from './service-availability.js';
export function createInterpreter({fetcher=fetch,getToken=async()=>null}={}){
  const availability=serviceAvailability('/api/interpret',fetcher);
  let warmedAt=-Infinity;
  const enabled=async()=>await availability.check()===true;
  return {enabled, availability:availability.check,
    // Wake the server function while the person is still speaking (Phase 10), so release doesn't wait for a cold start.
    // At most once a minute, only when AI is on (the first check is itself the wake-up); failures are ignored.
    warm(now=Date.now()){if(now-warmedAt<60000)return;warmedAt=now;const first=!availability.checked;void enabled().then(on=>on&&!first?fetcher('/api/interpret',{cache:'no-store'}):null).catch(()=>{});},
    async interpret(context,signal){
    const available=await availability.check();
    if(available===null)throw Object.assign(Error('Could not check AI availability.'),{status:502});
    if(!available)return {disabled:true};
    const token=await getToken();
    if(signal?.aborted)throw Error('AI request cancelled.');
    const response=await fetcher('/api/interpret',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(context),signal});
    const body=await response.json();if(!response.ok)throw Object.assign(Error(body.error||'AI unavailable.'),{status:response.status,requestId:response.headers.get('X-Voice-Request-ID'),validationCode:body.error?.match(/\((V(?:MONEY|[1-9][0-9]?)(?:-item[1-5])?(?:-(?:payer|participants))?|K[0-9](?:-entry[1-5])?(?:-[a-zA-Z]+)?)\)/)?.[1]||null});return body;
  }};
}
