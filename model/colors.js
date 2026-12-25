import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { preferences } from './preferences.js?h=0aea4a600ef4ce3c';

// Key colours. Mode 'each': every note of the three octaves has its own
// colour. Mode 'octave': the middle octave (48–59) is chosen and the lower
// octave is that colour darkened, the upper octave lightened, by
// preferences.keyShade per cent.
const MIDDLE=48;

function mixColor(color,target,amount){
 const a=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),b=[1,3,5].map(i=>parseInt(target.slice(i,i+2),16));
 return '#'+a.map((n,i)=>Math.round(n+(b[i]-n)*amount).toString(16).padStart(2,'0')).join('');
}

function ownColor(key){return preferences.keyColors[key]||defaultKeyColors.get(key)||'#7f9cd0';}

// The key whose colour is edited for a note (outer octaves edit the middle one in 'octave' mode).
function colorSourceNote(note){const oct=clamp(Math.floor((note-36)/12),0,2),pitch=((note%12)+12)%12;return preferences.keyColorMode==='octave'?MIDDLE+pitch:36+oct*12+pitch;}

function noteColor(note){
 const oct=clamp(Math.floor((note-36)/12),0,2),pitch=((note%12)+12)%12;
 if(preferences.keyColorMode!=='octave'||oct===1)return ownColor(36+oct*12+pitch);
 const base=ownColor(MIDDLE+pitch),amount=clamp(preferences.keyShade,0,100)/100;
 return mixColor(base,oct===0?'#000000':'#ffffff',amount);
}

const defaultKeyColors = new Map();

export { noteColor, colorSourceNote, mixColor, defaultKeyColors };
