// Project-level visual settings. Physics and audio do not consume these.
// Each "-2d" variant scrolls its base texture flat inside the round mask.
const BALL_APPEARANCES=Object.freeze([
 'default','glass','glass-2d','eye','eye-2d','beach','beach-2d','earth','earth-2d',
 'moon','moon-2d','orange','orange-2d','fur','fur-2d'
]);
const ballAppearance=['default','default','default'];

// YARN was replaced by BEACH BALL; saved projects keep their choice.
const RENAMED={yarn:'beach','yarn-2d':'beach-2d'};

function normalizeAppearance(value){
 value=RENAMED[value]??value;
 return BALL_APPEARANCES.includes(value)?value:'default';
}

function isFlatAppearance(value){
 return value.endsWith('-2d');
}

function appearanceTextureName(value){
 return isFlatAppearance(value)?value.slice(0,-3):value;
}

function appearanceLabel(value){
 const name=appearanceTextureName(value),label=name==='beach'?'BEACH BALL':name.toUpperCase();
 return isFlatAppearance(value)?label+' 2D':label;
}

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

export { BALL_APPEARANCES, ballAppearance, isFlatAppearance, appearanceTextureName, appearanceLabel, setBallAppearance, restoreBallAppearances };
