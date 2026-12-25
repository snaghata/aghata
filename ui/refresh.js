import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { routeTools } from '../editing/drawing.js?h=d07c23dfaab52e0a';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { refreshDelayPanel } from './delay-panel.js?h=313b68c07f817c90';
import { views } from './session.js?h=2aaf0cef49ae6621';

function refreshAdvanced(){uiUpdates.table();uiUpdates.sequence();uiUpdates.sound();uiUpdates.transport();uiUpdates.transportPanel();}

function refreshAll(){if(routeTools.includes(brush.tool)&&ballState.balls[ballState.selectedBall].playMode!=='playhead')uiActions.selectTool('pencil');uiUpdates.theme();uiUpdates.common();refreshAdvanced();uiUpdates.ballColors();uiUpdates.ballAppearanceSettings();for(const v of Object.values(views))refreshDelayPanel(v);changes.field=true;}

export { refreshAdvanced, refreshAll };
