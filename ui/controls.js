import { resumeAudio } from '../audio/context.js?h=c35d209509450bc6';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { preferences } from '../model/preferences.js?h=49163d8c1f01b730';
import { xy } from './coordinates.js?h=5eb520c557ca7699';
import { svg } from './svg.js?h=02bc7a6934c5b6a0';

function awaken(){resumeAudio();}

// Long press, shared by every control that has one: resetting a value,
// switching a ball on or off, selecting everything. It acts once per press,
// survives the small movements of a resting Pencil or finger (HOLD_SLOP CSS
// px) and gives way as soon as a real drag begins. A ring runs round the
// control while it is held and flashes when the action happens.
const HOLD_MS=450,HOLD_SLOP=6;

function holdMark(node){
 if(!(node instanceof SVGElement)){node.classList.add('holding');return {done(){node.classList.replace('holding','held');},remove(){node.classList.remove('holding','held');}};}
 const n=key=>Number(node.getAttribute(key)),b={x:n('x'),y:n('y'),w:n('width'),h:n('height')};
 const ring=node.classList.contains('knob-hit')?svg('circle',{cx:b.x+b.w/2,cy:b.y+b.h/2,r:Math.min(b.w,b.h)/2-2}):svg('rect',{x:b.x+2,y:b.y+2,width:Math.max(1,b.w-4),height:Math.max(1,b.h-4)});
 ring.setAttribute('class','hold-ring');ring.setAttribute('pathLength',1);node.after(ring);
 return {done(){ring.setAttribute('class','hold-ring hold-done');setTimeout(()=>ring.remove(),350);},remove(){if(!ring.classList.contains('hold-done'))ring.remove();}};
}

function createHold(action){
 let timer=0,start=null,mark=null,fired=false;
 const stop=()=>{clearTimeout(timer);timer=0;start=null;mark?.remove();mark=null;};
 return {
  begin(e,node){
   stop();fired=false;start={x:e.clientX,y:e.clientY};mark=holdMark(node);
   timer=setTimeout(()=>{timer=0;fired=true;mark.done();action();},HOLD_MS);
  },
  // True once the pointer has left the resting area (and the hold is over).
  moved(e){if(!start||fired)return false;if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<=HOLD_SLOP)return false;stop();return true;},
  end:stop,
  get fired(){return fired;}
 };
}

// `hold` is an optional second action for a long press; the tap action then
// does not run for that press.
function makeHit(v,b,label,action,hold=null){
 const h=svg('rect',{x:b.x,y:b.y,width:b.w,height:b.h,class:'hit',tabindex:'0',role:'button','aria-label':label});
 const press=hold?createHold(hold):null;let pointer=null;
 h.addEventListener('pointerdown',e=>{
  if(pointer!==null)return;
  e.preventDefault();e.stopPropagation();awaken();pointer=e.pointerId;
  h.classList.add('hit-active');h.setPointerCapture(pointer);press?.begin(e,h);
 });
 if(press)h.addEventListener('pointermove',e=>{if(pointer===e.pointerId)press.moved(e);});
 const end=e=>{
  if(pointer!==e.pointerId)return;
  pointer=null;h.classList.remove('hit-active');press?.end();
  if(e.type==='pointerup'){e.preventDefault();if(!press?.fired)action(e);}
 };
 h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);h.addEventListener('lostpointercapture',end);
 h.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();awaken();action(e);}});
 v.hits.append(h);return h;
}

// Long ranges are logarithmic unless `linear`: right for times and frequencies,
// but a value that runs through zero (or has a bar) would crawl near zero.
function range(min,max,step=1,linear=false){return{min,max,step,linear};}

// Doubles at even distances; `base` sets how soon the doubling begins.
function doubling(min,max,step,base){return {min,max,step,base};}

function encodeValue(spec,value){if(spec.base)return Math.log2(1+value/spec.base);const base=Math.max(spec.step*2,spec.min>0?spec.min:spec.step*2),log=!spec.linear&&(spec.max-spec.min)/spec.step>=64;return log?Math.sign(value)*Math.log2(1+Math.abs(value)/base):value;}

function decodeValue(spec,value){if(spec.base)return spec.base*(2**value-1);const base=Math.max(spec.step*2,spec.min>0?spec.min:spec.step*2),log=!spec.linear&&(spec.max-spec.min)/spec.step>=64;return log?Math.sign(value)*base*(2**Math.abs(value)-1):value;}

// The shared drag control for every numeric value (toolbar, ball table,
// sequencer, knobs, tempo). Right or up increases, left or down decreases;
// the dominant axis is chosen once the pointer has moved a few pixels and
// stays locked until release. Pointer capture keeps the drag going outside the
// control and off the screen edge. Movement is relative and velocity
// sensitive: slow movement is fine control, a fast flick covers much more of
// the range, so controls in corners need little room. A long press resets to
// the default; a tap keeps any single-tap action.
// `follow` (bar sliders): sideways the bar follows the pointer one to one;
// up and down stays velocity sensitive like the knobs, for fine control.
const FINE=.35,COARSE=5,ACCEL=1.8;

