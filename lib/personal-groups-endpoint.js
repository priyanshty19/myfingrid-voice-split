import {expenseShares} from '../public/shared-expense-rules.js';
import { crossOrigin, defaultLogger, diagnostics, failure, readText } from './http.js';
import { verifySession } from './clerk-auth.js';
import { serviceDatabase } from './supabase-server.js';
import { sharedRequest } from '../public/shared-group-rules.js';
const errors={
  '42501':[403,'You do not have access to this group or invitation.'],
  'P0002':[404,'That account, group or invitation is no longer available.'],
  '40001':[409,'This group or username changed. Refresh and review before continuing.'],
  '23505':[409,'This request was already used for different details. Start a new review.'],
  '54000':[429,'The group or request limit was reached. Try again later.'],
  '22023':[400,'These group details are invalid. Review and try again.'],
  'PGRST202':[503,'Shared groups need a server update. Your local groups are unchanged.'],
};
export async function handlePersonalGroups(request,{env=process.env,fetcher=fetch,logger=defaultLogger,now=Date.now(),keys,database}={}){
  const {state,reply}=diagnostics('personal_groups',logger);
  if(!['GET','POST'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, POST','Cache-Control':'no-store'}});
  if(crossOrigin(request))return reply({error:'Same-origin requests only.'},403);
  try{
    state.stage='auth';const session=await verifySession(request,{env,fetcher,now,...(keys?{keys}:{})});
    const db=database===undefined?serviceDatabase(env,fetcher):database;
    if(!db)throw failure('Shared groups are not configured.',503);
    state.stage='input';let action;
    if(request.method==='GET'){
      if(new URL(request.url).search)throw failure('Send username lookups through the review form.',400);
      action={action:'list'};
    }else{
      if(!/^application\/json(?:;|$)/iu.test(request.headers.get('content-type')||''))throw failure('Send the request as JSON.',415);
      try{action=sharedRequest(JSON.parse(await readText(request,48000)));}catch(error){if(error.status)throw error;throw failure('Review the group name and exact usernames before continuing.',400);}
    }
    state.stage=action.action;
    if(action.action==='saveExpenses')action={...action,items:action.items.map(item=>({...item,shares:expenseShares(item,action.groupId)}))};
    return reply(await db.personalGroups(session.userId,action));
  }catch(error){
    const known=errors[error.code];
    if(known)return reply({error:known[1]},known[0]);
    if(error.status===502)return reply({error:'Shared groups are unavailable. Your review is kept; try again.'},502);
    if(error.status)return reply({error:error.message},error.status);
    return reply({error:'Shared groups could not be loaded. Try again.'},500);
  }
}
