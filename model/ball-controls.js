import { changes, music, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { ballState, masterPlayMode } from './balls.js?h=7b3601d915f3b083';
import { clearPairContacts, constrain } from '../physics/ball-body.js?h=214752e05a5a4f43';
import { setPlayheadDirection } from '../physics/playhead.js?h=8da2ef9a7837b9d1';
import { releasePlayheadContacts } from '../physics/playhead-notes.js?h=d5e5fbdc968acb5d';

function changeBall(row,key,value){
 if(row===0)ballState.master[key]=value;
 const common=['volume','octave','speed','magnet','gate'],targets=row===0?ballState.balls.filter(ball=>common.includes(key)||ball.playMode===masterPlayMode()):[ballState.balls[row-1]];
 for(const ball of targets){
  if(key==='direction')setPlayheadDirection(ball,value);else ball.settings[key]=value;
  if(key==='volume')music.setBallVolume(ballState.balls.indexOf(ball));
  if(key==='size'||(key==='bouncy'&&value===0))constrain(ball);
  if(key==='ghost'&&value)clearPairContacts(ball);
 }
 if(['bouncy','size','ghost','headSize','direction'].includes(key))uiUpdates.balls();uiUpdates.table();
}

function toggleBall(i){const ball=ballState.balls[i];ball.enabled=!ball.enabled;if(!ball.enabled){releasePlayheadContacts(ball);clearPairContacts(ball);ball.poopContacts?.clear();music.silenceBall(i);ball.bend=0;music.setPitchBend(i,0);}uiUpdates.balls();uiUpdates.table();changes.field=true;}

export { changeBall, toggleBall };
