import { H, W, clamp, palette } from '../core/constants.js?h=cac072f25f71f353';
import { wrapOffsets } from '../geometry/strokes.js?h=99927a141af06378';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { changes } from '../core/bridge.js?h=680d3db0c957a147';
import { readFlash } from '../model/collision-flash.js?h=c2eee6b6dc9cbff6';
import { preferences } from '../model/preferences.js?h=d40609dfaa13c3c5';
import { ballAppearance } from '../model/ball-appearance.js?h=98de42793a6dc02a';
import { readBallVisual, readBallColor, readBoundaryContact, readDrawnContact, readPairContact } from '../physics/visual-state.js?h=569235a57eb0c3e8';
import { viewState, views } from '../ui/session.js?h=2aaf0cef49ae6621';
import { svg } from '../ui/svg.js?h=02bc7a6934c5b6a0';
import { spriteResource, beginSpriteFrame, refreshSpritePose } from './ball-sprites.js?h=885b36e6c106351b';
import { beginBallGL, drawBallGL, finishBallGL } from './ball-webgl.js?h=dfe11b30e96c7f0e';
import { readRollPose } from './ball-roll.js?h=75ffc09039cdcb4d';

const circleSamples=count=>Array.from({length:count},(_,i)=>{const a=i*2*Math.PI/count;return [Math.cos(a),Math.sin(a)];});
const softCircle=circleSamples(64),contactCircle=circleSamples(96);

function ballOutline(squash,angle){
 if(Math.abs(squash)<.0005)return 'M1 0A1 1 0 1 0 -1 0A1 1 0 1 0 1 0Z';
 const rotation=(angle||0)*Math.PI/180,c=Math.cos(rotation),s=Math.sin(rotation);
 const normalScale=1-.8*squash,tangentScale=1/normalScale;
 const points=softCircle.map(([ca,sa])=>{
  const x=normalScale*ca,y=tangentScale*sa;
  return {x:c*x-s*y,y:s*x+c*y};
 });
 const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2}),first=midpoint(points.at(-1),points[0]);
 return `M${first.x} ${first.y} `+points.map((p,i)=>{const next=midpoint(p,points[(i+1)%points.length]);return `Q${p.x} ${p.y} ${next.x} ${next.y}`;}).join(' ')+'Z';
}

// Both wall types have the same fluid silhouette. The contact face flattens
// by the exact physical depth while the opposite side stays rounded and
// the tangential sides swell. A narrow tip can sink into the body locally.
function contactBallOutline(dx,dy,sideX,sideY,angle=0,limits=null,tip=false,slip=0){
 const power=1-.72*Math.max(dx,dy),c=Math.cos(angle),s=Math.sin(angle);
 const coordinate=(n,depth,side,otherDepth)=>{
  const sign=Math.sign(n),v=Math.abs(n)**power,extent=depth?1-depth*(sign===side?1:.64):1+otherDepth*1.05;
  return sign*extent*(depth&&sign===side?Math.min(1,v/(1-.15*depth)):v);
 };
 const points=contactCircle.map(([ca,sa])=>{
  let x=coordinate(ca,dx,sideX,dy),y=coordinate(sa,dy,sideY,dx);
  if(tip){const front=Math.max(0,ca);x=ca*(1-dx*front**3.8-.30*dx*Math.max(0,-ca)**2);y=sa*(1+.52*dx);}
  return {x,y};
 });
 // Keep the liquid body's apparent area close to a circle as it deforms.
 // Scale only along the free tangent, keeping the contact face in place.
 if(!dx||!dy){
  const area=Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p.x*q.y-q.x*p.y;},0))/2;
  const areaScale=Math.PI/area;
  for(const p of points){
   if(dx)p.y=p.y*areaScale-sideX*p.x*slip*dx*.28;
   else p.x=p.x*areaScale-sideY*p.y*slip*dy*.28;
  }
 }else{
  // In a corner both contact faces stay flat at their physical depths, so
  // the lost area returns on the two free sides. Scaling the free half of
  // each axis by k changes the quadrant areas by 1, k or k*k; solve for k.
  const quadrant=[0,0,0,0];
  points.forEach((p,i)=>{
   const q=points[(i+1)%points.length],mx=p.x+q.x,my=p.y+q.y;
   quadrant[(Math.sign(mx)!==sideX?1:0)+(Math.sign(my)!==sideY?1:0)]+=(p.x*q.y-q.x*p.y)/2;
  });
  const [fixed,linear,square]=quadrant.map(Math.abs);
  const k=square>.000001?(-linear+Math.sqrt(linear*linear+4*square*Math.max(0,Math.PI-fixed)))/(2*square):1;
  for(const p of points){if(Math.sign(p.x)!==sideX)p.x*=k;if(Math.sign(p.y)!==sideY)p.y*=k;}
 }
 return points.map((p,i)=>{
  let {x,y}=p;
  if(limits){x=clamp(x,-limits.left,limits.right);y=clamp(y,-limits.top,limits.bottom);}
  return `${i?'L':'M'}${Number((c*x-s*y).toFixed(5))} ${Number((s*x+c*y).toFixed(5))}`;
 }).join(' ')+'Z';
}

