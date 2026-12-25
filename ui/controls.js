import { resumeAudio } from '../audio/context.js?h=c35d209509450bc6';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { preferences } from '../model/preferences.js?h=0aea4a600ef4ce3c';
import { xy } from './coordinates.js?h=5eb520c557ca7699';
import { svg } from './svg.js?h=02bc7a6934c5b6a0';

function awaken(){resumeAudio();}

// Long press, shared by every control that has one. It acts once per press,
// survives the small movements of a resting Pencil or finger and gives way as
// soon as a real drag begins. A ring runs round the control and the action
// happens when it closes, with a flash. Resetting a value (RESET_HOLD) first
// waits a second without showing anything; switching a ball on or off and
// selecting everything (QUICK_HOLD) show the ring at once.
const RESET_HOLD={wait:1000,ring:700},QUICK_HOLD={wait:0,ring:450};
// Movement (CSS px) that ends the rest. While a ring runs the user is clearly
// holding, so more trembling is allowed.
const RING_SLOP=6,restSlop=e=>e.pointerType==='touch'?3:2;

function holdMark(node,duration){
 if(!(node instanceof SVGElement)){
  node.style.animationDuration=`${duration}ms`;node.classList.add('holding');
  return {done(){node.classList.replace('holding','held');},remove(){node.classList.remove('holding','held');node.style.animationDuration='';}};
 }
 const n=key=>Number(node.getAttribute(key)),b={x:n('x'),y:n('y'),w:n('width'),h:n('height')},cx=b.x+b.w/2,cy=b.y+b.h/2;
 // Round a knob the ring starts at the top, just outside it.
 const ring=node.classList.contains('knob-hit')?svg('circle',{cx,cy,r:Math.min(b.w,b.h)/2+5,transform:`rotate(-90 ${cx} ${cy})`}):svg('rect',{x:b.x+2,y:b.y+2,width:Math.max(1,b.w-4),height:Math.max(1,b.h-4)});
 ring.setAttribute('class','hold-ring');ring.setAttribute('pathLength',1);ring.style.animationDuration=`${duration}ms`;node.after(ring);
 return {done(){ring.style.animationDuration='';ring.setAttribute('class','hold-ring hold-done');setTimeout(()=>ring.remove(),350);},remove(){if(!ring.classList.contains('hold-done'))ring.remove();}};
}

function createHold(action,{wait,ring}=RESET_HOLD){
 let timer=0,start=null,mark=null,fired=false;
 const stop=()=>{clearTimeout(timer);timer=0;start=null;mark?.remove();mark=null;};
 return {
  begin(e,node){
   stop();fired=false;start={x:e.clientX,y:e.clientY};
   const run=()=>{mark=holdMark(node,ring);timer=setTimeout(()=>{timer=0;fired=true;mark.done();action();},ring);};
   if(wait)timer=setTimeout(run,wait);else run();
  },
  // True once, when the pointer leaves its resting place (the hold is over).
  moved(e){if(!start||fired)return false;if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<=(mark?RING_SLOP:restSlop(e)))return false;stop();return true;},
  end:stop,
  get fired(){return fired;}
 };
}

