import { changes, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { solidWall } from '../geometry/strokes.js?h=a18e3dee765ce0a6';
import { STROKE_UNIT, brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { rememberDrawing } from '../model/history.js?h=379fe9bc529e3934';
import { selectedShapes } from './selection.js?h=b8d09e1f946dae62';

// LINE, MAGNET, ANCHOR and BOUNCY have two separate homes: the drawing tool's
// value (`brush`), which new elements get, and each element's own value. With
// elements selected the control shows and changes only theirs; otherwise only
// the tool's. Neither is ever copied over the other.
const PARAMETERS={
 stroke:{tool:'stroke',read:shape=>Math.max(1,Math.min(60,Math.round(shape.stroke/STROKE_UNIT))),write:(shape,value)=>{shape.stroke=value*STROKE_UNIT;}},
 wallMagnet:{tool:'brushMagnet',read:shape=>shape.magnet??0,write:(shape,value)=>{shape.magnet=value;},only:solidWall},
 anchor:{tool:'anchor',read:shape=>shape.anchor??10,write:(shape,value)=>{shape.anchor=value;},only:solidWall},
 bouncy:{tool:'bouncy',read:shape=>shape.bouncy??0,write:(shape,value)=>{shape.bouncy=value;},only:solidWall}
};

function parameterTargets(key){
 // LINE is also the eraser's size, so it follows the selection only with the arrow.
 if(key==='stroke'&&brush.tool!=='select')return [];
 const shapes=selectedShapes(),{only}=PARAMETERS[key];return only?shapes.filter(only):shapes;
}

function parameterValue(key){const first=parameterTargets(key)[0],p=PARAMETERS[key];return first?p.read(first):brush[p.tool];}

// One undo step for a whole drag or reset.
function beginParameterChange(key){if(parameterTargets(key).length)rememberDrawing();}

function setParameter(key,value){
 const targets=parameterTargets(key),p=PARAMETERS[key];
 if(targets.length){for(const shape of targets)p.write(shape,value);changes.field=true;}
 else brush[p.tool]=value;
 uiUpdates.common();
}

export { parameterTargets, parameterValue, beginParameterChange, setParameter };