function dragHit(v,b,label,spec,get,set,options={}){
 const h=svg('rect',{x:b.x,y:b.y,width:b.w,height:b.h,class:'hit drag-hit',tabindex:'0',role:'slider','aria-label':label,'aria-valuemin':spec.min,'aria-valuemax':spec.max,'aria-valuenow':get()});let drag=null;
 const update=(n,fromDrag=false)=>{
  const val=clamp(Number((Math.round(n/spec.step)*spec.step).toFixed(10)),spec.min,spec.max);
  if(fromDrag&&drag.applied===val&&get()===val)return;
  set(val);h.setAttribute('aria-valuenow',val);
  if(fromDrag)drag.applied=val;
 };
 const reset=options.reset===undefined?null:()=>{const value=typeof options.reset==='function'?options.reset():options.reset;options.start?.();update(value);};
 const hold=reset?createHold(reset):null;
 h.addEventListener('pointerdown',e=>{
  if(drag)return;e.preventDefault();awaken();const p=xy(e,v);
  drag={id:e.pointerId,x:p.x,y:p.y,clientX:e.clientX,clientY:e.clientY,time:performance.now(),stamp:e.timeStamp,value:encodeValue(spec,get()),axis:null,last:null};
  h.setPointerCapture(e.pointerId);if(options.highlight!==false)h.classList.add('hit-active');hold?.begin(e,h);
 });
 h.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;e.preventDefault();if(hold?.fired)return;const p=xy(e,v);
  if(!drag.axis){
   if(Math.hypot(e.clientX-drag.clientX,e.clientY-drag.clientY)<=(hold?HOLD_SLOP:3))return;
   drag.axis=Math.abs(p.x-drag.x)>=Math.abs(drag.y-p.y)?'x':'y';hold?.end();options.start?.();
   // A bar's edge moves with the pointer, from where the drag was recognised.
   if(options.follow&&drag.axis==='x'){drag.last={x:p.x,y:p.y};return;}
   drag.last={x:drag.x,y:drag.y,clientX:drag.clientX,clientY:drag.clientY,stamp:drag.stamp};
  }
  const last=drag.last,now=e.timeStamp||performance.now(),dt=Math.max(4,now-(last.stamp??(now-16)));
  const d=drag.axis==='x'?p.x-last.x:last.y-p.y,screen=Math.abs(drag.axis==='x'?e.clientX-last.clientX:e.clientY-last.clientY);
  if(options.follow&&drag.axis==='x'){
   const low=encodeValue(spec,spec.min),high=encodeValue(spec,spec.max);
   drag.last={x:p.x,y:p.y};drag.value=clamp(drag.value+(p.x-last.x)/b.w*(high-low),low,high);update(decodeValue(spec,drag.value),true);return;
  }
  const speed=screen/dt,gain=clamp(FINE+speed*ACCEL,FINE,COARSE),span=encodeValue(spec,spec.max)-encodeValue(spec,spec.min);
  drag.value=clamp(drag.value+d/(Math.max(180,b.w*1.6)*(options.travelMultiplier||1))*span*gain,encodeValue(spec,spec.min),encodeValue(spec,spec.max));
  drag.last={x:p.x,y:p.y,clientX:e.clientX,clientY:e.clientY,stamp:now};
  update(decodeValue(spec,drag.value),true);
 });
 const end=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  hold?.end();if(e.type==='pointerup'&&!drag.axis&&!hold?.fired&&performance.now()-drag.time<500)options.tap?.();
  drag=null;h.classList.remove('hit-active');
 };
 h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);h.addEventListener('lostpointercapture',end);
 h.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();options.start?.();update(get()+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*spec.step);}else if(e.key==='Home'&&reset){e.preventDefault();reset();}});
 v.hits.append(h);return h;
}

function drawingInputAllowed(e){return e.pointerType==='pen'||e.pointerType==='mouse'||preferences.finger;}

// Native sliders in the settings. The browser moves the thumb itself, so
// after the reset the rest of the press must not change the value again.
function bindRangeReset(input,reset){
 let pointer=null,kept=null;
 const hold=createHold(()=>{reset();kept=input.value;});
 input.addEventListener('pointerdown',e=>{if(pointer!==null)return;pointer=e.pointerId;kept=null;hold.begin(e,input);});
 input.addEventListener('pointermove',e=>{if(pointer===e.pointerId)hold.moved(e);});
 for(const type of ['input','change'])input.addEventListener(type,e=>{if(kept===null)return;e.stopImmediatePropagation();input.value=kept;},true);
 const end=e=>{if(pointer!==e.pointerId)return;pointer=null;hold.end();if(kept!==null)setTimeout(()=>{if(pointer===null){input.value=kept;kept=null;}},0);};
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,end,true);
 input.addEventListener('contextmenu',e=>e.preventDefault());
}

export { HOLD_MS, HOLD_SLOP, createHold, awaken, makeHit, range, doubling, encodeValue, decodeValue, dragHit, drawingInputAllowed, bindRangeReset };
