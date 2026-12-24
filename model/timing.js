import { clamp, durationChoices } from '../core/constants.js?h=cac072f25f71f353';

// Musical lengths for the loop column (beats; 1/1 = one 4/4 bar). Triplets
// sit between their straight neighbours so dragging stays monotonic.
const loopChoices=[['16/1',64],['12/1',48],['8/1',32],['6/1',24],['4/1',16],['3/1',12],['2/1',8],['1/1',4],['1/2',2],['1/2T',4/3],['1/4',1],['1/4T',2/3],['1/8',.5],['1/8T',1/3],['1/16',.25],['1/16T',1/6]];
const loopLabels=loopChoices.map(([label])=>label);
const loopBeatValues=loopChoices.map(([,beats])=>beats);
const defaultLoopValue=loopLabels.indexOf('1/4');

function loopBeats(settings){return loopBeatValues[clamp(Math.round(settings.loopValue??defaultLoopValue),0,loopChoices.length-1)];}

function loopLabel(settings){return loopLabels[clamp(Math.round(settings.loopValue??defaultLoopValue),0,loopChoices.length-1)];}

// Projects before 33l stored only `loop`, an index into durationChoices.
function normalizeLoopSettings(settings,stored){
 if(!Number.isFinite(stored?.loopValue)){const label=durationChoices[clamp(Math.round(stored?.loop??9),0,durationChoices.length-1)];settings.loopValue=Math.max(0,loopLabels.indexOf(label));}
 settings.loopValue=clamp(Math.round(settings.loopValue),0,loopChoices.length-1);
 settings.loopSeconds=clamp(Number.isFinite(stored?.loopSeconds)?stored.loopSeconds:2,.05,30);
 settings.sync=Boolean(stored?.sync);
 return settings;
}

// The loop value whose length is closest to `seconds` at `tempo`.
function nearestLoopValue(seconds,tempo){
 const beats=seconds*tempo/60;let best=defaultLoopValue,error=Infinity;
 loopBeatValues.forEach((value,i)=>{const e=Math.abs(Math.log(value/beats));if(e<error){error=e;best=i;}});return best;
}

function secondsLabel(seconds){return `${seconds<10?seconds.toFixed(2):seconds.toFixed(1)}s`;}

export { loopChoices, loopLabels, loopBeatValues, defaultLoopValue, loopBeats, loopLabel, normalizeLoopSettings, nearestLoopValue, secondsLabel };
