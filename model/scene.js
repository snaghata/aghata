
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
 // HIDE ROUTES: only the drawing of the playhead routes; they keep working.
 routesVisible:true,
 // Position Looper: returns hit balls to their saved positions.
 looper:{running:false,sync:false}
};

const currentShapes=()=>scene.drawBank>=0?scene.banks[scene.drawBank]:[];

// TEXT on top (`overlay`) is only a picture: nothing in the physics, the
// turtle, bombs or pins ever meets it. They take their elements from here.
const isOverlay=shape=>shape.overlay===true;
function wallShapes(){const shapes=currentShapes();return shapes.some(isOverlay)?shapes.filter(shape=>!isOverlay(shape)):shapes;}

export { scene, currentShapes, wallShapes, isOverlay };
