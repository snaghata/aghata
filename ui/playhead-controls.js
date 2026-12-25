import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { clearPlayheadPaths, setRoutesVisible } from '../editing/route-editor.js?h=74b9770bdd860d92';
import { setPlayheadSync } from './ball-table.js?h=4b0db9f3fc077175';
import { makeHit } from './controls.js?h=814169bd6dd020c0';
import { box, svg } from './svg.js?h=02bc7a6934c5b6a0';

// The "playhead tools" column of the layout: route pencil and eraser, clear
// and SYNC. Path mode, trigger / gate and bat mode are table columns (dir,
// action, ghost); HIDE ROUTES is next to the hit / playhead button.
function bindPlayheadButtons(v){
 const art=v.playheadArt,[clearFrame,clearText,hideFrame,hideText,syncFrame,syncText,pencil,eraserFrame,eraserIcon]=art.children;
 hideFrame.remove();hideText.remove();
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
 addButton('path',pencil,[pencil],null,'Draw playhead path',()=>{setRoutesVisible(true);uiActions.selectTool(brush.tool==='playheadPath'?'pencil':'playheadPath');});
 addButton('eraser',eraserFrame,[eraserFrame,eraserIcon],null,'Erase playhead path',()=>{setRoutesVisible(true);uiActions.selectTool(brush.tool==='playheadEraser'?'pencil':'playheadEraser');});
 addButton('clear',clearFrame,[clearFrame,clearText],clearText,'Clear playhead paths',()=>{if(clearPlayheadPaths(ballState.selectedBall))uiUpdates.balls();});
 addButton('sync',syncFrame,[syncFrame,syncText],syncText,'Playhead sync',ball=>{setPlayheadSync(ballState.selectedBall,!ball.settings.sync);});
}

export { bindPlayheadButtons };
