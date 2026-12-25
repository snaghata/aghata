import { W } from '../core/constants.js?h=cac072f25f71f353';

// World units per step of the LINE control.
const STROKE_UNIT=W/463.0137;

const brush={
 tool:'pencil',
 material:'note',
 note:60,
 keyChosen:false,
 stroke:5,
 strength:5,
 velocity:100,
 // LINE, ANCHOR, BOUNCY and brushMagnet are the drawing tool's own values.
 // An element's values live only in the element (editing/parameters.js).
 brushMagnet:0,
 anchor:10,
 bouncy:0,
 // LINE while the TEXT tool is chosen: the size of the letters, 1–60.
 textSize:16,
 // Visual brush for new elements (render/brushes.js); never affects physics or audio.
 brushStyle:'solid',
 // Active form of the cycling SHAPE and POLYGON tools.
 polygonSides:5,
 shapeKind:'rectangle'
};

const SHAPE_CYCLE=['rectangle','ellipse','line'];

// BRUSH cycle and labels; an unknown style draws as SOLID. MARKER is no longer
// offered, but drawings made with it keep their look.
const BRUSHES=['solid','bubbly'],OLD_BRUSHES=['marker'];
const BRUSH_LABELS={solid:'solid',marker:'marker',bubbly:'bubbly'};
function brushOf(shape){return BRUSHES.includes(shape?.brush)||OLD_BRUSHES.includes(shape?.brush)?shape.brush:'solid';}
function nextBrush(name){return BRUSHES[(BRUSHES.indexOf(name)+1)%BRUSHES.length];}

const POLYGON_CYCLE=[3,5,6,7,8,9];

// Per-element seed for the brush texture, kept in the project file.
function newBrushSeed(){return 1+Math.floor(Math.random()*2147483646);}

function makeShape(points,closed=false,filled=false){return{points,closed,filled,material:brush.material,note:brush.note,stroke:brush.stroke*STROKE_UNIT,velocity:brush.velocity,magnet:brush.brushMagnet,anchor:brush.anchor,bouncy:brush.bouncy,brush:brush.brushStyle,brushSeed:newBrushSeed()};}

export { STROKE_UNIT, brush, makeShape, newBrushSeed, SHAPE_CYCLE, POLYGON_CYCLE, BRUSHES, BRUSH_LABELS, brushOf, nextBrush };
