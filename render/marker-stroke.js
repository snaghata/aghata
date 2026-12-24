import { changes } from '../core/bridge.js?h=680d3db0c957a147';

// The MARKER brush's line: the user's scanned thick pen line
// (scan/marker-stroke.svg → work/extract-brushes.cjs → assets/brushes/marker.json).
// Each row across the line holds its left and right ink edge and the white
// gaps inside it, in widths relative to the line's overall direction.
// Loaded once; until then MARKER draws as SOLID.
let marker=null;

if(typeof fetch!=='undefined')fetch(new URL('../assets/brushes/marker.json',import.meta.url).href).then(r=>r.json()).then(data=>{marker=data;changes.field=true;}).catch(()=>{});

function markerStroke(){return marker;}

export { markerStroke };
