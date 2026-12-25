import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { svg } from '../ui/svg.js?h=02bc7a6934c5b6a0';

// A still picture is available while WebGL loads or if the context is lost.
// Share each SVG image between the balls and the two existing views.
const stills=new Map();let defs=null;
// A still in ball radii. Apple and JOULU have room for the stem and the loop.
const PLAIN_BOX={x:-1,y:-1,size:2},TOP_BOX={x:-1.6,y:-2,size:3.2};
const stillBox=name=>name==='apple'||name==='joulu'?TOP_BOX:PLAIN_BOX;
const stillURL=name=>new URL('../assets/balls/'+name+'.png',import.meta.url).href;
function beginSpriteFrame(view){
 if(defs&&view.root.isConnected&&defs.parentNode!==view.art.defs)view.art.defs.append(defs);
}
function spriteResource(name,view){
 if(name==='default')return null;
 const cached=stills.get(name);if(cached)return cached;
 if(!defs)defs=svg('g',{id:'ball-sprite-sources'});
 beginSpriteFrame(view);
 const {x,y,size}=stillBox(name),image=svg('image',{id:'ball-sprite-'+name,x,y,width:size,height:size});
 const resource={id:image.id,ready:false};stills.set(name,resource);
 image.addEventListener('load',()=>{resource.ready=true;uiUpdates.balls?.();},{once:true});
 defs.append(image);image.setAttribute('href',stillURL(name));
 return resource;
}
function readSpriteSquash(ball,out){
 const head=ball.playMode==='playhead',contact=head?null:ball.contact;
 const dx=head?0:contact?contact.dx:.8*ball.squash,dy=contact?.dy||0;
 if(dx&&dy){
  // A corner presses along its diagonal. Compressing both axes at once made
  // the picture shrink; one squash toward the corner keeps the single-wall
  // proportions, and the field edges clip the two flattened faces.
  const depth=Math.max(dx,dy);
  out.x=1-.82*depth;out.y=1+.7*depth;
  out.angle=Math.atan2((contact.sideY||1)*dy,(contact.sideX||1)*dx)*180/Math.PI;
  return out;
 }
 const angle=dx||dy?(contact?contact.angle*180/Math.PI:(ball.squashAngle||0)):0;
 out.x=dy&&!dx?1+.7*dy:1-.82*dx;
 out.y=dx&&!dy?1+.7*dx:1-.82*dy;
 out.angle=angle;
 return out;
}
const squash={};
function refreshSpritePose(art,ball){
 const {x,y,angle}=readSpriteSquash(ball,squash),last=art.last;
 if(last.spriteX!==x||last.spriteY!==y||last.spriteAngle!==angle){
  art.sprite.setAttribute('transform',x!==1||y!==1?`rotate(${angle}) scale(${x} ${y}) rotate(${-angle})`:'');
  last.spriteX=x;last.spriteY=y;last.spriteAngle=angle;
 }
}
export { stillBox, stillURL, spriteResource, beginSpriteFrame, readSpriteSquash, refreshSpritePose };
