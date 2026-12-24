import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { preferences } from '../model/preferences.js?h=49163d8c1f01b730';
import { setGravityVector } from '../physics/gravity.js?h=309fb6a946ebfa33';
import { saveTheme } from '../storage/preferences.js?h=6633078c8217949c';
import { $ } from './svg.js?h=02bc7a6934c5b6a0';

// GYRO GRAVITY: the iPad's tilt (deviceorientation beta/gamma) becomes one
// in-plane gravity vector for the physics. Flat = zero; the force grows with
// the sine of the tilt, toward the lowered edge of the screen as it is held.
const DEG=Math.PI/180,SMOOTHING=.12,DEAD_ZONE=.03,MAX_GRAVITY=3600;
const smooth={x:0,y:0};let lastTime=0,listening=false,sensorSeen=false,requestId=0,sensorTimer=null;

// How far the picture is turned from the device's own upright position.
// Safari on the iPad reports screen.orientation.angle 0 in landscape, so the
// lowered bottom edge pulled things to the left; window.orientation is right.
function screenAngle(){return Number(window.orientation??screen.orientation?.angle)||0;}

// Down direction in the device frame (x right, y toward the top edge) from
// the W3C Z-X'-Y'' angles, rotated into screen axes (y down).
function tiltVector(beta,gamma,angle){
 const b=beta*DEG,g=gamma*DEG,dx=Math.cos(b)*Math.sin(g),dy=-Math.sin(b),a=angle*DEG;
 const right=dx*Math.cos(a)-dy*Math.sin(a),up=dx*Math.sin(a)+dy*Math.cos(a);
 return {x:right,y:-up};
}

function publish(){
 const m=Math.hypot(smooth.x,smooth.y),k=m>DEAD_ZONE?(m-DEAD_ZONE)/(1-DEAD_ZONE)/m:0;
 const g=MAX_GRAVITY*preferences.gravityStrength/100*k;
 setGravityVector(smooth.x*g,smooth.y*g);
}

function onOrientation(e){
 if(e.beta==null||e.gamma==null)return;
 sensorSeen=true;
 const target=tiltVector(e.beta,e.gamma,screenAngle()),now=performance.now();
 const mix=lastTime?1-Math.exp(-Math.min(.5,(now-lastTime)/1000)/SMOOTHING):1;lastTime=now;
 smooth.x+=(target.x-smooth.x)*mix;smooth.y+=(target.y-smooth.y)*mix;
 publish();
}

// Without a motion sensor (a computer), held arrow keys tilt the world 30°
// toward that edge, through the same smoothing as the sensor.
const ARROWS={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},KEY_TILT=Math.sin(30*DEG),keys=new Set();
let keyFrame=0,keyTime=0;
function keyLoop(now){
 if(!preferences.gyroGravity||sensorSeen){keyFrame=0;keys.clear();return;}
 let x=0,y=0;for(const key of keys){x+=ARROWS[key][0];y+=ARROWS[key][1];}
 const length=Math.hypot(x,y)||1,mix=keyTime?1-Math.exp(-Math.min(.1,(now-keyTime)/1000)/SMOOTHING):0;keyTime=now;
 smooth.x+=(x/length*KEY_TILT-smooth.x)*mix;smooth.y+=(y/length*KEY_TILT-smooth.y)*mix;
 if(!keys.size&&Math.hypot(smooth.x,smooth.y)<.002){smooth.x=smooth.y=0;publish();keyFrame=0;keyTime=0;return;}
 publish();keyFrame=requestAnimationFrame(keyLoop);
}
function keyTilt(e){
 if(!ARROWS[e.key]||!preferences.gyroGravity||sensorSeen)return;
 if(e.type==='keyup'){keys.delete(e.key);return;}
 if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,select,textarea,dialog'))return;
 e.preventDefault();keys.add(e.key);if(!keyFrame)keyFrame=requestAnimationFrame(keyLoop);
}
window.addEventListener('keydown',keyTilt);window.addEventListener('keyup',keyTilt);
window.addEventListener('blur',()=>keys.clear());

function stopTilt(){
 if(listening)window.removeEventListener('deviceorientation',onOrientation);
 listening=false;sensorSeen=false;lastTime=0;keys.clear();clearTimeout(sensorTimer);cancelAnimationFrame(keyFrame);keyFrame=keyTime=0;smooth.x=smooth.y=0;setGravityVector(0,0);
}

// Called from the toggle's click so iOS can show its motion permission prompt.
// Without a sensor or permission GYRO still turns on: arrow keys tilt.
async function startTilt(id){
 const Orientation=window.DeviceOrientationEvent;
 if(!Orientation){uiUpdates.status('no tilt sensor: tilt with the arrow keys');return true;}
 if(typeof Orientation.requestPermission==='function'){
  let granted=false;try{granted=await Orientation.requestPermission()==='granted';}catch{}
  if(id!==requestId)return;
  if(!granted){uiUpdates.status('no motion access: tilt with the arrow keys');return true;}
 }
 if(!listening)window.addEventListener('deviceorientation',onOrientation);
 listening=true;sensorSeen=false;
 clearTimeout(sensorTimer);sensorTimer=setTimeout(()=>{if(listening&&!sensorSeen)uiUpdates.status('no tilt sensor: tilt with the arrow keys');},1500);
 return true;
}

async function setGyroGravity(on){
 const id=++requestId;preferences.gyroGravity=on;
 if(on)await startTilt(id);else stopTilt();
 if(id===requestId)refreshGyroSettings();return preferences.gyroGravity;
}

function refreshGyroSettings(){
 $('gyro-gravity').checked=preferences.gyroGravity;
 $('gravity-strength').value=preferences.gravityStrength;$('gravity-strength-value').textContent=preferences.gravityStrength;
}

function bindGyroSettings(){
 $('gyro-gravity').onclick=e=>{setGyroGravity(e.currentTarget.checked);};
 $('gravity-strength').oninput=e=>{preferences.gravityStrength=Number(e.target.value);$('gravity-strength-value').textContent=preferences.gravityStrength;publish();saveTheme();};
}

export { tiltVector, setGyroGravity, refreshGyroSettings, bindGyroSettings };