const contactScratch={},visualScratch={};
function outlineForContact(contact){
 if(!contact)return null;
 return contactBallOutline(contact.dx,contact.dy,contact.sideX,contact.sideY,contact.angle,contact.limits,contact.tip,contact.slip);
}
function boundaryBallOutline(ball){return outlineForContact(readBoundaryContact(ball,contactScratch));}
function drawnBallOutline(ball){return outlineForContact(readDrawnContact(ball,contactScratch));}
function pairBallOutline(ball){return outlineForContact(readPairContact(ball,contactScratch));}

function createBallArt(v){
 const fieldClipId=`ball-field-${v.mode}`,fieldClip=svg('clipPath',{id:fieldClipId,clipPathUnits:'userSpaceOnUse'});
 fieldClip.append(svg('rect',{x:v.field.x,y:v.field.y,width:v.field.w,height:v.field.h}));v.art.defs.append(fieldClip);
 // The playhead bar is behind the textured and solid balls, including their
 // warp copies. Its geometry and musical interaction remain unchanged.
 const headLayer=svg('g',{'clip-path':`url(#${fieldClipId})`,'pointer-events':'none','aria-hidden':'true'});
 v.root.insertBefore(headLayer,v.ballNodes[0]);
 v.ballArt=v.ballNodes.map((circle,i)=>{
  const pose=svg('g',{id:`ball-pose-${v.mode}-${i}`,'pointer-events':'none','aria-hidden':'true'});
  const body=svg('path',{d:ballOutline(0,0),fill:palette[i]});
  const sprite=svg('g',{class:'ball-sprite',display:'none'}),spriteImage=svg('use',{class:'ball-still'});sprite.append(spriteImage);
  // COLLISION FLASH over the still picture (used while WebGL is unavailable).
  const spriteFlash=svg('circle',{r:1,fill:'#ffffff',opacity:0});sprite.append(spriteFlash);pose.append(body,sprite);
  const headPose=svg('g',{id:`ball-head-${v.mode}-${i}`});
  const headLine=svg('line',{x1:0,y1:-1,x2:0,y2:1,stroke:palette[i],'stroke-width':5,'vector-effect':'non-scaling-stroke','stroke-linecap':'round',visibility:'hidden'});
  headPose.append(headLine);headLayer.append(headPose);
  const wrapper=svg('g',{'clip-path':`url(#${fieldClipId})`,'pointer-events':'none'});wrapper.append(pose);
  const copies=[];
  for(const x of [-W,0,W])for(const y of [-H,0,H])if(x||y){
   const transform=`translate(${x*v.field.w/W} ${y*v.field.h/H})`;
   const use=svg('use',{href:`#ball-pose-${v.mode}-${i}`,display:'none',transform});
   const headUse=svg('use',{href:`#ball-head-${v.mode}-${i}`,display:'none',transform});
   wrapper.append(use);headLayer.append(headUse);copies.push({x,y,use,headUse});
  }
  circle.after(wrapper);circle.style.opacity=0;return {pose,body,sprite,spriteImage,spriteFlash,headPose,copies,headLine};
 });
}

// COLLISION FLASH: the ball itself lights up toward white. Quick rise, slow
// (1−t)^1.3 fade over the flash, with a slight shimmer while it glows.
function flashLevel(age){
 if(age<0)return 0;
 const glow=age<.06?age/.06:(1-age)**1.3;
 return Math.min(1,.72*glow*(1+.14*Math.sin(age*21)));
}
// The flat body color lifted toward white by the same amount as the shader.
function flashColor(color,k){
 const n=parseInt(color.slice(1),16);if(color.length!==7||Number.isNaN(n))return color;
 return '#'+[16,8,0].map(shift=>{const c=(n>>shift)&255;return Math.round(c+(255-c)*k).toString(16).padStart(2,'0');}).join('');
}

