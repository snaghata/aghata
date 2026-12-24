import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { insideShape, overlapsMaterial, pointBounds, shapeCentre } from '../geometry/strokes.js?h=99927a141af06378';
import { ballHit } from '../model/music.js?h=9fb74e44ef19b07f';
import { radius } from './ball-body.js?h=8eaac944f06b1515';

const droppingSamples=new WeakMap();

function droppingArea(shape){
 let cached=droppingSamples.get(shape);if(cached&&cached.points===shape.points&&cached.cutouts===shape.cutouts)return cached;
 const bounds=pointBounds([shape]);if(!bounds)return null;
 const {minX,minY,maxX,maxY}=bounds,samples=[];
 for(let y=0;y<14;y++)for(let x=0;x<14;x++){
   const p={x:minX+(x+.5)/14*(maxX-minX),y:minY+(y+.5)/14*(maxY-minY)};if(insideShape(p,shape))samples.push(p);
 }
 const centre=samples.length?{x:samples.reduce((sum,p)=>sum+p.x,0)/samples.length,y:samples.reduce((sum,p)=>sum+p.y,0)/samples.length}:shapeCentre(shape);
 cached={points:shape.points,cutouts:shape.cutouts,bounds,centre,samples};droppingSamples.set(shape,cached);return cached;
}

function coveredDroppingArea(area,x,y,r){
 const r2=r*r;return area.samples.reduce((sum,p)=>sum+((p.x-x)**2+(p.y-y)**2<=r2?1:0),0);
}

function droppingVolume(ball,area){
 const r=radius(ball),{centre,bounds}=area,speed=Math.hypot(ball.vx,ball.vy);
 // Estimate the fullest coverage on the current crossing. A centered crossing
 // plays at normal level from the start of the sample, a grazing crossing at
 // a lower level. Normalize to the coverage possible for this ball size.
 const possible=coveredDroppingArea(area,centre.x,centre.y,r);
 if(!possible)return .04;
 let best=coveredDroppingArea(area,ball.x,ball.y,r);
 if(speed>.001&&(ball.settings.speed>0||ball.freeRolling)){
  const dx=ball.vx/speed,dy=ball.vy/speed,along=Math.max(0,(centre.x-ball.x)*dx+(centre.y-ball.y)*dy),span=Math.max(bounds.maxX-bounds.minX,bounds.maxY-bounds.minY)/2;
  for(let i=-4;i<=4;i++){const t=Math.max(0,along+i*span/4);best=Math.max(best,coveredDroppingArea(area,ball.x+dx*t,ball.y+dy*t,r));}
 }
 return clamp(Math.sqrt(best/possible),.04,1);
}

function checkDroppingContacts(ball,index,droppings){
 const previous=ball.poopContacts||new Set(),current=new Set(),r=radius(ball);
 for(const shape of droppings){
  const area=droppingArea(shape);if(!area)continue;const {minX,minY,maxX,maxY}=area.bounds;
  const dx=ball.x-clamp(ball.x,minX,maxX),dy=ball.y-clamp(ball.y,minY,maxY);if(Math.hypot(dx,dy)>r+shape.stroke/2)continue;
  if(!coveredDroppingArea(area,ball.x,ball.y,r)&&!overlapsMaterial(ball,shape,r))continue;
  current.add(shape);
  if(!previous.has(shape))ballHit(index,shape,droppingVolume(ball,area));
 }
 ball.poopContacts=current;
}

export { droppingSamples, droppingArea, coveredDroppingArea, droppingVolume, checkDroppingContacts };
