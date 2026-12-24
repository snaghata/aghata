import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { routeTools } from '../editing/drawing.js?h=5f5551d322ebfb2c';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { refreshDelayPanel } from './delay-panel.js?h=aa0b7e38aef42c9d';
import { views } from './session.js?h=2aaf0cef49ae6621';

function refreshAdvanced(){uiUpdates.table();uiUpdates.sequence();uiUpdates.sound();uiUpdates.transport();uiUpdates.transportPanel();}

function refreshAll(){if(routeTools.includes(brush.tool)&&ballState.balls[ballState.selectedBall].playMode!=='playhead')uiActions.selectTool('pencil');uiUpdates.theme();uiUpdates.common();refreshAdvanced();uiUpdates.ballColors();uiUpdates.ballAppearanceSettings();for(const v of Object.values(views))refreshDelayPanel(v);changes.field=true;}

export { refreshAdvanced, refreshAll };
