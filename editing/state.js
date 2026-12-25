import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';

const editorState={
 selection:new Set(),
 draggedShapes:new Set(),
 clipboard:null,
 draft:null
};

function gridStep(){return scene.grid*W/463.0137;}

function snapDrawingPoint(p){const step=gridStep();return step?{x:clamp(Math.round(p.x/step)*step,0,W),y:clamp(Math.round(p.y/step)*step,0,H)}:p;}

export { editorState, gridStep, snapDrawingPoint };
