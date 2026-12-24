import { W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { ballSoftness, maxCompression, radius } from './ball-body.js?h=8eaac944f06b1515';

// The same damped spring drives both field edges and drawn walls. The peak
// comes from the incoming normal speed and the free path since the last hit.
function beginCompression(ball,impact,freeTravel){
 const softness=ballSoftness(ball),r=radius(ball),cap=maxCompression(ball);
 if(!softness||impact<.001)return null;
 const duration=(.02+.65*softness**1.25)*r/(W*20/(2*463.0137));
 const flightFactor=.28+.72*(1-Math.exp(-freeTravel/(1.8*r)));
 // A fast direct impact can flatten the balloon even after a short flight.
 const fast=clamp((impact-160)/200,0,1),speedFactor=fast*fast*(3-2*fast);
 const approach=flightFactor+(1-flightFactor)*speedFactor;
 const peak=cap*Math.tanh(impact*duration/(Math.PI*cap))*approach;
 if(peak<.015)return null;
 // Dissipate relatively little energy in a shallow hit. Strong deformation
 // loses more, but the instrument's motion stays lively between contacts.
 const damping=.012+.055*softness*peak/cap,phase=Math.atan2(1,damping);
 const omega=impact*Math.sin(phase)*Math.exp(-damping*phase)/peak;
 return {radius:r,peak,omega,damping,impact};
}

function solveCompression(cap,contact,depth,into,dt){
 const incoming=into;
 depth=clamp(depth,0,cap);
 let omega=contact.omega;
 const available=Math.sqrt(Math.max(0,cap*cap-depth*depth));
 if(into>0&&available>.00001)omega=Math.max(omega,into/available);
 else if(into>0&&available<=.00001)into=0;
 contact.omega=omega;
 const decay=contact.damping*omega,phase=Math.atan2(omega*depth,into+decay*depth);
 const exit=depth<.00001&&into<=0?0:Math.max(0,(Math.PI-phase)/omega);
 const elapsed=Math.min(dt,exit),angle=omega*elapsed,c=Math.cos(angle),s=Math.sin(angle),loss=Math.exp(-decay*elapsed);
 const nextDepth=clamp(loss*(depth*c+(into+decay*depth)/omega*s),0,cap);
 const nextInto=loss*(into*c-(omega*depth+decay*(into+decay*depth)/omega)*s);
 const released=dt>=exit;
 // Friction can consume only a fraction of the normal contact impulse.
 // In particular a grazing contact has little effect on tangential speed.
 const normalImpulse=Math.max(0,incoming-nextInto);
 return {depth:released?0:nextDepth,into:nextInto,elapsed,released,normalImpulse};
}

function stepCompression(ball,contact,depth,into,dt){return solveCompression(maxCompression(ball),contact,depth,into,dt);}

function tangentMotion(ball,speed,step){
 const frictionImpulse=.075*ballSoftness(ball)**.7*step.normalImpulse;
 if(speed<.00001||!frictionImpulse)return {factor:1,time:step.elapsed};
 const factor=Math.max(0,1-frictionImpulse/speed);
 const movingTime=step.elapsed*Math.min(1,speed/frictionImpulse);
 return {factor,time:movingTime*(1+factor)/2};
}

function releaseBallShape(ball,contact,nx,ny){
 // A small recoil in the opposite direction gives the liquid body time
 // to settle after its contact face has returned to the original radius.
 ball.squash=0;ball.squashDrive=0;ball.squashHold=0;
 ball.squashAngle=Math.atan2(ny,nx)*180/Math.PI;
 ball.squashVelocity=-4.2*contact.peak/radius(ball)*ballSoftness(ball);
}

export { beginCompression, solveCompression, stepCompression, tangentMotion, releaseBallShape };
