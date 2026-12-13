import {groupExpenseNotes} from './group-expense-notes.js';
import {abortable} from './abortable.js';
import {sharedAIContext,sharedAIResult,mergeSharedAIFields} from './shared-ai-fields.js';
import {sharedFinanceIntent} from './shared-finance-intent.js';
import {mapSplit,sharedWords,editedSharedWords} from './shared-expense-review.js';
import {money,today} from './domain.js';
import {createSharedLedger} from './shared-ledger-ui.js';
import {createSharedGroupsClient} from './shared-groups-client.js';
import {exactHandle,sharedGroupName,sharedRequest} from './shared-group-rules.js';
import {addressedGroups} from './shared-expense-voice.js';
import {sharedVoiceCommand} from './shared-group-voice.js';
import {spokenAccountOptions} from './spoken-account-options.js';
import {normalizedName} from './language.js';
const personLabel=person=>`${person.displayName||'Member'} · @${person.handle}`;
// Account groups never enter the device/anonymous ledger or its persona selection.
export function createSharedGroups({doc,getAccount,getProfile,openDialog,fetcher=fetch,uuid=()=>crypto.randomUUID(),every=setInterval,stopEvery=clearInterval,startVoice,allowUnqualified=()=>false,storage,onInvoice,interpret,trace=()=>{}}){
  const $=id=>doc.getElementById(id),client=createSharedGroupsClient({getAccount,getProfile,fetcher,trace});
  let listed=false,owner=null,epoch=0,data={groups:[],invitations:[]},refreshing=null,draft=null,lookupTurn=0,voiceTurn=0,detailId=null,timer=null,homeTask=null;
  const ledger=startVoice?createSharedLedger({doc,client,getProfile,groups:()=>data.groups,openDialog,uuid,startVoice,storage,onSaved:refresh,trace,onInvoice,interpret,onCreate:text=>void offer(text,null,{...recoverCreate(text),needsIntent:false}),onInvite:(id,name)=>{openInvite(id);draft.spokenPeople=[name];draft.needsPeople=true;paintPeople();}}):null;
  function recoverCreate(text){
    const parsed=sharedVoiceCommand(text,data);
    if(parsed?.kind==='create')return parsed;
    return {kind:'create',name:'',handles:[],spokenPeople:[],needsPeople:false,blocked:false,keepMembers:true,
      expenseNotes:sharedFinanceIntent(text)==='expense'?groupExpenseNotes(text,[]):[],issue:'Review the retained details and complete the missing fields. Your words are kept.'};
  }
  function node(tag,text,css){const el=doc.createElement(tag);el.textContent=text;if(css)el.className=css;return el;}
  // Layout only: an element keeps its full text; laying it out swaps that text for the same words in parts.
  function figure(css,before,amount){const el=node('p',before+amount,css);el.replaceChildren(node('span',before),node('strong',amount));return el;}
  function button(text,action,css='button'){const el=node('button',text,css);el.type='button';el.onclick=action;return el;}
  const ready=()=>Boolean(getAccount()?.signedIn&&getProfile()?.id&&getProfile()?.handle);
  const current=(ticket,accountId)=>ticket===epoch&&owner===accountId&&getProfile()?.id===accountId&&ready();
  function error(message){$('sharedGroupError').textContent=message;}
  function changed(){if(!draft||draft.saving)return;draft.aiController?.abort();draft.requestId=uuid();draft.payload=null;error('');$('sharedReloadReview').hidden=true;paintConfirmation();}
  function nextSpokenPerson(review) {
    return review?.spokenPeople?.find(name=>!review.people.some(person=>person.spokenName===name)&&!review.selfNames?.includes(name));
  }
  function confirmationIssue(review){
    if(review.wordsChanged)return {message:'Words changed. Update review before saving.',label:'Update review',target:'sharedVoiceWords'};
    if(review.needsIntent)return {message:'Confirm whether these words describe a new group before continuing.',label:'Review new-group intent',target:'confirmSharedIntent'};
    if(review.lookupCount>0)return {message:'Wait for the username lookup to finish before confirming.',label:'Checking account…',waiting:true,target:'sharedUsername'};
    if(review.unresolved.size)return {message:'Resolve or explicitly remove every pending username before confirming.',label:'Check pending usernames',target:'sharedUsername'};
    const next=nextSpokenPerson(review);
    if(next)return {message:'Find and link the exact @username for '+next+'.',label:'Choose account for '+next,target:'sharedUsername'};
    if(review.needsPeople&&!review.people.length)return {message:'Find and add the exact usernames before continuing.',label:'Choose people to invite',target:'sharedUsername'};
    if(review.blocked)return {message:'Edit your words and update the review before continuing.',label:'Update review',target:'sharedVoiceWords'};
    if($('sharedUsername').value.trim())return {message:'Find and add the pending username before continuing.',label:'Check pending username',target:'sharedUsername'};
    if(review.kind==='deleteGroup'&&$('sharedDeleteName').value!==review.managementName)return {message:'Type the exact group name to confirm deletion.',label:'Confirm group name',target:'sharedDeleteName'};
    if(review.kind==='create'&&!$('sharedGroupName').value.trim())return {message:'Enter the group name before continuing.',label:'Enter group name',target:'sharedGroupName'};
    return null;
  }
  function paintConfirmation(){
    if(!draft)return;
    const issue=confirmationIssue(draft),control=$('confirmSharedGroup');
    control.textContent=draft.saving?'Saving…':issue?.label||'Good to go';
    control.disabled=Boolean(draft.saving||draft.created||issue?.waiting);
    $('sharedConfirmHint').textContent=issue?.message||'';
  }
  function paintPeople(){
    const waiting=[...(draft?.unresolved??[])].map(handle=>{const li=node('li','');li.append(node('span',`@${handle} · Needs exact account`),button(`Remove unresolved @${handle}`,()=>{if(!draft||draft.saving)return;draft.unresolved.delete(handle);if($('sharedUsername').value.trim().replace(/^@/u,'').toLowerCase()===handle)$('sharedUsername').value='';changed();paintPeople();},'text-button'));return li;});
    $('sharedSelectedPeople').replaceChildren(...(draft?.selfNames||[]).map(name=>node('li',name+' → you · @'+getProfile().handle)),...waiting,...(draft?.people??[]).map(person=>{const li=node('li','');li.append(node('span',(person.spokenName?person.spokenName+' → ':'')+personLabel(person)),button(`Remove @${person.handle}`,()=>{if(!draft||draft.saving)return;draft.people=draft.people.filter(p=>p.id!==person.id);changed();paintPeople();},'text-button'));return li;}));
    $('sharedReviewStatus').textContent=draft?.kind==='create'?`You join as @${getProfile()?.handle}. ${draft.people.length} invitation${draft.people.length===1?'':'s'} will be sent. No expense is saved.`:draft?.kind==='invite'?`${draft.people.length} invitation${draft.people.length===1?'':'s'} to review.`:'';
    if(draft?.spokenPeople?.length){
      const next=nextSpokenPerson(draft);
      $('sharedReviewStatus').textContent=next?'Choose the account for '+next+'.':'Invitations ready for '+draft.spokenPeople.join(', ')+'.';
    }
    const notes=$('sharedExpenseNotes');notes.replaceChildren();
    for(const expense of draft?.expenseNotes||[]){
      const display=name=>name==='@me'?'you':name;
      if(expense.issue)notes.append(node('p',expense.issue));
      notes.append(node('p',(expense.description||'Purpose needed')+' · '+(expense.amountText?'₹'+expense.amountText:'Amount needed')+' · '+(expense.payer?'Paid by '+display(expense.payer):'Choose who paid')+' · '+(expense.participants.length?'Split between '+expense.participants.map(display).join(', '):'Choose participants')));
      if(expense.split){
        const method=expense.split.method;
        notes.append(node('p','Split '+method+' · '+expense.split.entries.map(p=>display(p.memberId)+' '+(p.rest?'remainder':method==='shares'?p.weight+' parts':method==='percent'?p.basisPoints/100+'%':money(p.amount))).join(' · ')));
      }else if(expense.ratio)notes.append(node('p','Ratio '+expense.ratio.join(':')+' · Check which part belongs to each person.'));
    }
    if(draft?.expenseNotes?.length)notes.append(node('p','Good to go creates the group and sends the invitations. Review and save these expenses next, including provisional participants who have not joined.'));
    paintConfirmation();
  }
  function render(){
    $('gettingStarted').hidden=!listed||Boolean(data.groups.length||data.hiddenGroups?.length);
    $('groupCount').textContent=listed?String(data.groups.length):'';
    $('groups').replaceChildren(...data.groups.map(group=>button(group.name,()=>openDetail(group.id),'group-nav')));
    const positions=data.positions;
    const totals=$('sharedOverview');totals.replaceChildren();
    totals.hidden=!positions||!data.groups.length&&!data.hiddenGroups?.length;
    if(!totals.hidden){
      const values=Object.values(positions);
      for(const [title,value] of [
        ['You are owed',money(values.reduce((sum,p)=>sum+Math.max(0,p.net),0))],
        ['You owe',money(values.reduce((sum,p)=>sum+Math.max(0,-p.net),0))],
        ['To confirm',String(values.reduce((sum,p)=>sum+p.pending,0))]
      ]){
        const cell=node('div','');
        cell.append(node('dt',title),node('dd',value));totals.append(cell);
      }
    }
    function activityRows(limit){
      return (data.activity??[]).slice(0,limit).flatMap(change=>{
        const group=data.groups.find(g=>g.id===change.groupId);
        if(!group)return [];
        const row=button(change.title+' · '+money(change.amount)+' · '+group.name+' · '+change.kind,
          ()=>ledger?.open(group),'activity-row');
        row.replaceChildren(node('strong',change.title),node('span',' · ','sr-only'),node('span',money(change.amount),'activity-amount'),node('span',' · ','sr-only'),node('small',group.name+' · '+change.kind));
        return [row];
      });
    }
    const recent=activityRows(3);$('homeActivity').hidden=!recent.length;
    $('sharedRecent').replaceChildren(...recent);
    const activity=activityRows(10);
    if(!activity.length){
      if(!Array.isArray(data.activity)&&data.groups.length){
        for(const group of data.groups)activity.push(button('View activity · '+group.name,()=>ledger?.open(group)));
      } else activity.push(node('p',listed?'No shared activity yet.':'Loading shared activity…','field-hint'));
    }
    $('sharedActivity').replaceChildren(...activity);
    $('sharedGroupCards').replaceChildren(...data.groups.map(group=>{
      const row=node('article','', 'shared-group-card');const info=node('div','');info.append(node('h3',group.name),node('p',`${group.members.length} joined · ${group.invites.length} invited`,'field-hint'));
      const position=positions?.[group.id];
      if(position){
        info.append(position.net===0?node('p','Settled up','group-position settled'):position.net>0?figure('group-position receive','You are owed ',money(position.net)):figure('group-position owe','You owe ',money(-position.net)));
        if(position.pending)info.append(node('small',position.pending+' payment'+(position.pending===1?'':'s')+' to confirm','group-pending'));
      }
      const actions=node('div','','shared-card-actions');
      if(ledger)actions.append(button('Add expense',()=>ledger.open(group,'','entry'),'button primary'));
      actions.append(button('View group',()=>openDetail(group.id)));
      row.append(info,actions);return row;
    }));
    $('hiddenSharedGroups').hidden=!data.hiddenGroups?.length;
    $('hiddenSharedGroupCards').replaceChildren(...(data.hiddenGroups||[]).map(group=>{
      const card=node('article','','shared-group-card'),position=positions?.[group.id];
      card.append(node('h3',group.name));
      if(position)card.append(node('p',position.net===0?'Settled up':position.net>0?'You are owed '+money(position.net):'You owe '+money(-position.net)));
      if(position?.pending)card.append(node('p',position.pending+' payment'+(position.pending===1?'':'s')+' to confirm'));
      card.append(button('Restore '+group.name,()=>openManage(group,false)));return card;
    }));
    $('sharedInvitations').replaceChildren(...data.invitations.map(invite=>{
      const card=node('article','','shared-invitation');card.append(node('h3',invite.groupName),node('p',`Invited by @${invite.inviterHandle}. ${invite.members.length} joined. Accepting shares access to this group.`,'field-hint'));
      const actions=node('div','','shared-actions');actions.append(button('Accept',()=>openResponse(invite,'accept')),button('Decline',()=>openResponse(invite,'decline'),'text-button'));card.append(actions);return card;
    }));
  }
  async function refresh(){
    if(!ready())return;
    if(refreshing)return refreshing;
    const ticket=epoch,accountId=owner;
    const run=(async()=>{try{
      const loaded=await client.call({action:'list'});if(!current(ticket,accountId))return;
      if(!Array.isArray(loaded.groups)||!Array.isArray(loaded.invitations))throw Error('Shared groups returned an unexpected response.');
      listed=true;data=loaded;render();$('sharedGroupsStatus').textContent=data.groups.length?'Groups on your account · Synced across devices.':'Create a shared group or accept an invitation to get started.';
      if(detailId&&$('sharedDetailDialog').open)paintDetail();
    }catch(err){if(current(ticket,accountId))$('sharedGroupsStatus').textContent=err.message;}})();
    refreshing=run;try{await run;}finally{if(refreshing===run)refreshing=null;}
  }
  function sync(){
    const next=ready()?getProfile().id:null;if(next===owner)return;
    homeTask?.abort();draft?.aiController?.abort();epoch++;listed=false;ledger?.reset();owner=next;client.cancel();refreshing=null;data={groups:[],invitations:[]};draft=null;lookupTurn++;detailId=null;
    $('sharedGroupDialog').close();$('sharedDetailDialog').close();render();
    if(timer!==null){stopEvery(timer);timer=null;}
    if(!next){$('sharedGroupsStatus').textContent='Finish your profile to use shared groups.';return;}
    $('sharedGroupsStatus').textContent='Loading shared groups…';void refresh();
    // shortcut: visible-page polling; replace with private authenticated channels if immediate updates are needed.
    timer=every(()=>{if(!doc.hidden){void refresh();ledger?.refresh();}},30000);
  }
  function reset(kind,event){
    draft?.aiController?.abort();voiceTurn++;
    if(!ready())throw Error('Finish your account profile to use shared groups.');
    $('sharedGroupPending').hidden=true;$('sharedGroupForm').hidden=false;
    $('sharedDeleteRow').hidden=true;$('sharedDeleteName').value='';$('sharedDeleteName').required=false;
    $('sharedGroupNote').textContent='People join after accepting your invitation.';
    $('confirmSharedIntent').hidden=true;
    for(const control of $('sharedGroupDialog').querySelectorAll('button,input,select,textarea'))control.disabled=false;
    $('sharedExpenseNotes').replaceChildren();lookupTurn++;draft={kind,people:[],unresolved:new Set(),requestId:uuid(),payload:null,saving:false,blocked:false,groupId:null,version:null,invite:null};
    $('sharedGroupTitle').textContent=kind==='create'?'Create a shared group':kind==='invite'?'Invite people':kind==='unsupported'?'Choose a shared group':'Review invitation';
    $('sharedGroupName').value='';$('sharedGroupName').required=kind==='create';$('sharedNameRow').hidden=kind!=='create';
    $('sharedTargetRow').hidden=kind!=='invite';$('sharedPeopleRow').hidden=!['create','invite'].includes(kind);
    $('sharedTarget').replaceChildren(...data.groups.map(group=>{const option=node('option',group.name);option.value=group.id;return option;}));
    $('sharedTarget').value='';$('sharedResponseReview').hidden=kind!=='respond';$('sharedResponseReview').replaceChildren();
    $('sharedVoiceDetails').hidden=true;$('sharedVoiceDetails').open=false;$('sharedVoiceWords').value='';$('sharedLookupResult').replaceChildren();$('sharedUsername').value='';$('sharedLookupStatus').textContent='';
    $('confirmSharedGroup').disabled=false;$('confirmSharedGroup').hidden=kind==='unsupported';$('sharedReloadReview').hidden=true;error('');paintPeople();
    openDialog($('sharedGroupDialog'),event);
  }
  function openCreate(event){sync();reset('create',event);$('sharedGroupName').focus();}
  function targetGroup(id){const group=data.groups.find(g=>g.id===id);draft.groupId=group?.id??null;draft.version=group?.version??null;$('sharedTarget').value=group?.id??'';changed();}
  function lockInviteGroup(groupId){
    const group=data.groups.find(g=>g.id===groupId);
    if(!group)return;
    draft.originGroupId=groupId;
    targetGroup(groupId);
    $('sharedTargetRow').hidden=true;
    $('sharedGroupTitle').textContent='Invite people · '+group.name;
  }
  function openInvite(groupId,event){reset('invite',event);lockInviteGroup(groupId);$('sharedUsername').focus();}
  function openResponse(invite,decision,event){
    reset('respond',event);draft.invite=invite;draft.decision=decision;
    $('sharedGroupTitle').textContent=decision==='accept'?'Join this group?':'Decline invitation?';
    $('sharedResponseReview').append(node('h3',invite.groupName),node('p',`Invited by @${invite.inviterHandle}`),node('p',invite.members.map(personLabel).join(', '),'field-hint'));
    $('sharedReviewStatus').textContent=decision==='accept'?'Good to go accepts this invitation and shares group access.':'Good to go declines this invitation. You will not join.';
  }
  function paintDetail(){
    const group=data.groups.find(g=>g.id===detailId);if(!group){$('sharedDetailDialog').close();detailId=null;return;}
    const other=group.members.find(p=>p.profileId!==owner);
    $('sharedExample').textContent=other?'Try “I paid 100 rupees for tea, split equally between me and @'+other.handle+'” or “Show balances”.':'Try “Show balances” or invite a member by their exact @username.';
    $('sharedDetailTitle').textContent=group.name;$('sharedDetailMembers').replaceChildren(...group.members.map(person=>node('li',personLabel(person)+(person.profileId===owner?' · you':''))));
    $('sharedDetailInvites').replaceChildren(...group.invites.map(person=>{
      const li=node('li',personLabel(person));
      // Server remains authoritative about whether this actor may revoke this invitation.
      if(group.ownerId===owner||person.invitedBy===owner)li.append(button('Cancel invitation',()=>openRevoke(group,person),'text-button'));
      return li;
    }));
    $('sharedManageActions').hidden=!data.groupManagement;$('deleteSharedGroup').hidden=group.ownerId!==owner;
    if(!group.invites.length)$('sharedDetailInvites').append(node('li','No pending invitations.'));
  }
  function openDetail(id,event){
    if(!ready()||!data.groups.some(group=>group.id===id)){unavailable();return;}
    detailId=id;paintDetail();$('sharedDetailError').textContent='';
    if(!$('sharedDetailDialog').open)openDialog($('sharedDetailDialog'),event);
  }
  function openManage(group,hidden){
    if(!ready()||!data.groupManagement)return;
    if(hidden==='delete'&&group.ownerId!==owner)return;
    $('sharedDetailDialog').close();reset(hidden==='delete'?'deleteGroup':'hideGroup');
    draft.groupId=group.id;draft.version=group.version;draft.hidden=hidden;draft.managementName=group.name;
    $('sharedGroupTitle').textContent=hidden==='delete'?'Delete empty group?':hidden?'Hide this group?':'Restore this group?';
    $('sharedGroupNote').textContent=hidden==='delete'?'Only the owner can delete a group without any saved expenses or payments.':'This changes only your list. Membership and all balances are kept.';
    $('sharedResponseReview').hidden=false;$('sharedResponseReview').append(node('h3',group.name));
    if(hidden==='delete'){
      $('sharedDeleteRow').hidden=false;$('sharedDeleteName').required=true;
      $('sharedResponseReview').append(node('p','This removes the empty group and its invitations for everyone and discards this device’s unsaved draft. Financial history blocks deletion.'));
    }
    $('sharedReviewStatus').textContent=hidden==='delete'?'Good to go deletes this empty group.':hidden?'Good to go hides the group. Restore it later from Hidden groups.':'Good to go restores the group to your list.';
    paintConfirmation();
  }
  function openRevoke(group,invite){
    $('sharedDetailDialog').close();reset('revoke');draft.groupId=group.id;draft.version=group.version;draft.invite=invite;
    $('sharedGroupTitle').textContent='Cancel this invitation?';$('sharedResponseReview').hidden=false;
    $('sharedResponseReview').append(node('p',`${group.name} · @${invite.handle}`));$('sharedReviewStatus').textContent='Good to go withdraws the pending invitation.';
  }
  function addPerson(person,spokenName=nextSpokenPerson(draft)){
    if(!draft||draft.saving)return;
    if(spokenName&&(!draft.spokenPeople?.includes(spokenName)||draft.people.some(p=>p.spokenName===spokenName)||draft.selfNames?.includes(spokenName)))throw Error('This spoken person has already been resolved. Update the review to change them.');
    if(person.id===owner){
      const name=spokenName;
      if(draft.kind!=='create'||!name)throw Error('You are already included as the group creator or member.');
      (draft.selfNames??=[]).push(name);draft.unresolved.delete(person.handle);$('sharedUsername').value='';changed();paintPeople();$('sharedLookupResult').replaceChildren();return;
    }
    if(draft.people.some(p=>p.id===person.id))throw Error('That person is already in this review.');
    const group=data.groups.find(g=>g.id===draft.groupId);
    if(group?.members.some(p=>p.profileId===person.id)||group?.invites.some(p=>p.profileId===person.id))throw Error('That person has already joined or been invited.');
    if(draft.people.length>=19)throw Error('Invite up to 19 people.');
    if(draft.spokenPeople?.length&&!spokenName)throw Error('All named people have been linked.');
    draft.unresolved.delete(person.handle);draft.people.push({...person,spokenName});$('sharedUsername').value='';changed();paintPeople();$('sharedLookupResult').replaceChildren();
  }
  async function lookup(handle,auto=false,{spokenName:suggestedName,expectedId}={}){
    if(!draft||draft.saving)return;
    const review=draft,ticket=epoch,turn=++lookupTurn,accountId=owner;
    review.lookupCount=(review.lookupCount||0)+1;paintConfirmation();
    $('sharedLookupStatus').textContent='Finding the exact username…';$('sharedLookupResult').replaceChildren();
    try{
      const key=exactHandle(handle),cached=auto&&review.checkedAccounts?.get(key);
      const {person}=cached?{person:cached}:await client.call({action:'lookup',handle:key});
      if(!current(ticket,accountId)||draft!==review||turn!==lookupTurn)return;
      if(!person)throw Error('No account has that username. Check the exact @username.');
      if(person.handle!==key)throw Error('The username could not be verified. Check the exact account again.');
      if(expectedId&&person.id!==expectedId)throw Error('That username changed accounts. Check the intended person before continuing.');
      (review.checkedAccounts??=new Map()).set(key,person);
      $('sharedLookupStatus').textContent='';
      if(auto){
        const name=suggestedName||review.spokenPeople?.find(n=>{try{return exactHandle(n)===person.handle;}catch{return false;}});
        if(!review.unresolved.has(person.handle)&&!name)return false;
        if(person.id===owner&&!name&&!nextSpokenPerson(review)){review.unresolved.delete(person.handle);paintPeople();return true;}
        addPerson(person,name);return true;
      }
      const spokenName=suggestedName||nextSpokenPerson(review);
      const add=button(spokenName?'Link @'+person.handle+' to '+spokenName:'Add to review',()=>{
        if(draft!==review || spokenName!==nextSpokenPerson(review)){error('Find the username again to check the selected person.');return;}
        try{addPerson(person,spokenName);void resolveSpoken(review);}catch(err){error(err.message);}
      });
      $('sharedLookupResult').append(node('p',personLabel(person)),add);
      if(suggestedName){
        $('sharedLookupStatus').textContent='Is @'+person.handle+' the right account for '+suggestedName+'?';
        $('sharedLookupResult').append(button('Use a different username',()=>{if(draft!==review)return;lookupTurn++;$('sharedLookupResult').replaceChildren();$('sharedUsername').value='';paintConfirmation();$('sharedLookupStatus').textContent='Enter the exact @username for '+suggestedName+'.';$('sharedUsername').focus();},'text-button'));
      }
    }catch(err){if(current(ticket,accountId)&&draft===review&&turn===lookupTurn){$('sharedLookupStatus').textContent=err.message;}throw err;}
    finally{review.lookupCount--;if(draft===review)paintConfirmation();}
  }
  async function resolveSpoken(review){
    if(draft!==review||review.saving||review.wordsChanged||review.resolvingSpoken)return;
    review.resolvingSpoken=true;review.spokenLookups??=new Set();
    try{
      while(draft===review&&!review.saving&&!review.wordsChanged&&!$('sharedUsername').value.trim()){
        const name=nextSpokenPerson(review);if(!name||review.spokenLookups.has(name))break;
        review.spokenLookups.add(name);
        if(review.spokenPeople.filter(n=>normalizedName(n)===normalizedName(name)).length>1){review.blocked=true;error('That name was repeated. Use a distinct @username for each person, then update the review.');paintPeople();break;}
        const options=spokenAccountOptions(name,data.groups,getProfile());
        if(options.matches.length>1){
          $('sharedLookupStatus').textContent='Which account did you mean by '+name+'?';$('sharedLookupResult').replaceChildren();
          for(const p of options.matches)$('sharedLookupResult').append(button('Use @'+p.handle+' for '+name,()=>{if(draft!==review||nextSpokenPerson(review)!==name)return;void lookup(p.handle,true,{spokenName:name,expectedId:p.id}).then(()=>resolveSpoken(review)).catch(()=>{});}));
          break;
        }
        const match=options.matches[0],handle=match?.handle||options.handle;
        if(!handle){$('sharedLookupStatus').textContent='What is the exact @username for '+name+'?';break;}
        const automatic=Boolean(options.explicit||options.knownExact),turn=lookupTurn;
        if(!automatic)$('sharedUsername').value='@'+handle;
        try{const added=await lookup(handle,automatic,{spokenName:name,expectedId:match?.id});if(!added)break;}
        catch{if(draft===review&&!review.wordsChanged&&lookupTurn===turn+1)$('sharedLookupStatus').textContent='Could not verify @'+handle+' for '+name+'. Check their username or use Find to retry.';break;}
      }
    }finally{review.resolvingSpoken=false;}
  }
  async function confirm(event){
    event.preventDefault();if(!draft||draft.saving||draft.created)return;
    const review=draft,ticket=epoch,accountId=owner;
    try{
      const issue=confirmationIssue(review);
      if(issue){
        if(issue.target==='sharedVoiceWords')$('sharedVoiceDetails').open=true;
        $(issue.target).focus();
        throw Error(issue.message);
      }
      let command=review.payload;
      if(!command){
        command=review.kind==='hideGroup'?{action:'hideGroup',groupId:review.groupId,version:review.version,hidden:review.hidden,requestId:review.requestId}
          :review.kind==='deleteGroup'?{action:'deleteGroup',groupId:review.groupId,version:review.version,requestId:review.requestId}
          :review.kind==='create'?{action:'create',name:sharedGroupName($('sharedGroupName').value),invitees:review.people.map(({id,handle})=>({id,handle})),requestId:review.requestId}
          :review.kind==='invite'?{action:'invite',groupId:review.groupId,version:review.version,invitees:review.people.map(({id,handle})=>({id,handle})),requestId:review.requestId}
          :review.kind==='respond'?{action:'respond',inviteId:review.invite.id,version:review.invite.version,decision:review.decision,requestId:review.requestId}
          :{action:'revoke',groupId:review.groupId,inviteId:review.invite.id,version:review.version,requestId:review.requestId};
        review.payload=sharedRequest(command);
      }
      review.aiController?.abort();review.aiController=null;
      review.saving=true;error('');paintConfirmation();for(const control of $('sharedGroupDialog').querySelectorAll('button,input,select,textarea'))control.disabled=true;
      const result=await client.call(command);
      if(!current(ticket,accountId)||draft!==review)return;
      if(review.expenseNotes?.length){
        const ids=new Map(review.people.map(p=>[p.spokenName,p.id]));
        ids.set('@me',accountId);for(const name of review.selfNames||[])ids.set(name,accountId);
        const rows=review.expenseNotes.map(e=>({description:e.description,amountText:e.amountText,payer:ids.get(e.payer)||'',participants:e.participants.map(n=>ids.get(n)),split:e.split?mapSplit(e.split,n=>ids.get(n)):null,date:review.date,...(e.sourceText?{sourceText:e.sourceText}:{}),...(e.issue?{issue:e.issue,mustReview:e.mustReview??true}:{})}));
        // Membership changes before acceptance. The ledger validates the current version on review.
        const key='voicesplit:shared-review:'+accountId+':'+result.groupId;
        try{
          if(!result?.groupId || !storage)throw Error();
          if(!storage.getItem(key))storage.setItem(key,JSON.stringify({requestId:uuid(),version:null,rows,payload:null}));
        }catch{
          review.created=true;
          throw Error('The group was created. Keep this review open and copy the expense details. This browser could not keep the drafts.');
        }
      }
      if(review.kind==='deleteGroup')try{storage?.removeItem('voicesplit:shared-review:'+owner+':'+review.groupId);}catch{}
      $('sharedGroupDialog').close();if(draft===review)draft=null;$('sharedGroupsStatus').textContent=review.kind==='respond'?(review.decision==='accept'?'Invitation accepted.':'Invitation declined.'):'Shared group changes saved.';
      await refresh();
      if(current(ticket,accountId)&&review.expenseNotes?.length){
        const created=data.groups.find(group=>group.id===result.groupId);
        if(created&&ledger&&!draft)ledger.open(created,'','entry');
      }
    }catch(err){
      if(current(ticket,accountId)&&draft===review){error(err.message);$('sharedReloadReview').hidden=err.status!==409;}
    }finally{
      if(draft===review){
        review.saving=false;
        for(const control of $('sharedGroupDialog').querySelectorAll('button,input,select,textarea'))control.disabled=Boolean(review.created);
        if(review.created)$('closeSharedGroup').disabled=false;
        else paintPeople();
      }
    }
  }
  async function offer(text,originGroupId=null,provided=null,checkedAccounts=null,retained=null){
    const ticket=epoch,turn=++voiceTurn,retainedRequest=retained?.requestId;
    if(!/\b(?:create|make|start|naya)\b|बनाओ|बना दो/iu.test(text)&&sharedVoiceCommand(text,{...data,selectedGroupId:originGroupId})?.kind!=='unsupported')await refresh();
    if(ticket!==epoch||turn!==voiceTurn||!ready()||retained&&(draft!==retained||retained.requestId!==retainedRequest))return false;
    if(originGroupId&&!data.groups.some(group=>group.id===originGroupId)){
      $('sharedGroupDialog').close();unavailable();return false;
    }
    const parsed=provided||sharedVoiceCommand(text,{...data,selectedGroupId:originGroupId});if(!parsed)return false;
    const retainedName=retained&&$('sharedGroupName').value;
    trace('group_review',{transcript:text,kind:parsed.kind,rows:{name:parsed.name,people:parsed.spokenPeople||parsed.handles,issue:parsed.issue,blocked:parsed.blocked}});
    if(parsed.kind==='respond'&&parsed.inviteId){openResponse(data.invitations.find(i=>i.id===parsed.inviteId),parsed.decision);}
    else reset(parsed.kind==='respond'?'invite':parsed.kind);
    if(checkedAccounts)draft.checkedAccounts=new Map(checkedAccounts);
    if(retained?.kind===parsed.kind){
      draft.checkedAccounts=new Map(retained.checkedAccounts||[]);
      const mentioned=name=>parsed.spokenPeople?.some(p=>normalizedName(p)===normalizedName(name));
      draft.people=retained.people.filter(p=>parsed.keepMembers||(p.spokenName?mentioned(p.spokenName):parsed.handles.includes(p.handle)));
      draft.selfNames=(retained.selfNames||[]).filter(name=>parsed.keepMembers||mentioned(name));
    }
    const review=draft;review.needsIntent=Boolean(parsed.needsIntent||parsed.keepMembers&&retained?.needsIntent);$('confirmSharedIntent').hidden=!review.needsIntent;$('confirmSharedIntent').onclick=()=>{if(draft!==review||review.saving)return;review.needsIntent=false;$('confirmSharedIntent').hidden=true;changed();error('New group selected. Check its name and link each person to their exact @username.');};review.spokenPeople=parsed.spokenPeople;review.expenseNotes=parsed.expenseNotes;review.date=today();review.wordsRepresentation=sharedWords(text);review.blocked=Boolean(parsed.blocked);review.needsPeople=Boolean(parsed.needsPeople);review.unresolved=new Set(parsed.handles);for(const person of review.people)review.unresolved.delete(person.handle);review.parsedName=parsed.name;paintPeople();$('sharedVoiceDetails').hidden=false;$('sharedVoiceWords').value=review.wordsRepresentation.shown;
    if(parsed.kind==='create')$('sharedGroupName').value=retained&&(parsed.keepMembers||parsed.name===retained.parsedName)?retainedName:parsed.name;
    review.originGroupId=originGroupId;
    if(parsed.kind==='invite'&&originGroupId)lockInviteGroup(originGroupId);
    else if(parsed.groupId)targetGroup(parsed.groupId);
    paintConfirmation();
    if(parsed.issue)error(parsed.issue);
    const repeatedPeople=parsed.spokenPeople&&new Set(parsed.spokenPeople.map(normalizedName)).size!==parsed.spokenPeople.length;
    if(repeatedPeople){review.blocked=true;error('That name was repeated. Use a distinct @username for each person, then update the review.');paintPeople();}
    if(parsed.kind==='respond'&&!parsed.inviteId){review.blocked=true;error(parsed.issue+' Choose Accept or Decline from your invitations list.');return true;}
    const understanding=!repeatedPeople&&!provided&&interpret&&parsed.kind==='create'&&sharedFinanceIntent(text)!=='info';
    function reveal(){if(draft!==review)return;$('sharedGroupPending').hidden=true;$('sharedGroupForm').hidden=false;$('sharedVoiceDetails').hidden=false;}
    if(understanding){
      $('sharedGroupPending').hidden=false;$('sharedGroupForm').hidden=true;$('sharedVoiceDetails').hidden=true;
      $('continueSharedGroup').onclick=()=>{if(draft!==review||review.saving)return;review.skipUnderstanding=true;changed();reveal();void resolveSpoken(review);};
    }
    const failed=[];
    for(const handle of parsed.handles){
      if(draft!==review)break;
      if(!review.unresolved.has(handle))continue;
      try{await lookup(handle,true);}catch{if(draft===review)failed.push(handle);}
    }
    if(understanding&&!review.skipUnderstanding&&draft===review){
      const snapshot=review.requestId,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),17000);
      review.aiController=controller;error(parsed.issue||'Understanding your words… You can edit any details now.');
      void abortable(()=>interpret(sharedAIContext(text,data.groups,null,owner),controller.signal),controller.signal).then(response=>{
        if(draft!==review||review.saving||review.requestId!==snapshot||controller.signal.aborted||!current(ticket,owner))return;
        const proposal=response?.result&&sharedAIResult(response.result,text,null,owner);
        if(!proposal||proposal.kind!=='create')throw Error('Review needed.');
        if(parsed.spokenPeople?.some(n=>!proposal.spokenPeople.some(p=>p.toLowerCase()===n.toLowerCase()))||(parsed.name&&proposal.name!==parsed.name)||(parsed.expenseNotes?.length||0)>(proposal.expenseNotes?.length||0))throw Error('Review needed.');
        if(parsed.spokenPeople?.length&&!parsed.blocked&&proposal.spokenPeople.length!==parsed.spokenPeople.length)throw Error('Review the group members explicitly.');
        proposal.expenseNotes=mergeSharedAIFields(parsed.expenseNotes||[],proposal.expenseNotes||[]);proposal.needsIntent ||= review.needsIntent;
        trace('shared_interpretation_complete',{kind:'create',rows:proposal});void offer(text,originGroupId,proposal,review.checkedAccounts,review).catch(err=>error(err.message));
      }).catch(()=>{if(draft===review&&!review.saving&&review.requestId===snapshot)error(parsed.issue||'Your words and details are kept. Complete the group name, exact accounts and expense details below.');}).finally(()=>{clearTimeout(timer);if(draft===review){reveal();void resolveSpoken(review);}});
    }
    else void resolveSpoken(review);
    if(draft===review&&failed.length){$('sharedUsername').value='@'+failed[0];error('Some usernames need review. Resolve each pending person, or remove a mistaken username explicitly.');}
    return true;
  }
  function unavailable(){
    $('sharedGroupsStatus').textContent='Refresh your shared groups to check access before continuing.';
  }
  function reviewRecording(groupId,{text='',error:recordingError,captureNotice=''}){
    const group=data.groups.find(item=>item.id===groupId);
    if(!ready()||!ledger||!group){unavailable();return;}
    if(recordingError){ledger.open(group,'','entry',recordingError+' Enter the expense below or try speaking again.');return;}
    const [addressed]=addressedGroups(text,data.groups);
    if(addressed&&addressed.id!==groupId&&addressed.name.toLowerCase()!==group.name.toLowerCase()){
      ledger.open(group,'','entry',`You started in ${group.name}. To record in ${addressed.name}, open that group. You can retry here for ${group.name}.`);
      return;
    }
    if(offerVoice(text,groupId,captureNotice))return;
    ledger.open(group,text,'expense',captureNotice);
  }
  function interpretHome(text,notice){
    const controller=new AbortController(),ticket=epoch,turn=++voiceTurn,accountId=owner;homeTask?.abort();homeTask=controller;
    const wait=ledger.waiting(text,()=>{controller.abort();voiceTurn++;});
    const timer=setTimeout(()=>controller.abort(),17000);
    trace('shared_interpretation_started',{transcript:text});
    void abortable(()=>interpret(sharedAIContext(text,data.groups,null,owner),controller.signal),controller.signal).then(response=>{
      if(!current(ticket,accountId)||turn!==voiceTurn||!wait.current()||controller.signal.aborted)return;
      const value=response?.result;if(!value||value.kind==='unknown')throw Error('Review needed.');
      if(value.kind==='create_group'){const result=sharedAIResult(value,text,null,owner);wait.close();void offer(text,null,result).catch(err=>error(err.message));}
      else if(value.kind==='expense')ledger.interpreted(text,value);
      else throw Error('Review needed.');
    }).catch(()=>{if(current(ticket,accountId)&&turn===voiceTurn&&wait.current())wait.fail();}).finally(()=>{clearTimeout(timer);if(homeTask===controller)homeTask=null;});return true;
  }
  // A capture passes its group explicitly; a command from Home has no destination yet.
  function offerVoice(text,originGroupId=null,notice=''){
    if(!ready())return false;
    const command=sharedVoiceCommand(text,{...data,selectedGroupId:originGroupId});
    trace('routing',{transcript:text,kind:command?.kind||'finance',groupId:originGroupId||''});
    if(interpret&&ledger&&!originGroupId&&command?.kind!=='create'&&command?.kind!=='invite'&&command?.kind!=='respond'&&!addressedGroups(text,data.groups).length&&(sharedFinanceIntent(text)==='expense'||!sharedFinanceIntent(text)&&/\b(?:group|trip)\b|ग्रुप|ट्रिप|यात्रा/iu.test(text)))return interpretHome(text,notice);
    const exactInvitation=command?.kind==='invite'&&command.handles.length&&/^(?:please )?(?:invite|add|include)\b/iu.test(text.trim());
    if(command?.kind!=='create'&&!exactInvitation&&ledger?.route(text,originGroupId,originGroupId?false:allowUnqualified(text),notice))return true;
    if(!command && !originGroupId && allowUnqualified(text) && text.trim()){
      return ledger?.route(text,null,true,notice,'info')??false;
    }
    if(!command||(originGroupId&&command.kind==='unsupported'))return false;
    void offer(text,originGroupId).catch(err=>error(err.message));return true;
  }
  $('sharedGroupForm').onsubmit=confirm;
  $('lookupSharedUsername').onclick=()=>void lookup($('sharedUsername').value).catch(()=>{});
  $('sharedUsername').oninput=()=>{if(draft?.saving)return;lookupTurn++;changed();$('sharedLookupResult').replaceChildren();};
  $('sharedDeleteName').oninput=()=>{if(!draft||draft.saving)return;changed();};
  $('sharedGroupName').oninput=()=>{if(draft?.saving)return;changed();};
  $('sharedTarget').onchange=()=>{if(!draft||draft.saving)return;targetGroup($('sharedTarget').value);paintPeople();};
  $('sharedVoiceWords').oninput=()=>{if(!draft||draft.saving)return;lookupTurn++;draft.wordsChanged=true;draft.blocked=true;changed();error('Words changed. Update review before saving.');};
  $('sharedVoiceForm').onsubmit=event=>{event.preventDefault();if(draft?.saving)return;const retained=draft,text=editedSharedWords($('sharedVoiceWords').value,draft?.wordsRepresentation||sharedWords(''));const recovery=retained?.kind==='create'&&!sharedVoiceCommand(text,data)?recoverCreate(text):null;void offer(text,draft?.originGroupId,recovery,null,retained).catch(err=>error(err.message));};
  $('closeSharedGroup').onclick=()=>{if(!draft?.saving)$('sharedGroupDialog').close();};
  $('sharedGroupDialog').addEventListener('close',()=>{if($('sharedGroupDialog').open)return;draft?.aiController?.abort();lookupTurn++;voiceTurn++;draft=null;});
  $('sharedGroupDialog').addEventListener('cancel',event=>{if(draft?.saving)event.preventDefault();});
  function openDetailLedger(intent){
    const group=data.groups.find(g=>g.id===detailId);
    if(!group||!ledger)return;
    ledger.open(group,'',intent);
  }
  $('speakSharedDetail').onclick=()=>{
    const group=data.groups.find(g=>g.id===detailId);
    if(!group||!startVoice)return;
    voiceTurn++;
    startVoice(group.id,group.name);
  };
  $('addSharedExpense').onclick=()=>openDetailLedger('entry');
  $('openSharedLedger').onclick=()=>openDetailLedger('ledger');
  $('sharedDetailDialog').addEventListener('close',()=>{if(!$('sharedDetailDialog').open){detailId=null;voiceTurn++;}});
  $('closeSharedDetail').onclick=()=>{$('sharedDetailDialog').close();detailId=null;};
  $('hideSharedGroup').onclick=()=>{const group=data.groups.find(g=>g.id===detailId);if(group)openManage(group,true);};
  $('deleteSharedGroup').onclick=()=>{const group=data.groups.find(g=>g.id===detailId);if(group)openManage(group,'delete');};
  $('inviteSharedPeople').onclick=event=>{openInvite(detailId,event);};
  $('refreshSharedGroups').onclick=()=>void refresh();
  $('sharedReloadReview').onclick=async()=>{
    const review=draft;await refresh();if(!review||draft!==review)return;
    if(review.groupId){const group=[...data.groups,...(data.hiddenGroups||[])].find(g=>g.id===review.groupId);if(!group){error('You no longer have access to this group.');return;}review.version=group.version;}
    if(review.kind==='respond'){const invite=data.invitations.find(i=>i.id===review.invite.id);if(!invite){error('This invitation is no longer pending.');return;}review.invite=invite;}
    changed();error('Latest details loaded. Check this review before choosing Good to go.');
  };
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden){void refresh();ledger?.refresh();}});
  return {get listed(){return ready()&&owner===getProfile().id&&listed;},sync,refresh,openCreate,openNamed(name){
      const matches=data.groups.filter(g=>g.name.toLowerCase()===name);
      if(matches.length!==1)return false;
      openDetail(matches[0].id);return true;
    },reviewInvoice(group,value){ledger?.reviewInvoice(group,value);},cancelVoice(){homeTask?.abort();draft?.aiController?.abort();ledger?.cancelInterpretation();voiceTurn++;},offerVoice,reviewRecording,openInvite,openDetail,hearingNames:groupId=>data.groups.filter(g=>!groupId||g.id===groupId).flatMap(g=>[...g.members,...(g.guests||[])].map(p=>[p.displayName||'',p.handle])),
    dispose(){homeTask?.abort();draft?.aiController?.abort();ledger?.reset();epoch++;client.cancel();if(timer!==null)stopEvery(timer);draft=null;data={groups:[],invitations:[]};$('sharedGroupDialog').close();$('sharedDetailDialog').close();render();}};
}
