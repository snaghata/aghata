import { preferences } from '../model/preferences.js?h=802313feef0a32f7';
import { saveTheme } from '../storage/preferences.js?h=74cce247c8028857';

// Two scrolling boxes used by every sound menu: KAARNAS SOUNDS (made and
// saved on this device) and SAMULIS SOUNDS (the app's samulis/ folder).
// Small ABC / NEWEST buttons above each box's top right corner change its
// order; the choice is remembered per box for all menus.
// Item: {name, created, selected, action, remove?, move?}. An item with remove
// can be dragged to the menu's trash, which asks before deleting it; one with
// move can be dropped on the other box (KAARNAS SOUNDS <-> SAMULIS SOUNDS).
// On touch the drag starts sideways, so up/down still scrolls.
// DRUM's kit menu calls them KAARNAS KITS and SAMULIS KITS.
const BOXES=[['own','KAARNAS'],['samuli','SAMULIS']];

function sortItems(items,order){
 return [...items].sort(order==='newest'?(a,b)=>(b.created||0)-(a.created||0)||a.name.localeCompare(b.name,undefined,{numeric:true}):(a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
}

function dragItem(button,item,box){
 let start=null,ghost=null,trash=null,other=null,over=null,dragged=false;
 const targets=()=>[trash,other].filter(Boolean);
 const finish=()=>{ghost?.remove();ghost=null;for(const t of targets())t.classList.remove('trash-ready','trash-over','drop-ready','drop-over');start=null;over=null;};
 button.addEventListener('pointerdown',e=>{if(e.button)return;start={id:e.pointerId,x:e.clientX,y:e.clientY,mouse:e.pointerType==='mouse'};dragged=false;});
 button.addEventListener('pointermove',e=>{
  if(!start||e.pointerId!==start.id)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  if(!ghost){
   if(Math.hypot(dx,dy)<10)return;
   const menu=button.closest('[role=dialog]');
   trash=item.remove?menu?.querySelector('.menu-trash'):null;
   other=item.move?[...(menu?.querySelectorAll('.sound-box')||[])].find(list=>list.dataset.box!==box):null;
   if(!targets().length||(!start.mouse&&Math.abs(dy)>Math.abs(dx))){start=null;return;}
   button.setPointerCapture(e.pointerId);dragged=true;
   ghost=document.createElement('div');ghost.className='sound-drag';ghost.textContent=item.name;document.body.append(ghost);
   trash?.classList.add('trash-ready');other?.classList.add('drop-ready');
  }
  e.preventDefault();ghost.style.left=`${e.clientX}px`;ghost.style.top=`${e.clientY}px`;
  const hit=document.elementFromPoint(e.clientX,e.clientY);
  over=trash&&hit?.closest('.menu-trash')===trash?trash:other&&hit?.closest('.sound-box')===other?other:null;
  trash?.classList.toggle('trash-over',over===trash);other?.classList.toggle('drop-over',over===other);
 });
 button.addEventListener('pointerup',async e=>{
  if(!start||e.pointerId!==start.id)return;const drop=ghost?over:null;finish();
  if(drop&&drop===trash&&confirm(`Delete "${item.name}"? This cannot be undone.`))await item.remove();
  else if(drop&&drop===other)await item.move();
 });
 button.addEventListener('pointercancel',finish);
 return ()=>{const was=dragged;dragged=false;return was;};
}

function itemButton(item,box){
 const button=document.createElement('button');button.type='button';button.className='menu-item';button.role='option';
 button.textContent=item.name;button.setAttribute('aria-selected',String(!!item.selected));
 const wasDragged=item.remove||item.move?dragItem(button,item,box):()=>false;
 if(item.remove||item.move)button.classList.add('menu-item-drag');
 button.onclick=()=>{if(wasDragged())return;item.action();};
 return button;
}

function note(text){const div=document.createElement('div');div.className='menu-heading';div.textContent=text;return div;}

function fillBox(list,items,order,empty){list.replaceChildren(...(items.length?sortItems(items,order).map(item=>itemButton(item,list.dataset.box)):[note(empty)]));}

// Renders both boxes into container; items = {own:[...], samuli:[...]};
// what: SOUNDS or KITS.
function renderSoundBoxes(container,items,empty={own:'nothing saved yet',samuli:'no sounds yet'},what='SOUNDS'){
 container.replaceChildren();container.classList.add('sound-boxes');
 for(const [key,owner] of BOXES){
  const title=`${owner} ${what}`;
  const head=document.createElement('div');head.className='sound-box-head';
  const label=document.createElement('b');label.textContent=title;
  const sorts=document.createElement('span');sorts.className='sound-sort';sorts.role='group';sorts.ariaLabel=`${title} order`;
  const list=document.createElement('div');list.className='menu-list sound-box';list.role='listbox';list.ariaLabel=title;list.dataset.box=key;
  for(const order of ['abc','newest']){
   const button=document.createElement('button');button.type='button';button.textContent=order;button.dataset.order=order;
   button.setAttribute('aria-pressed',String(preferences.soundSort[key]===order));
   button.onclick=()=>{preferences.soundSort={...preferences.soundSort,[key]:order};saveTheme();
    for(const b of sorts.children)b.setAttribute('aria-pressed',String(b.dataset.order===order));
    fillBox(list,items[key]||[],order,empty[key]);};
   sorts.append(button);
  }
  head.append(label,sorts);container.append(head,list);
  fillBox(list,items[key]||[],preferences.soundSort[key],empty[key]);
 }
}

// KAARNA / SAMULI save target beside a SAVE button: shown only where the
// samulis/ folder can be written (the Mac's work/serve.py); KAARNA again
// every time the menu opens.
function resetSaveTarget(group,show){
 group.hidden=!show;
 for(const b of group.querySelectorAll('button')){b.setAttribute('aria-pressed',String(b.dataset.target==='own'));b.onclick=()=>{for(const o of group.querySelectorAll('button'))o.setAttribute('aria-pressed',String(o===b));};}
}
function saveTarget(group){return !group.hidden&&group.querySelector('[aria-pressed=true]')?.dataset.target==='samuli'?'samuli':'own';}

function loadingBoxes(container,what){renderSoundBoxes(container,{own:[],samuli:[]},{own:'loading…',samuli:'loading…'},what);}

export { renderSoundBoxes, loadingBoxes, sortItems, resetSaveTarget, saveTarget };
