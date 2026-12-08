// Gosper curve (flowsnake): the Peano curve's triangular-lattice cousin.
// Each segment is replaced by 7 segments, √7 times shorter and turned about
// 19.1°; every vertex visits the center of a hexagonal cell. Replacement keeps
// a segment's endpoints, so segments can refine independently and the curve
// stays connected at any mix of levels. That makes adaptive density simple:
// each segment refines toward the level its own position asks for.
import {density,levelOf,FINEST} from './geometry.mjs?v=gosper';

// Finest step, in curve units: the same 8-unit cell as the square curve.
export const STEP=8;
// Spacing of parallel neighbors at the finest level (rows of hexagons), so
// line thickness 1 fills the dense part.
export const ROW=STEP*Math.sqrt(3)/2;
const SHRINK=Math.sqrt(7),LOG_SHRINK=Math.log(SHRINK);

// Substitution rules A → A-B--B+A++AA+B-, B → +A-BB--B-A++A+B (60° turns),
// as each child's endpoint in the frame where the parent runs from 0 to 1.
const RULES={
  A:[['A',0],['B',-60],['B',-180],['A',-120],['A',0],['A',0],['B',60]],
  B:[['A',60],['B',0],['B',0],['B',-120],['A',-180],['A',-60],['B',0]],
};
const SPAN=[2.5,-Math.sqrt(3)/2],SPAN2=SPAN[0]**2+SPAN[1]**2;
const TURN=Math.atan2(-SPAN[1],SPAN[0]);
const CHILDREN={};
for(const type in RULES){
  let x=0,y=0;
  CHILDREN[type]=RULES[type].map(([child,degrees])=>{
    x+=Math.cos(degrees*Math.PI/180);y+=Math.sin(degrees*Math.PI/180);
    return {type:child,u:(x*SPAN[0]+y*SPAN[1])/SPAN2,v:(y*SPAN[0]-x*SPAN[1])/SPAN2};
  });
}
// The region a segment's subcurve fills (an island) is centered OFFSET·length
// to one side of the segment's midpoint (A and B islands on opposite sides);
// it lies within RADIUS·length of that center and covers everything within
// INSCRIBED·length. Measured numerically: 0.289, 0.593 and 0.434.
const OFFSET=Math.sqrt(3)/6,RADIUS=.6,INSCRIBED=.43;

// Root segment: one island, deep enough to cover the whole tall rectangle.
// Each level turns about 19.1°, so only one level can run along 0°, 60° and
// 120° on screen: spread picks the level at the sparse edge, the largest and
// most visible lines.
let rootCache=null;
function root(width,height,spread=0){
  const reach=Math.hypot(width/2+64,height/2+64)/INSCRIBED;
  const depth=Math.ceil(Math.log(reach/STEP)/LOG_SHRINK);
  const aligned=Math.max(0,Math.round(gosperLevel(FINEST-spread,depth)));
  const key=`${width}:${height}:${aligned}`;
  if(rootCache?.key===key)return rootCache;
  const length=STEP*SHRINK**depth,angle=-aligned*TURN;
  const dx=Math.cos(angle)*length,dy=Math.sin(angle)*length;
  // The island center is (dy, −dx)·OFFSET from the midpoint; put it at the middle.
  const cx=width/2-dy*OFFSET,cy=height/2+dx*OFFSET;
  rootCache={key,depth,p:[cx-dx/2,cy-dy/2],q:[cx+dx/2,cy+dy/2]};
  return rootCache;
}
// Fractional Gosper level for a square-curve level r: the same cell size,
// 8·2^(FINEST−r), measured in √7 steps below the root.
export function gosperLevel(r,depth){return depth-(FINEST-r)*Math.LN2/LOG_SHRINK;}

