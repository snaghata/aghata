// Project-level visual settings. Physics and audio do not consume these.
const BALL_APPEARANCES=Object.freeze(['default','glass','apple','joulu','beach','earth','moon','orange','fur']);
const ballAppearance=['default','default','default'];

// Older projects: YARN became BEACH BALL and EYEBALL became APPLE; every flat
// "-2d" variant opens as the ball it was made from.
const RENAMED={yarn:'beach',eye:'apple'};

function normalizeAppearance(value){
 if(typeof value!=='string')return 'default';
 value=value.replace(/-2d$/,'');value=RENAMED[value]??value;
 return BALL_APPEARANCES.includes(value)?value:'default';
}

function appearanceLabel(value){return value==='beach'?'BEACH BALL':value.toUpperCase();}

function setBallAppearance(index,value){
 if(Number.isInteger(index)&&index>=0&&index<ballAppearance.length)ballAppearance[index]=normalizeAppearance(value);
}

function restoreBallAppearances(saved,balls){
 for(let i=0;i<ballAppearance.length;i++){
  // 34c saved one appearance per mode; preserve that project's visible
  // choices when migrating to per-ball appearances.
  setBallAppearance(i,Array.isArray(saved)?saved[i]:saved?.[balls[i]?.playMode]);
 }
}

export { BALL_APPEARANCES, ballAppearance, normalizeAppearance, appearanceLabel, setBallAppearance, restoreBallAppearances };
