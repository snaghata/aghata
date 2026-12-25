import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { clearPlayheadPaths, setPathVisibility } from '../editing/route-editor.js?h=d02a518779c91e83';
import { setPlayheadSync } from './ball-table.js?h=088bac3cbd68068c';
import { makeHit } from './controls.js?h=4875b6e09e90a9bc';
import { box, svg } from './svg.js?h=02bc7a6934c5b6a0';

// The "playhead tools" column of the layout: route pencil and eraser, clear,
// hide / view and SYNC. Path mode, trigger / gate and bat mode are table
// columns (dir, action, ghost).
function bindPlayheadButtons(v){
 const art=v.playheadArt,[clearFrame,clearText,hideFrame,hideText,syncFrame,syncText,pencil,eraserFrame,eraserIcon]=art.children;
 // The view is hidden while binding, so the pencil group's box comes from
 // the eraser square below it.
 const eraserBox=box(eraserFrame),pencilBox={...eraserBox,y:eraserBox.y-eraserBox.h};
 v.playheadButtons={};
 function addButton(name,frame,nodes,text,accessible,action){
  const b=frame===pencil?pencilBox:box(frame),rect=svg('rect',{x:b.x+1,y:b.y+1,width:b.w-2,height:b.h-2,fill:'none','pointer-events':'none'});
  art.insertBefore(rect,art.firstChild);
  const target=makeHit(v,b,accessible,()=>{
   const ball=ballState.balls[ballState.selectedBall];if(ball.playMode!=='playhead'){uiUpdates.status('select a playhead ball');return;}
   action(ball);uiUpdates.table();changes.field=true;
  });
  v.playheadButtons[name]={rect,text,target,art:nodes};
 }
 addButton('path',pencil,[pencil],null,'Draw playhead path',ball=>{setPathVisibility(ball,true);uiActions.selectTool(brush.tool==='playheadPath'?'pencil':'playheadPath');});
 addButton('eraser',eraserFrame,[eraserFrame,eraserIcon],null,'Erase playhead path',ball=>{setPathVisibility(ball,true);uiActions.selectTool(brush.tool==='playheadEraser'?'pencil':'playheadEraser');});
 addButton('clear',clearFrame,[clearFrame,clearText],clearText,'Clear playhead paths',()=>{if(clearPlayheadPaths(ballState.selectedBall))uiUpdates.balls();});
 addButton('view',hideFrame,[hideFrame,hideText],hideText,'View / hide playhead paths',ball=>{setPathVisibility(ball,!ball.pathsVisible);});
 addButton('sync',syncFrame,[syncFrame,syncText],syncText,'Playhead sync',ball=>{setPlayheadSync(ballState.selectedBall,!ball.settings.sync);});
}

export { bindPlayheadButtons };
