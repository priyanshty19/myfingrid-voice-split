// First-visit coach marks (owner request, 9 December 2026): a short tour that points at the main controls, once per
// browser. “Show the quick tour” in About & privacy replays it. A step whose control isn't on screen (phone or desktop
// layout, Business mode) is skipped. The tour is a modal dialog, so focus stays in it; Escape or Skip ends it.
export const COACH_KEY='myfingrid-voice-split:coach';
export const COACH_STEPS=[
  {target:'#sharedGroupsPanel',title:'Your groups',text:'Create a shared group and invite friends by username. They join after accepting. Open a group to add expenses and see balances.'},
  {target:'#addExpenseButton',title:'Dictate or type',text:'Open the command field and use Wispr Flow to dictate, or type your command. Check the words before continuing.'},
  {target:'#typeCommand',title:'Or type it',text:'Prefer typing? The same sentence works here, in English, Hindi or Hinglish.'},
  {target:null,title:'Nothing saves on its own',text:'Every entry opens a review first. Only Good to go saves the reviewed change.'}
];
// Storage that can't be read (blocked or private mode) shows the tour; there is nothing to remember it with.
export function coachDone(storage){try{return storage?.getItem(COACH_KEY)==='done';}catch{return false;}}
// Where the card goes: below the highlighted control, else above it, else pinned to the bottom of the screen; centred
// when there is nothing to highlight. Always inside the viewport, `gap` from its edges.
export function placeCard(spot,card,view,gap=12){
  const clamp=(value,max)=>Math.max(gap,Math.min(value,max-gap));
  if(!spot)return {top:clamp((view.height-card.height)/2,view.height-card.height),left:clamp((view.width-card.width)/2,view.width-card.width)};
  const left=clamp(spot.left+spot.width/2-card.width/2,view.width-card.width);
  if(spot.top+spot.height+gap+card.height<=view.height-gap)return {top:spot.top+spot.height+gap,left};
  if(spot.top-gap-card.height>=gap)return {top:spot.top-gap-card.height,left};
  return {top:Math.max(gap,view.height-card.height-gap),left};
}
export function startCoachTour(doc,{storage,steps=COACH_STEPS}={}){
  const win=doc.defaultView,find=selector=>selector&&doc.querySelector(selector);
  const onScreen=el=>Boolean(el)&&el.getClientRects().length>0&&win.getComputedStyle(el).visibility!=='hidden';
  const list=steps.filter(step=>!step.target||onScreen(find(step.target)));
  if(!list.length||doc.querySelector('dialog[open]'))return null;
  const dialog=doc.createElement('dialog');
  dialog.className='coach';dialog.setAttribute('aria-labelledby','coachTitle');dialog.setAttribute('aria-describedby','coachText');
  dialog.innerHTML='<div class="coach-spot" aria-hidden="true"></div><section class="coach-card"><p id="coachCount" class="coach-count"></p><h2 id="coachTitle"></h2><p id="coachText"></p><div class="coach-actions"><button type="button" class="text-button" data-coach="skip">Skip tour</button><span><button type="button" class="button" data-coach="back">Back</button><button type="button" class="button primary" data-coach="next">Next</button></span></div></section>';
  const part=selector=>dialog.querySelector(selector),spot=part('.coach-spot'),card=part('.coach-card');
  let index=0,target=null;
  function place(){
    const view={width:win.innerWidth,height:win.innerHeight},pad=6,r=target?.getBoundingClientRect();
    const box=r?{top:r.top-pad,left:r.left-pad,width:r.width+pad*2,height:r.height+pad*2}:null;
    // With nothing to highlight the spot shrinks to a point: its shadow still dims the page.
    Object.assign(spot.style,box?{top:box.top+'px',left:box.left+'px',width:box.width+'px',height:box.height+'px'}:{top:view.height/2+'px',left:view.width/2+'px',width:'0px',height:'0px'});
    const at=placeCard(box,{width:card.offsetWidth,height:card.offsetHeight},view);
    card.style.top=at.top+'px';card.style.left=at.left+'px';
  }
  function show(i){
    index=i;const step=list[i];target=find(step.target)||null;
    part('#coachCount').textContent=`${i+1} of ${list.length}`;part('#coachTitle').textContent=step.title;part('#coachText').textContent=step.text;
    part('[data-coach=back]').hidden=i===0;part('[data-coach=next]').textContent=i===list.length-1?'Got it':'Next';
    target?.scrollIntoView({block:'center',inline:'nearest'});place();part('[data-coach=next]').focus();
  }
  function end(){
    try{storage?.setItem(COACH_KEY,'done');}catch{/* Not remembered; the tour shows again next visit. */}
    win.removeEventListener('resize',place);win.removeEventListener('scroll',place,true);
    if(dialog.open)dialog.close();dialog.remove();
  }
  dialog.addEventListener('click',event=>{
    const action=event.target.closest?.('[data-coach]')?.dataset.coach;
    if(action==='skip')end();else if(action==='back')show(index-1);else if(action==='next'){if(index===list.length-1)end();else show(index+1);}
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();end();});
  win.addEventListener('resize',place);win.addEventListener('scroll',place,true);
  doc.body.append(dialog);dialog.showModal();show(0);
  return {end};
}