// Walks the curve over the viewport. level(x, y) gives the fractional level
// wanted at a point; between whole levels a segment's children morph from
// evenly spaced points on the segment to their true positions. Islands
// entirely off screen, or inside the solid interior, become null breaks.
function walk(width,height,viewport,level){
  const {depth,p,q}=root(width,height,viewport.spread);
  const margin=64;
  const x0=-margin,x1=width+margin,y0=viewport.top-margin,y1=viewport.top+viewport.height+margin;
  const hole=viewport.interior;
  const points=[];
  let open=false;
  function visit(px,py,qx,qy,type,g,t0,t1){
    const dx=qx-px,dy=qy-py,length=Math.hypot(dx,dy);
    const side=type==='A'?OFFSET:-OFFSET;
    const cx=(px+qx)/2+dy*side,cy=(py+qy)/2-dx*side,radius=RADIUS*length;
    if(cx+radius<x0||cx-radius>x1||cy+radius<y0||cy-radius>y1||
      (hole&&cx-radius>hole.x0&&cx+radius<hole.x1&&cy-radius>hole.y0&&cy+radius<hole.y1)){
      if(open){points.push(null);open=false;}
      return;
    }
    const wanted=Math.min(depth,level(cx,cy));
    if(g>=depth||wanted<=g){
      if(!open){points.push([px,py,t0]);open=true;}
      points.push([qx,qy,t1]);
      return;
    }
    const children=CHILDREN[type];
    if(wanted>=g+1){
      let ax=px,ay=py;
      children.forEach((child,i)=>{
        const bx=px+dx*child.u-dy*child.v,by=py+dy*child.u+dx*child.v;
        visit(ax,ay,bx,by,child.type,g+1,t0+(t1-t0)*i/7,t0+(t1-t0)*(i+1)/7);ax=bx;ay=by;
      });
      return;
    }
    // Partway to the next level: blend each child endpoint from its even
    // spacing along the segment toward its true position.
    const f=wanted-g;
    if(!open){points.push([px,py,t0]);open=true;}
    children.forEach((child,i)=>{
      const s=(i+1)/7,u=s+(child.u-s)*f,v=child.v*f;
      points.push([px+dx*u-dy*v,py+dy*u+dx*v,t0+(t1-t0)*s]);
    });
  }
  // Progress t is area traversed, like the square curve's: each finest step
  // covers one hexagon (√3/2·STEP²).
  visit(p[0],p[1],q[0],q[1],'A',0,0,7**depth*ROW*STEP);
  return points;
}
function wantedLevel(width,viewport){
  const {depth}=root(width,viewport.fullHeight,viewport.spread);
  return (x,y)=>gosperLevel(levelOf(density(viewport.mode,Math.max(0,Math.min(1,x/width)),Math.max(0,Math.min(1,(y-viewport.top)/viewport.height)),width,viewport.height,viewport.shortSide,viewport.ramp),viewport.spread),depth);
}
// Adaptive curve for the Continuous renderer: [x, y, t] points, null breaks.
export function gosperMorph(width,height,viewport){
  return walk(width,height,viewport,wantedLevel(width,{...viewport,fullHeight:height}));
}
// Single level: the whole curve at one level, the sparse-edge level (also
// the axis-aligned one), with no adaptive density.
export function gosperSingle(width,height,viewport){
  const {depth}=root(width,height,viewport.spread);
  const level=Math.max(0,Math.round(gosperLevel(FINEST-viewport.spread,depth)));
  return walk(width,height,viewport,()=>level);
}
// Whole levels for the Alpha renderer, with the range of levels in use.
// Each is cached over a quantized, overscanned viewport so scrolling reuses it.
const layerCache=new Map();
export function gosperLayers(width,height,viewport){
  const {depth}=root(width,height,viewport.spread);
  const finest=depth,coarsest=gosperLevel(FINEST-viewport.spread,depth);
  const block=256;
  const top=Math.floor(viewport.top/block)*block-block,bottom=Math.ceil((viewport.top+viewport.height)/block)*block+block;
  // The interior moves with the viewport; shrink it to what stays inside for
  // every viewport top in this block, so the cached layers stay valid.
  const now=viewport.interior,start=Math.floor(viewport.top/block)*block;
  const hole=now&&{x0:now.x0,x1:now.x1,y0:now.y0-viewport.top+start+block,y1:now.y1-viewport.top+start};
  const area={top,height:bottom-top,spread:viewport.spread,interior:hole&&hole.y1>hole.y0?hole:null};
  const key=[width,height,viewport.spread,top,bottom,hole?Object.values(hole).map(Math.round).join(','):''].join(':');
  const layers=[];
  for(let g=Math.max(0,Math.ceil(coarsest)-1);g<=finest;g++){
    const id=`${key}:${g}`;
    let layer=layerCache.get(id);
    if(!layer){layer={level:g,points:walk(width,height,area,()=>g)};layerCache.set(id,layer);}
    layers.push(layer);
  }
  // Keep only the current viewport's layers.
  for(const id of layerCache.keys())if(!id.startsWith(key+':'))layerCache.delete(id);
  return {layers,coarsest,finest};
}
export function gosperDepth(width,height,spread){return root(width,height,spread).depth;}
