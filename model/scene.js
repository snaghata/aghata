
const scene={
 warp:false,
 wallCollisions:false,
 batReturnForce:6,
 scale:Array.from({length:12},(_,i)=>i),
 grid:0,
 drawBank:0,
 banks:Array.from({length:9},()=>[]),
 tempo:120,
 pbAmount:1,
 pbGlide:120,
 // Position Looper: returns hit balls to their saved positions.
 looper:{running:false,sync:false}
};

const currentShapes=()=>scene.drawBank>=0?scene.banks[scene.drawBank]:[];

export { scene, currentShapes };
