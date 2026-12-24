
const wallMotion=new WeakMap();

function motionFor(shape){
  let motion=wallMotion.get(shape);
  if(!motion||motion.points!==shape.points){
    motion={points:shape.points,vx:0,vy:0,omega:0,flex:null};wallMotion.set(shape,motion);
  }
  return motion;
}

function shapePoints(shape){
  const motion=wallMotion.get(shape);
  if(!motion||motion.points!==shape.points||!motion.flex)return shape.points;
  return shape.points.map((p,i)=>({x:p.x+motion.flex[i].x,y:p.y+motion.flex[i].y}));
}

export { wallMotion, motionFor, shapePoints };
