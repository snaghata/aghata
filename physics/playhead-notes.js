import { music } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { segmentPairDistance } from '../geometry/primitives.js?h=f53e9012af41e496';
import { playheadLine } from '../geometry/routes.js?h=865b4df3c307c3aa';
import { insideShape, pointBounds, shapeSegments, wrapOffsets } from '../geometry/strokes.js?h=99927a141af06378';
import { flashBall } from '../model/collision-flash.js?h=c2eee6b6dc9cbff6';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { wallVelocity } from '../model/music.js?h=9fb74e44ef19b07f';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';

function releasePlayheadContacts(ball){
 for(const voice of ball.head?.contacts.values()||[])if(voice)music.noteOff(ballState.balls.indexOf(ball),voice);
 ball.head?.contacts.clear();
}

function releaseAllPlayheads(){for(const ball of ballState.balls)releasePlayheadContacts(ball);}

function playheadContactVolume(line,shape){
 const pad=shape.stroke/2+2.5,bounds=pointBounds([shape],true);if(!bounds)return 0;
 let nearest=Infinity;
 let segments=null;const filled=shape.closed&&shape.filled;
 for(const offset of wrapOffsets(scene.warp?bounds:null,pad)){
  const [a,b]=line.map(p=>({x:p.x-offset.x,y:p.y-offset.y}));
  if(Math.max(a.x,b.x)+pad<bounds.minX||Math.min(a.x,b.x)-pad>bounds.maxX||Math.max(a.y,b.y)+pad<bounds.minY||Math.min(a.y,b.y)-pad>bounds.maxY)continue;
  segments??=shapeSegments(shape);
  const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},dx=(b.x-a.x)/2,dy=(b.y-a.y)/2;
  // Find the shortest centered portion of the playhead that still touches
  // the actual wall, rather than estimating from its bounding box or center.
  const touches=fraction=>{
   const start={x:center.x-dx*fraction,y:center.y-dy*fraction},end={x:center.x+dx*fraction,y:center.y+dy*fraction};
   if(filled&&(insideShape(start,shape)||insideShape(end,shape)))return true;
   return segments.some(([c,d])=>segmentPairDistance(start,end,c,d)<=pad);
  };
  if(!touches(1))continue;if(touches(0))return 1;
  let lo=0,hi=Math.min(1,nearest);if(!touches(hi))continue;
  for(let i=0;i<8;i++){const middle=(lo+hi)/2;if(touches(middle))hi=middle;else lo=middle;}
  nearest=Math.min(nearest,hi);
 }
 if(!Number.isFinite(nearest))return 0;
 const t=clamp(nearest,0,1),smooth=t*t*(3-2*t);
 return .2+.8*(1-smooth);
}

// Signed contact position along the playhead, relative to its direction of
// travel: -1 = the bat's left end, 0 = centre, +1 = its right end.
function playheadContactPan(ball,line,shape){
 const pad=shape.stroke/2+2.5,segments=shapeSegments(shape),filled=shape.closed&&shape.filled;
 const center={x:(line[0].x+line[1].x)/2,y:(line[0].y+line[1].y)/2},half={x:(line[1].x-line[0].x)/2,y:(line[1].y-line[0].y)/2};
 const reach=(sign,fraction)=>{
  const end={x:center.x+sign*half.x*fraction,y:center.y+sign*half.y*fraction};
  for(const offset of wrapOffsets(scene.warp?pointBounds([shape],true):null,pad)){
   const a={x:center.x-offset.x,y:center.y-offset.y},b={x:end.x-offset.x,y:end.y-offset.y};
   if(filled&&insideShape(b,shape))return true;
   if(segments.some(([c,d])=>segmentPairDistance(a,b,c,d)<=pad))return true;
  }
  return false;
 };
 const nearest=sign=>{if(!reach(sign,1))return Infinity;let lo=0,hi=1;for(let i=0;i<8;i++){const mid=(lo+hi)/2;if(reach(sign,mid))hi=mid;else lo=mid;}return hi;};
 const plus=nearest(1),minus=nearest(-1);if(!Number.isFinite(plus)&&!Number.isFinite(minus))return 0;
 const side=plus<=minus?1:-1,amount=Math.min(plus,minus);
 // line[1]-line[0] is the travel direction rotated +90° (screen y down), so
 // the +half lies to the right of travel when head.direction follows angle.
 return side*clamp(amount,0,1);
}

const playheadOptions={octave:0,pan:0};

function checkPlayheadNotes(ball,index,shapes){
 const head=ball.head,line=playheadLine(ball),contacts=new Map(),held=ball.noteMode==='gate';
 for(const shape of shapes){
  if(shape.material!=='note')continue;
  const contact=playheadContactVolume(line,shape);if(!contact)continue;
  if(head.contacts.has(shape)){
   const voice=head.contacts.get(shape);if(held&&voice)music.setContactGain(voice,contact);contacts.set(shape,voice);continue;
  }
  const velocity=wallVelocity(shape)/127;
  playheadOptions.octave=ball.settings.octave;playheadOptions.pan=playheadContactPan(ball,line,shape);
  const voice=music.noteOn(index,shape.note+ball.settings.octave*12,held?velocity:velocity*contact,ball.settings.gate,held,held?contact:1,playheadOptions);
  contacts.set(shape,held?voice:null);flashBall(ball);
 }
 for(const [shape,voice] of head.contacts)if(!contacts.has(shape)&&voice)music.noteOff(index,voice);
 head.contacts=contacts;
}

function setPlayheadNoteMode(ball,mode){
 if(ball.noteMode===mode)return;
 releasePlayheadContacts(ball);ball.noteMode=mode;
}

export { setPlayheadNoteMode, releasePlayheadContacts, releaseAllPlayheads, playheadContactVolume, playheadContactPan, checkPlayheadNotes };
