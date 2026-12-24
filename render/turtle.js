import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { SHELL_X, SHELL_Y, TURTLE_PARTS, TURTLE_SCALE } from '../geometry/turtle-metrics.js?h=1157a1e83c238191';
import { readTurtleVisual } from '../physics/turtle.js?h=16ffac904b1a8eff';
import { svg } from '../ui/svg.js?h=02bc7a6934c5b6a0';

function createTurtleSprite(v){
 const {field:b}=v,layer=svg('g',{transform:`translate(${b.x} ${b.y}) scale(${b.w/W} ${b.h/H})`,'clip-path':`url(#fieldClip-${v.mode})`,'pointer-events':'none','aria-hidden':'true'}),pose=svg('g',{class:'turtle-pose',visibility:'hidden'});
 const parts={};for(const part of TURTLE_PARTS){const url=`assets/kilpikonna/${part.file}`,image=svg('image',{x:0,y:0,width:400,height:560,href:url});image.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',url);pose.append(image);parts[part.kind]=image;}
 layer.append(pose);v.root.insertBefore(layer,v.art.balls[1]);v.turtleSprite={layer,pose,parts};
}

const turtleVisual={};
function renderTurtle(v){
 const turtle=readTurtleVisual(turtleVisual);
 if(!v?.turtleSprite)return;const {pose,parts}=v.turtleSprite;if(v.turtleSprite.active!==turtle.active){pose.setAttribute('visibility',turtle.active?'visible':'hidden');v.turtleSprite.active=turtle.active;}if(!turtle.active)return;
 pose.setAttribute('transform',`translate(${turtle.x} ${turtle.y}) rotate(${turtle.heading*180/Math.PI+90}) scale(${TURTLE_SCALE}) translate(${-SHELL_X} ${-SHELL_Y})`);
 const a=turtle.phase,step=Math.sin(a),opposite=Math.sin(a+Math.PI),bite=turtle.biteTimer>0?Math.sin(Math.PI*clamp(turtle.biteTimer/.32,0,1)):0;
 // Retracting: head, legs and tail slide in under the shell (drawn on top).
 const hide=turtle.hide,ease=hide*hide*(3-2*hide),swing=1-hide;
 const inward=p=>({x:(SHELL_X-p.x)*.62*ease,y:(SHELL_Y-p.y)*.62*ease});
 function angle(name,value){const p=TURTLE_PARTS.find(p=>p.kind===name),d=inward(p);parts[name].setAttribute('transform',`translate(${d.x.toFixed(2)} ${d.y.toFixed(2)}) rotate(${value*swing} ${p.x} ${p.y})`);}
 angle('frontLeft',step*15);angle('rearRight',-step*12);angle('frontRight',-opposite*15);angle('rearLeft',opposite*12);angle('tail',Math.sin(a*.5)*7);
 const head=inward({x:199,y:127});
 parts.head.setAttribute('transform',`translate(${head.x.toFixed(2)} ${(head.y-bite*14+Math.sin(a*2)*2*swing).toFixed(2)}) rotate(${Math.sin(a*.5)*3*swing} 199 127)`);
}

export { createTurtleSprite, renderTurtle };
