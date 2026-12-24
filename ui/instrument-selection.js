import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { routeTools } from '../editing/drawing.js?h=966f5066cffc56eb';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { viewState } from './session.js?h=2aaf0cef49ae6621';

function selectBall(i,fromHeader=false){if(fromHeader){viewState.testKeys=ballState.selectedBall===i?!viewState.testKeys:true;uiUpdates.status(viewState.testKeys?'keys: sound test':'keys: wall colours');}uiActions.stopKeyNotes();ballState.selectedBall=i;if(routeTools.includes(brush.tool)&&ballState.balls[i].playMode!=='playhead')uiActions.selectTool('pencil');changes.field=true;uiUpdates.advanced();}

export { selectBall };
