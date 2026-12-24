import { changes, sceneEvents } from '../core/bridge.js?h=680d3db0c957a147';
import { clone } from '../core/constants.js?h=cac072f25f71f353';
import { editorState } from '../editing/state.js?h=f5a00ade96c986d5';
import { ballState } from './balls.js?h=7b3601d915f3b083';
import { scene } from './scene.js?h=d219b17088bd9ddc';

const historyUndo=[];

const historyRedo=[];

function rememberDrawing(includeScale=false,bank=scene.drawBank){
 const entry={bank,shapes:clone(scene.banks[bank]||[]),...(includeScale?{scale:scene.scale.slice()}:{})};
 historyUndo.push(entry);if(historyUndo.length>80)historyUndo.shift();historyRedo.length=0;return entry;
}

// The step holds copies of the elements. While their number is the same they
// are the same elements in the same order, so the selection stays on them and
// the controls keep showing (and changing) their values.
function showDrawing(step){
 const before=scene.banks[step.bank]||[],kept=scene.drawBank===step.bank&&before.length===step.shapes.length;
 const selection=kept?step.shapes.filter((_,i)=>editorState.selection.has(before[i])):[];
 scene.banks[step.bank]=step.shapes;scene.drawBank=step.bank;editorState.selection=new Set(selection);
}

function undoDrawing(){if(!historyUndo.length)return;const next=historyUndo.pop();if(next.paths){const ball=ballState.balls[next.ball];historyRedo.push({ball:next.ball,paths:clone(ball.paths)});ball.paths=next.paths;if(ball.playMode==='playhead')sceneEvents.resetPlayhead(ball);changes.field=true;return;}historyRedo.push({bank:next.bank,shapes:clone(scene.banks[next.bank]),...(next.scale?{scale:scene.scale.slice()}:{})});if(next.scale)scene.scale=next.scale;showDrawing(next);}

function redoDrawing(){if(!historyRedo.length)return;const next=historyRedo.pop();if(next.paths){const ball=ballState.balls[next.ball];historyUndo.push({ball:next.ball,paths:clone(ball.paths)});ball.paths=next.paths;if(ball.playMode==='playhead')sceneEvents.resetPlayhead(ball);changes.field=true;return;}historyUndo.push({bank:next.bank,shapes:clone(scene.banks[next.bank]),...(next.scale?{scale:scene.scale.slice()}:{})});if(next.scale)scene.scale=next.scale;showDrawing(next);}

function rememberPlayheadPaths(index){
 historyUndo.push({ball:index,paths:clone(ballState.balls[index].paths)});
 if(historyUndo.length>80)historyUndo.shift();historyRedo.length=0;
}

export { historyUndo, historyRedo, rememberDrawing, undoDrawing, redoDrawing, rememberPlayheadPaths };
