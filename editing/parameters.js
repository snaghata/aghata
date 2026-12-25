import { changes, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { rebaseJoints } from '../geometry/joint-frames.js?h=7c11887084f1ccac';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { SIZE_STEP } from './text.js?h=09ceee2a062895de';
import { pointBounds, solidWall } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { STROKE_UNIT, brush } from '../model/brush.js?h=2a9c62c15b909230';
import { rememberDrawing } from '../model/history.js?h=e4c4b96dca2cff9c';
import { selectedShapes } from './selection.js?h=218b92acbf94af28';

// LINE, MAGNET, ANCHOR and BOUNCY have two separate homes: the drawing tool's
// value (`brush`), which new elements get, and each element's own value. With
// elements selected the control shows and changes only theirs; otherwise only
// the tool's. Neither is ever copied over the other.
const PARAMETERS={
 stroke:{tool:'stroke',read:shape=>Math.max(1,Math.min(60,Math.round(shape.stroke/STROKE_UNIT))),write:(shape,value)=>{if(!shape.text)shape.stroke=value*STROKE_UNIT;}},
 wallMagnet:{tool:'brushMagnet',read:shape=>shape.magnet??0,write:(shape,value)=>{shape.magnet=value;},only:solidWall},
 anchor:{tool:'anchor',read:shape=>shape.anchor??10,write:(shape,value)=>{shape.anchor=value;},only:solidWall},
 bouncy:{tool:'bouncy',read:shape=>shape.bouncy??0,write:(shape,value)=>{shape.bouncy=value;},only:solidWall}
};

function parameterTargets(key){
 // LINE is also the eraser's size, so it follows the selection only with the arrow.
 if(key==='stroke'&&brush.tool!=='select')return [];
 const shapes=selectedShapes(),{only}=PARAMETERS[key];return only?shapes.filter(only):shapes;
}

// LINE is the size of the letters with the TEXT tool, and when only letters
// are selected. In a mixed selection it changes just the drawn lines.
const letterSize=shape=>clamp(Math.round((shape.textSize||SIZE_STEP*16)/SIZE_STEP),1,60);
function selectedLetters(key){const targets=key==='stroke'?parameterTargets(key):[];return targets.length&&targets.every(shape=>shape.text)?targets:null;}
const sizesText=()=>brush.tool==='text'||Boolean(selectedLetters('stroke'));

// All letters grow about the middle of the selection and stay in the field.
function resizeLetters(shapes,value){
 const b=pointBounds(shapes),wide=b.maxX-b.minX,high=b.maxY-b.minY,factor=Math.min(value*SIZE_STEP/(shapes[0].textSize||SIZE_STEP*16),W/wide,H/high);
 if(!Number.isFinite(factor)||Math.abs(factor-1)<1e-6)return;
 const cx=(b.minX+b.maxX)/2,cy=(b.minY+b.maxY)/2,centre=(at,size,limit)=>scene.warp?at:clamp(at,size*factor/2,limit-size*factor/2),x=centre(cx,wide,W),y=centre(cy,high,H);
 const scale=p=>({x:x+(p.x-cx)*factor,y:y+(p.y-cy)*factor});
 for(const shape of shapes){
  rebaseJoints(shape,()=>{shape.points=shape.points.map(scale);},scale);
  if(shape.cutouts)shape.cutouts=shape.cutouts.map(c=>({...scale(c),r:c.r*factor}));
  if(shape.pin)shape.pin=scale(shape.pin);
  shape.textSize=(shape.textSize||SIZE_STEP*16)*factor;
 }
}

function parameterValue(key){if(key==='stroke'&&brush.tool==='text')return brush.textSize;const letters=selectedLetters(key);if(letters)return letterSize(letters[0]);const targets=parameterTargets(key),first=key==='stroke'?targets.find(shape=>!shape.text):targets[0],p=PARAMETERS[key];return first?p.read(first):brush[p.tool];}

// One undo step for a whole drag or reset.
function beginParameterChange(key){if(parameterTargets(key).length)rememberDrawing();}

function setParameter(key,value){
 const targets=parameterTargets(key),p=PARAMETERS[key],letters=selectedLetters(key);
 if(key==='stroke'&&brush.tool==='text')brush.textSize=value;
 else if(letters){resizeLetters(letters,value);changes.field=true;}
 else if(targets.length){for(const shape of targets)p.write(shape,value);changes.field=true;}
 else brush[p.tool]=value;
 uiUpdates.common();
}

export { sizesText, parameterTargets, parameterValue, beginParameterChange, setParameter };
