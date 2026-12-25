import { changes, music, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { ballState, masterPlayMode } from './balls.js?h=609e2b69bb179cd8';
import { clearPairContacts, constrain } from '../physics/ball-body.js?h=7bbda63c5e1120d1';
import { setPlayheadDirection } from '../physics/playhead.js?h=3e5fef22a7f5df21';
import { releasePlayheadContacts } from '../physics/playhead-notes.js?h=5df397da5ee2ec47';

function changeBall(row,key,value){
 if(row===0)ballState.master[key]=value;
 const common=['volume','octave','speed','magnet','gate'],targets=row===0?ballState.balls.filter(ball=>common.includes(key)||ball.playMode===masterPlayMode()):[ballState.balls[row-1]];
 for(const ball of targets){
  if(key==='direction')setPlayheadDirection(ball,value);else ball.settings[key]=value;
  if(key==='volume')music.setBallVolume(ballState.balls.indexOf(ball));
  if(key==='size'||(key==='bouncy'&&value===0))constrain(ball);
  if(key==='ghost'&&value)clearPairContacts(ball);
  if(key==='ghostPlus'){ball.passing?.clear();if(value){ball.drawnContact=null;ball.wallContact=null;}}
 }
 if(['bouncy','size','ghost','ghostPlus','headSize','direction'].includes(key))uiUpdates.balls();uiUpdates.table();
}

// GHOST of a hit ball: OFF meets lines and balls, ON passes through the other
// balls, GHOST+ passes through everything drawn (playing it) but meets balls.
const HIT_GHOSTS=['off','on','ghost+'];
function hitGhost(settings){return settings.ghostPlus&&!settings.ghost?'ghost+':settings.ghost?'on':'off';}
function setHitGhost(row,mode){changeBall(row,'ghost',mode==='on');changeBall(row,'ghostPlus',mode==='ghost+');}

function toggleBall(i){const ball=ballState.balls[i];ball.enabled=!ball.enabled;if(!ball.enabled){ball.passing?.clear();releasePlayheadContacts(ball);clearPairContacts(ball);ball.poopContacts?.clear();music.silenceBall(i);ball.bend=0;music.setPitchBend(i,0);}uiUpdates.balls();uiUpdates.table();changes.field=true;}

export { HIT_GHOSTS, hitGhost, setHitGhost, changeBall, toggleBall };