function refreshBallVisuals(v=viewState.current){
 if(!v||!v.root.isConnected)return;const b=v.field;
 const flashes=preferences.collisionFlash,now=flashes?performance.now():0;let flashing=false;
 beginSpriteFrame(v);beginBallGL(v);
 v.ballNodes.forEach((node,i)=>{
  const ball=readBallVisual(i,visualScratch),art=v.ballArt[i],last=art.last??={};
  const cx=b.x+ball.x/W*b.w,cy=b.y+ball.y/H*b.h,r=ball.radius*b.w/W;
  if(last.cx!==cx||last.cy!==cy||last.r!==r){
   node.setAttribute('cx',cx);node.setAttribute('cy',cy);node.setAttribute('r',r);
   const transform=`translate(${cx} ${cy}) scale(${r})`;
   art.pose.setAttribute('transform',transform);art.headPose.setAttribute('transform',transform);Object.assign(last,{cx,cy,r});
  }
  if(last.enabled!==ball.enabled){
   node.style.visibility=art.pose.style.visibility=art.headPose.style.visibility=ball.enabled?'visible':'hidden';last.enabled=ball.enabled;
  }
  const isHead=ball.playMode==='playhead',appearance=ballAppearance[i];
  const worldRadius=ball.radius*Math.max(1.8,isHead?ball.headSize/20:1);
  const offsets=scene.warp?wrapOffsets({minX:ball.x-worldRadius,maxX:ball.x+worldRadius,minY:ball.y-worldRadius,maxY:ball.y+worldRadius}):null;
  const orientation=readRollPose(i,appearance,ball);
  const flash=flashes&&ball.enabled?flashLevel(readFlash(i,now)):0;if(flash>0)flashing=true;
  const drawn=drawBallGL(v,i,appearance,ball,orientation,offsets,flash);
  const resource=drawn?null:spriteResource(appearance,v),spriteId=resource?.ready?resource.id:null;
  // The textured WebGL body replaces only the SVG picture while ready.
  // If loading or unavailable, the original still or the solid body remains.
  if(last.spriteId!==spriteId||last.drawn!==drawn){
   if(spriteId)art.spriteImage.setAttribute('href','#'+spriteId);else art.spriteImage.removeAttribute('href');
   art.sprite.setAttribute('display',spriteId?'inline':'none');
   art.body.setAttribute('display',drawn||spriteId?'none':'inline');
   last.spriteId=spriteId;last.drawn=drawn;
  }
  if(spriteId&&ball.enabled)refreshSpritePose(art,ball);
  const spriteFlash=spriteId?flash:0;
  if(last.spriteFlash!==spriteFlash){art.spriteFlash.setAttribute('opacity',spriteFlash.toFixed(3));last.spriteFlash=spriteFlash;}
  else if(!drawn){
   const d=isHead?ballOutline(0,0):outlineForContact(ball.contact)||ballOutline(ball.squash,ball.squashAngle);
   if(last.d!==d){art.body.setAttribute('d',d);last.d=d;}
  }
  if(last.color!==ball.color){art.headLine.setAttribute('stroke',ball.color);last.color=ball.color;}
  const fill=flash>0&&!drawn&&!spriteId?flashColor(ball.color,flash):ball.color;
  if(last.fill!==fill){art.body.setAttribute('fill',fill);last.fill=fill;}
  for(const copy of art.copies){
   const visible=Boolean(ball.enabled&&offsets?.some(offset=>offset.x===copy.x&&offset.y===copy.y));
   if(copy.visible!==visible){copy.use.style.display=visible?'block':'none';copy.visible=visible;}
   const headCopy=visible&&isHead;
   if(copy.headVisible!==headCopy){copy.headUse.style.display=headCopy?'block':'none';copy.headVisible=headCopy;}
  }
  const size=ball.headSize/20;
  if(last.size!==size){art.headLine.setAttribute('y1',-size);art.headLine.setAttribute('y2',size);last.size=size;}
  if(last.headAngle!==ball.headAngle){art.headLine.setAttribute('transform',`rotate(${ball.headAngle*180/Math.PI})`);last.headAngle=ball.headAngle;}
  const headVisible=isHead&&ball.enabled;
  if(last.headVisible!==headVisible){art.headLine.setAttribute('visibility',headVisible?'visible':'hidden');last.headVisible=headVisible;}
 });
 finishBallGL(v);
 // A flash still fading when PLAY stops finishes instead of freezing.
 if(flashing)changes.balls=true;
}

function refreshBallColors(){for(const v of Object.values(views)){v.ballNodes.forEach((node,i)=>node.setAttribute('fill',readBallColor(i)));refreshBallVisuals(v);}}

export { ballOutline, contactBallOutline, boundaryBallOutline, drawnBallOutline, pairBallOutline, createBallArt, refreshBallVisuals, refreshBallColors };
