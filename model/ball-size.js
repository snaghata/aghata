import { clamp } from '../core/constants.js?h=cac072f25f71f353';

// Keep project sizes in their established physical units. New HIT edits
// use a 1–50 display scale with endpoints 17 and 60 in those units.
const HIT_SIZE_MIN=17,HIT_SIZE_MAX=60,HIT_SIZE_STEPS=50;
function displayedHitSize(size){
 return Math.round(clamp(1+(size-HIT_SIZE_MIN)*(HIT_SIZE_STEPS-1)/(HIT_SIZE_MAX-HIT_SIZE_MIN),1,HIT_SIZE_STEPS));
}
function physicalHitSize(value){
 // Keep the original default/reset at physical size 20 exactly.
 if(value===displayedHitSize(20))return 20;
 return HIT_SIZE_MIN+(clamp(value,1,HIT_SIZE_STEPS)-1)*(HIT_SIZE_MAX-HIT_SIZE_MIN)/(HIT_SIZE_STEPS-1);
}

export { HIT_SIZE_MIN,HIT_SIZE_MAX,HIT_SIZE_STEPS,displayedHitSize,physicalHitSize };
