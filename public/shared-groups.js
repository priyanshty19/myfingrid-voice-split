import {money} from './domain.js';
import {createSharedLedger} from './shared-ledger-ui.js';
import {createSharedGroupsClient} from './shared-groups-client.js';
import {exactHandle,sharedGroupName,sharedRequest} from './shared-group-rules.js';
import {addressedGroups} from './shared-expense-voice.js';
import {sharedVoiceCommand} from './shared-group-voice.js';
const personLabel=person=>`${person.displayName||'Member'} · @${person.handle}`;
// Account groups never enter the device/anonymous ledger or its persona selection.
export function createSharedGroups({doc,getAccount,getProfile,openDialog,fetcher=fetch,uuid=()=>crypto.randomUUID(),every=setInterval,stopEvery=clearInterval,startVoice,allowUnqualified=()=>false,storage}){
  const $=id=>doc.getElementById(id),client=createSharedGroupsClient({getAccount,getProfile,fetcher});
  let listed=false,owner=null,epoch=0,data={groups:[],invitations:[]},refreshing=null,draft=null,lookupTurn=0,voiceTurn=0,detailId=null,timer=null;
  const ledger=startVoice?createSharedLedger({doc,client,getProfile,groups:()=>data.groups,openDialog,uuid,startVoice,storage,onSaved:refresh}):null;
  function node(tag,text,css){const el=doc.createElement(tag);el.textContent=text;if(css)el.className=css;return el;}
  function button(text,action,css='button'){const el=node('button',text,css);el.type='button';el.onclick=action;return el;}
  const ready=()=>Boolean(getAccount()?.signedIn&&getProfile()?.id&&getProfile()?.handle);
  const current=(ticket,accountId)=>ticket===epoch&&owner===accountId&&getProfile()?.id===accountId&&ready();
  function error(message){$('sharedGroupError').textContent=message;}
  function changed(){if(!draft||draft.saving)return;draft.requestId=uuid();draft.payload=null;error('');$('sharedReloadReview').hidden=true;}
  function paintPeople(){
    const waiting=[...(draft?.unresolved??[])].map(handle=>{const li=node('li','');li.append(node('span',`@${handle} · Needs exact account`),button(`Remove unresolved @${handle}`,()=>{if(!draft||draft.saving)return;draft.unresolved.delete(handle);if($('sharedUsername').value.trim().replace(/^@/u,'').toLowerCase()===handle)$('sharedUsername').value='';changed();paintPeople();},'text-button'));return li;});
    $('sharedSelectedPeople').replaceChildren(...waiting,...(draft?.people??[]).map(person=>{const li=node('li','');li.append(node('span',personLabel(person)),button(`Remove @${person.handle}`,()=>{if(!draft||draft.saving)return;draft.people=draft.people.filter(p=>p.id!==person.id);changed();paintPeople();},'text-button'));return li;}));
    $('sharedReviewStatus').textContent=draft?.kind==='create'?`You join as @${getProfile()?.handle}. ${draft.people.length} invitation${draft.people.length===1?'':'s'} will be sent. No expense is saved.`:draft?.kind==='invite'?`${draft.people.length} invitation${draft.people.length===1?'':'s'} to review.`:'';
  }
  function render(){
    $('groupCount').textContent=listed?String(data.groups.length):'';
    $('groups').replaceChildren(...data.groups.map(group=>button(group.name,()=>openDetail(group.id),'group-nav')));
    const positions=data.positions;
    const totals=$('sharedOverview');totals.replaceChildren();
    totals.hidden=!positions||!data.groups.length;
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
        return [button(change.title+' · '+money(change.amount)+' · '+group.name+' · '+change.kind,
          ()=>ledger?.open(group),'activity-row')];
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
        info.append(node('p',position.net===0?'Settled up':position.net>0?'You are owed '+money(position.net):'You owe '+money(-position.net)));
        if(position.pending)info.append(node('small',position.pending+' payment'+(position.pending===1?'':'s')+' to confirm'));
      }
      const actions=node('div','','shared-card-actions');
      if(ledger)actions.append(button('Add expense',()=>ledger.open(group,'','entry'),'button primary'));
      actions.append(button('View group',()=>openDetail(group.id)));
      row.append(info,actions);return row;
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
    epoch++;listed=false;ledger?.reset();owner=next;client.cancel();refreshing=null;data={groups:[],invitations:[]};draft=null;lookupTurn++;detailId=null;
    $('sharedGroupDialog').close();$('sharedDetailDialog').close();render();
    if(timer!==null){stopEvery(timer);timer=null;}
    if(!next){$('sharedGroupsStatus').textContent='Finish your profile to use shared groups.';return;}
    $('sharedGroupsStatus').textContent='Loading shared groups…';void refresh();
    // shortcut: visible-page polling; replace with private authenticated channels if immediate updates are needed.
    timer=every(()=>{if(!doc.hidden){void refresh();ledger?.refresh();}},30000);
  }
  function reset(kind,event){
    voiceTurn++;
    if(!ready())throw Error('Finish your account profile to use shared groups.');
    for(const control of $('sharedGroupDialog').querySelectorAll('button,input,select,textarea'))control.disabled=false;
    lookupTurn++;draft={kind,people:[],unresolved:new Set(),requestId:uuid(),payload:null,saving:false,blocked:false,groupId:null,version:null,invite:null};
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
    if(!group.invites.length)$('sharedDetailInvites').append(node('li','No pending invitations.'));
  }
  function openDetail(id,event){
    if(!ready()||!data.groups.some(group=>group.id===id)){unavailable();return;}
    detailId=id;paintDetail();$('sharedDetailError').textContent='';
    if(!$('sharedDetailDialog').open)openDialog($('sharedDetailDialog'),event);
  }
  function openRevoke(group,invite){
    $('sharedDetailDialog').close();reset('revoke');draft.groupId=group.id;draft.version=group.version;draft.invite=invite;
    $('sharedGroupTitle').textContent='Cancel this invitation?';$('sharedResponseReview').hidden=false;
    $('sharedResponseReview').append(node('p',`${group.name} · @${invite.handle}`));$('sharedReviewStatus').textContent='Good to go withdraws the pending invitation.';
  }
  function addPerson(person){
    if(!draft||draft.saving)return;
    if(person.id===owner)throw Error('You are already included as the group creator or member.');
    if(draft.people.some(p=>p.id===person.id))throw Error('That person is already in this review.');
    const group=data.groups.find(g=>g.id===draft.groupId);
    if(group?.members.some(p=>p.profileId===person.id)||group?.invites.some(p=>p.profileId===person.id))throw Error('That person has already joined or been invited.');
    if(draft.people.length>=19)throw Error('Invite up to 19 people.');
    draft.unresolved.delete(person.handle);draft.people.push(person);changed();paintPeople();$('sharedLookupResult').replaceChildren();$('sharedUsername').value='';
  }
  async function lookup(handle,auto=false){
    if(!draft||draft.saving)return;
    const review=draft,ticket=epoch,turn=++lookupTurn,accountId=owner;
    review.lookupCount=(review.lookupCount||0)+1;
    $('sharedLookupStatus').textContent='Finding the exact username…';$('sharedLookupResult').replaceChildren();
    try{
      const {person}=await client.call({action:'lookup',handle:exactHandle(handle)});
      if(!current(ticket,accountId)||draft!==review||turn!==lookupTurn)return;
      if(!person)throw Error('No account has that username. Check the exact @username.');
      $('sharedLookupStatus').textContent='';
      if(auto){if(!review.unresolved.has(person.handle))return;if(person.id===owner){review.unresolved.delete(person.handle);paintPeople();return;}addPerson(person);return;}
      $('sharedLookupResult').append(node('p',personLabel(person)),button('Add to review',()=>{try{addPerson(person);}catch(err){error(err.message);}}));
    }catch(err){if(current(ticket,accountId)&&draft===review&&turn===lookupTurn){$('sharedLookupStatus').textContent=err.message;error(err.message);}throw err;}
    finally{review.lookupCount--;}
  }
  async function confirm(event){
    event.preventDefault();if(!draft||draft.saving)return;
    const review=draft,ticket=epoch,accountId=owner;
    try{
      if(review.lookupCount>0)throw Error('Wait for the username lookup to finish before confirming.');
      if(review.unresolved.size)throw Error('Resolve or explicitly remove every pending username before confirming.');
      if(review.needsPeople&&!review.people.length)throw Error('Find and add the exact usernames before continuing.');
      if(review.blocked)throw Error('Edit your words and update the review before continuing.');
      if($('sharedUsername').value.trim())throw Error('Find and add the pending username before continuing.');
      let command=review.payload;
      if(!command){
        command=review.kind==='create'?{action:'create',name:sharedGroupName($('sharedGroupName').value),invitees:review.people.map(({id,handle})=>({id,handle})),requestId:review.requestId}
          :review.kind==='invite'?{action:'invite',groupId:review.groupId,version:review.version,invitees:review.people.map(({id,handle})=>({id,handle})),requestId:review.requestId}
          :review.kind==='respond'?{action:'respond',inviteId:review.invite.id,version:review.invite.version,decision:review.decision,requestId:review.requestId}
          :{action:'revoke',groupId:review.groupId,inviteId:review.invite.id,version:review.version,requestId:review.requestId};
        review.payload=sharedRequest(command);
      }
      review.saving=true;error('');for(const control of $('sharedGroupDialog').querySelectorAll('button,input,select,textarea'))control.disabled=true;
      await client.call(command);
      if(!current(ticket,accountId)||draft!==review)return;
      $('sharedGroupDialog').close();$('sharedGroupsStatus').textContent=review.kind==='respond'?(review.decision==='accept'?'Invitation accepted.':'Invitation declined.'):'Shared group changes saved.';
      await refresh();
    }catch(err){
      if(current(ticket,accountId)&&draft===review){error(err.message);$('sharedReloadReview').hidden=err.status!==409;}
    }finally{if(draft===review){review.saving=false;for(const control of $('sharedGroupDialog').querySelectorAll('button,input,select,textarea'))control.disabled=false;}}
  }
  async function offer(text,originGroupId=null){
    const ticket=epoch,turn=++voiceTurn;
    if(!/\b(?:create|make|start|naya)\b|बनाओ|बना दो/iu.test(text)&&sharedVoiceCommand(text,{...data,selectedGroupId:originGroupId})?.kind!=='unsupported')await refresh();
    if(ticket!==epoch||turn!==voiceTurn||!ready())return false;
    if(originGroupId&&!data.groups.some(group=>group.id===originGroupId)){
      $('sharedGroupDialog').close();unavailable();return false;
    }
    const parsed=sharedVoiceCommand(text,{...data,selectedGroupId:originGroupId});if(!parsed)return false;
    if(parsed.kind==='respond'&&parsed.inviteId){openResponse(data.invitations.find(i=>i.id===parsed.inviteId),parsed.decision);}
    else reset(parsed.kind==='respond'?'invite':parsed.kind);
    const review=draft;review.blocked=Boolean(parsed.blocked);review.needsPeople=Boolean(parsed.needsPeople);review.unresolved=new Set(parsed.handles);paintPeople();$('sharedVoiceDetails').hidden=false;$('sharedVoiceWords').value=text;
    if(parsed.kind==='create')$('sharedGroupName').value=parsed.name;
    review.originGroupId=originGroupId;
    if(parsed.kind==='invite'&&originGroupId)lockInviteGroup(originGroupId);
    else if(parsed.groupId)targetGroup(parsed.groupId);
    if(parsed.issue)error(parsed.issue);
    if(parsed.kind==='respond'&&!parsed.inviteId){review.blocked=true;error(parsed.issue+' Choose Accept or Decline from your invitations list.');return true;}
    const failed=[];
    for(const handle of parsed.handles){
      if(draft!==review)break;
      if(!review.unresolved.has(handle))continue;
      try{await lookup(handle,true);}catch{if(draft===review)failed.push(handle);}
    }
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
  // A capture passes its group explicitly; a command from Home has no destination yet.
  function offerVoice(text,originGroupId=null,notice=''){
    if(!ready())return false;
    const command=sharedVoiceCommand(text,{...data,selectedGroupId:originGroupId});
    const exactInvitation=command?.kind==='invite'&&command.handles.length&&/^(?:please )?(?:invite|add|include)\b/iu.test(text.trim());
    if(!exactInvitation&&ledger?.route(text,originGroupId,originGroupId?false:allowUnqualified(text),notice))return true;
    if(!command && !originGroupId && allowUnqualified(text) && text.trim()){
      return ledger?.route(text,null,true,notice,'info')??false;
    }
    if(!command||(originGroupId&&command.kind==='unsupported'))return false;
    void offer(text,originGroupId).catch(err=>error(err.message));return true;
  }
  $('sharedGroupForm').onsubmit=confirm;
  $('lookupSharedUsername').onclick=()=>void lookup($('sharedUsername').value).catch(()=>{});
  $('sharedUsername').oninput=()=>{if(draft?.saving)return;lookupTurn++;changed();$('sharedLookupResult').replaceChildren();};
  $('sharedGroupName').oninput=()=>{if(draft?.saving)return;changed();};
  $('sharedTarget').onchange=()=>{if(!draft||draft.saving)return;targetGroup($('sharedTarget').value);paintPeople();};
  $('sharedVoiceWords').oninput=()=>{if(!draft||draft.saving)return;draft.blocked=true;changed();error('Words changed. Update review before saving.');};
  $('sharedVoiceForm').onsubmit=event=>{event.preventDefault();if(draft?.saving)return;void offer($('sharedVoiceWords').value,draft?.originGroupId).catch(err=>error(err.message));};
  $('closeSharedGroup').onclick=()=>{if(!draft?.saving)$('sharedGroupDialog').close();};
  $('sharedGroupDialog').addEventListener('close',()=>{lookupTurn++;voiceTurn++;draft=null;});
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
  $('inviteSharedPeople').onclick=event=>{openInvite(detailId,event);};
  $('refreshSharedGroups').onclick=()=>void refresh();
  $('sharedReloadReview').onclick=async()=>{
    const review=draft;await refresh();if(!review||draft!==review)return;
    if(review.groupId){const group=data.groups.find(g=>g.id===review.groupId);if(!group){error('You no longer have access to this group.');return;}review.version=group.version;}
    if(review.kind==='respond'){const invite=data.invitations.find(i=>i.id===review.invite.id);if(!invite){error('This invitation is no longer pending.');return;}review.invite=invite;}
    changed();error('Latest details loaded. Check this review before choosing Good to go.');
  };
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden){void refresh();ledger?.refresh();}});
  return {get listed(){return ready()&&owner===getProfile().id&&listed;},sync,refresh,openCreate,openNamed(name){
      const matches=data.groups.filter(g=>g.name.toLowerCase()===name);
      if(matches.length!==1)return false;
      openDetail(matches[0].id);return true;
    },cancelVoice(){voiceTurn++;},offerVoice,reviewRecording,openInvite,openDetail,hearingNames:groupId=>data.groups.filter(g=>!groupId||g.id===groupId).flatMap(g=>g.members.map(p=>[p.displayName||'',p.handle])),
    dispose(){epoch++;client.cancel();if(timer!==null)stopEvery(timer);draft=null;data={groups:[],invitations:[]};render();}};
}