// `hold` is an optional second action for a long press; the tap action then
// does not run for that press.
function makeHit(v,b,label,action,hold=null){
 const h=svg('rect',{x:b.x,y:b.y,width:b.w,height:b.h,class:'hit',tabindex:'0',role:'button','aria-label':label});
 const press=hold?createHold(hold,QUICK_HOLD):null;let pointer=null;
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
// sequencer, knobs, tempo). CONTROL DIRECTION (Aghata menu) sets for knobs
// (`knob`) and for all the others which movement counts: up or right increases.
// The other direction does nothing. Pointer capture keeps the drag going
// outside the control and off the screen edge. Movement is relative and counts
// from the first contact, however small. It is velocity sensitive: slow
// movement is fine control, a fast flick covers much more of the range, so
// controls in corners need little room. A long press resets to the default;
// a tap keeps any single-tap action.
// `follow` (bar sliders): sideways the bar follows the pointer one to one.
const FINE=.35,COARSE=5,ACCEL=1.8;
// The speed is averaged over about this long (ms): single uneven pointer
// events do not make the sensitivity jump, and every drag begins as fine
// control.
const SPEED_TIME=25;
// A value moves in steps. The first movement starts this much of a step
// ahead, so the first step comes at once instead of after half of one.
const LEAD=.4;
const vertical=knob=>preferences[knob?'knobDirection':'sliderDirection']==='vertical';

function dragHit(v,b,label,spec,get,set,options={}){
 const h=svg('rect',{x:b.x,y:b.y,width:b.w,height:b.h,class:'hit drag-hit',tabindex:'0',role:'slider','aria-label':label,'aria-valuemin':spec.min,'aria-valuemax':spec.max,'aria-valuenow':get()});let drag=null;
 const update=(n,fromDrag=false)=>{
  const val=clamp(Number((Math.round(n/spec.step)*spec.step).toFixed(10)),spec.min,spec.max);
  if(fromDrag&&drag.applied===val&&get()===val)return;
  set(val);h.setAttribute('aria-valuenow',val);
  if(fromDrag)drag.applied=val;
 };
 const reset=options.reset===undefined?null:()=>{const value=typeof options.reset==='function'?options.reset():options.reset;if(!drag?.lead)options.start?.();update(value);};
 const hold=reset?createHold(reset):null;
 const place=e=>{const p=xy(e,v);return {x:p.x,y:p.y,clientX:e.clientX,clientY:e.clientY,stamp:e.timeStamp||performance.now()};};
 h.addEventListener('pointerdown',e=>{
  if(drag)return;e.preventDefault();awaken();const start=place(e);
  drag={id:e.pointerId,start,last:start,time:performance.now(),from:get(),value:encodeValue(spec,get()),upright:vertical(options.knob),moved:false,lead:0,speed:0};
  h.setPointerCapture(e.pointerId);if(options.highlight!==false)h.classList.add('hit-active');hold?.begin(e,h);
 });
 h.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;e.preventDefault();if(hold?.fired)return;
  // `moved` only tells a drag from a tap and a long press.
  if(!drag.moved)drag.moved=hold?hold.moved(e):Math.hypot(e.clientX-drag.start.clientX,e.clientY-drag.start.clientY)>restSlop(e);
  const now=place(e),{last,upright}=drag,d=upright?last.y-now.y:now.x-last.x;drag.last=now;
  if(!d)return;
  if(!drag.lead){options.start?.();drag.lead=Math.sign(d)*LEAD*spec.step;}
  const low=encodeValue(spec,spec.min),high=encodeValue(spec,spec.max);let part;
  if(options.follow&&!upright)part=d/b.w;
  else{
   const dt=Math.max(4,now.stamp-last.stamp),speed=Math.abs(upright?now.clientY-last.clientY:now.clientX-last.clientX)/dt;
   drag.speed+=(speed-drag.speed)*(1-Math.exp(-dt/SPEED_TIME));
   part=d/(Math.max(180,b.w*1.6)*(options.travelMultiplier||1))*clamp(FINE+drag.speed*ACCEL,FINE,COARSE);
  }
  drag.value=clamp(drag.value+part*(high-low),low,high);
  update(decodeValue(spec,drag.value)+drag.lead,true);
 });
 const end=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  hold?.end();
  // A tap that trembled is a tap: it leaves the value as it was.
  if(e.type==='pointerup'&&options.tap&&!drag.moved&&!hold?.fired&&performance.now()-drag.time<500){if(get()!==drag.from)update(drag.from);options.tap();}
  drag=null;h.classList.remove('hit-active');
 };
 h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);h.addEventListener('lostpointercapture',end);
 h.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();options.start?.();update(get()+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*spec.step);}else if(e.key==='Home'&&reset){e.preventDefault();reset();}});
 v.hits.append(h);return h;
}

function drawingInputAllowed(e){return e.pointerType==='pen'||e.pointerType==='mouse'||preferences.finger;}

// The sliders of the menus (input type=range) move the same way: relative to
// the first contact, in the direction of SLIDERS, from the smallest movement.
// The browser's own dragging is switched off; its keys stay. A mouse click on
// the track still jumps there.
const ranges=new WeakMap();
function bindRange(input){
 if(ranges.has(input))return ranges.get(input);
 const own={reset:null};ranges.set(input,own);let drag=null;
 const hold=createHold(()=>own.reset?.()),send=type=>input.dispatchEvent(new Event(type,{bubbles:true}));
 const write=value=>{const old=input.value;input.value=value;if(input.value!==old){drag.changed=true;send('input');}};
 for(const type of ['touchstart','mousedown'])input.addEventListener(type,e=>e.preventDefault(),{passive:false});
 input.addEventListener('pointerdown',e=>{
  if(drag||input.disabled)return;e.preventDefault();input.focus({preventScroll:true});input.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:Number(input.value),upright:vertical(false),lead:0,moved:false,changed:false,time:performance.now()};if(own.reset)hold.begin(e,input);
 });
 input.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;e.preventDefault();if(hold.fired)return;
  if(!drag.moved)drag.moved=own.reset?hold.moved(e):Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>restSlop(e);
  const d=drag.upright?drag.y-e.clientY:e.clientX-drag.x;if(!d&&!drag.lead)return;
  const min=Number(input.min),max=Number(input.max),step=Number(input.step)||1;drag.lead||=Math.sign(d)*LEAD*step;
  write(drag.from+d/Math.max(60,input.clientWidth-16)*(max-min)+drag.lead);
 });
 const end=e=>{
  if(drag?.id!==e.pointerId)return;hold.end();
  if(e.type==='pointerup'&&e.pointerType==='mouse'&&!drag.moved&&!hold.fired&&performance.now()-drag.time<500){const b=input.getBoundingClientRect();write(Number(input.min)+clamp((e.clientX-b.left-8)/Math.max(1,b.width-16),0,1)*(input.max-input.min));}
  const {changed}=drag;drag=null;if(changed)send('change');
 };
 for(const type of ['pointerup','pointercancel','lostpointercapture'])input.addEventListener(type,end);
 input.addEventListener('contextmenu',e=>e.preventDefault());
 return own;
}
// A long press returns the slider to its default.
function bindRangeReset(input,reset){bindRange(input).reset=reset;}

export { createHold, awaken, makeHit, range, doubling, encodeValue, decodeValue, dragHit, drawingInputAllowed, bindRange, bindRangeReset };
