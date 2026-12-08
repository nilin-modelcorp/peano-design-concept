// Rectangle recursion adapted from Jakub Červený's BSD-2-Clause Gilbert algorithm.
// See ../GILBERT-LICENSE.txt. Adaptive leaves retain the traversal ordering.
// Subdivision levels 0…FINEST have cells of 8·2^(FINEST−level) curve units:
// level FINEST is the 8-unit dense cell, level 0 is 32× larger. spread is
// how many levels coarser the sparse end is (default 3, an 8× larger cell).
export const FINEST=5,LEVELS=FINEST+1;
export function levelOf(densityValue,spread=3){return FINEST-spread*(1-densityValue);}
export function cellSize(level){return 8*2**(FINEST-level);}
export const MODES=['bottom','top','height-middle','top-bottom','width-middle','left-right','center','edges'];
// ramp is the frame width: ramp length as a fraction of the reference length.
export function density(mode,x,y,width=1,height=1,shortSide=false,ramp=0.25){
  const reference=Math.min(width,height);
  const sx=shortSide?width/reference:1,sy=shortSide?height/reference:1;
  // Quarter-length ramps (the default) leave a flat middle, matching Cantor.
  const hx=Math.min(1,Math.min(x,1-x)*sx/ramp),hy=Math.min(1,Math.min(y,1-y)*sy/ramp);
  // One-sided ramps span four frame widths: the full reference by default.
  const one=4*ramp;
  switch(mode){
    case 'bottom':return Math.min(1,y*sy/one);
    case 'top':return Math.min(1,(1-y)*sy/one);
    case 'height-middle':return hy;
    case 'top-bottom':return 1-hy;
    case 'width-middle':return hx;
    case 'left-right':return 1-hx;
    case 'center':return Math.min(hx,hy);
    case 'edges':return 1-Math.min(hx,hy);
    default:throw Error('Unknown density mode');
  }
}
export function buildCurve(mode,width=1024,height=16384,viewport={top:0,height}){
  const leaves=[];
  function visit(x,y,ax,ay,bx,by){
    const w=Math.abs(ax+ay),h=Math.abs(bx+by);
    const dx=Math.sign(ax),dy=Math.sign(ay),ex=Math.sign(bx),ey=Math.sign(by);
    const farX=x+ax-dx+bx-ex,farY=y+ay-dy+by-ey;
    const left=Math.min(x,farX),top=Math.min(y,farY);
    const right=Math.max(x,farX)+1,bottom=Math.max(y,farY)+1;
    const cx=(left+right)/2,cy=(top+bottom)/2;
    // Refinement changes recursively in powers of two; physical cells stay square.
    const screenY=Math.max(0,Math.min(1,(cy-viewport.top)/viewport.height));
    // Only visible regions need fine geometry. Offscreen cells, beyond a
    // one-cell buffer, stay whole: the traversal remains connected.
    const visible=bottom>=viewport.top-64&&top<=viewport.top+viewport.height+64;
    let refinement=viewport.level ?? levelOf(density(mode,cx/width,screenY,width,viewport.height,viewport.shortSide,viewport.ramp),viewport.spread);
    // A fixed level is only needed up to the finest level any nearby point
    // uses. The bound is checked only for cells that would otherwise split.
    if(visible&&viewport.level!==undefined&&viewport.cap&&Math.max(w,h)>cellSize(refinement))refinement=Math.min(refinement,Math.ceil(viewport.cap(left,top,right,bottom)));
    const target=visible?cellSize(refinement):Infinity;
    // Cells entirely under a solid fill stay whole: they are never seen.
    const hole=viewport.hole;
    const hidden=hole&&left>=hole.left&&right<=hole.right&&top>=hole.top&&bottom<=hole.bottom;
    if(hidden||Math.max(w,h)<=target){leaves.push({left,top,right,bottom,cx,cy});return;}
    let a=Math.floor(ax/2),b=Math.floor(ay/2),c=Math.floor(bx/2),d=Math.floor(by/2);
    if(2*w>3*h){
      if(Math.abs(a+b)%2&&w>2){a+=dx;b+=dy;}
      visit(x,y,a,b,bx,by);visit(x+a,y+b,ax-a,ay-b,bx,by);
    }else{
      if(Math.abs(c+d)%2&&h>2){c+=ex;d+=ey;}
      visit(x,y,c,d,a,b);visit(x+c,y+d,ax,ay,bx-c,by-d);
      visit(x+ax-dx+c-ex,y+ay-dy+d-ey,-c,-d,-(ax-a),-(ay-b));
    }
  }
  visit(0,0,0,height,width,0);
  // Polyline points are only drawn in alpha mode; build them on first use.
  let points=null;
  return {leaves,get points(){return points??=leafPolyline(leaves);}};
}
function leafPolyline(leaves){
  const points=[[leaves[0].cx,leaves[0].cy]];
  for(let i=1;i<leaves.length;i++){
    const a=leaves[i-1],b=leaves[i];
    if(a.right===b.left||b.right===a.left){
      const low=Math.max(a.top,b.top),high=Math.min(a.bottom,b.bottom);
      if(high<=low)throw Error('Nonadjacent leaves');
      const y=(low+high)/2;
      points.push([a.cx,y],[b.cx,y],[b.cx,b.cy]);
    }else if(a.bottom===b.top||b.bottom===a.top){
      const low=Math.max(a.left,b.left),high=Math.min(a.right,b.right);
      if(high<=low)throw Error('Nonadjacent leaves');
      const x=(low+high)/2;
      points.push([x,a.cy],[x,b.cy],[b.cx,b.cy]);
    }else throw Error('Disconnected traversal');
  }
  // Stable traversal progress, equivalent to distance on the finest uniform curve.
  let area=0;
  const centers=leaves.map(leaf=>{const size=(leaf.right-leaf.left)*(leaf.bottom-leaf.top);const t=area+size/2;area+=size;return t;});
  points[0][2]=centers[0];
  for(let i=1;i<leaves.length;i++){
    const start=(i-1)*3,p0=points[start],p1=points[start+1],p2=points[start+2],p3=points[start+3];
    const l1=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]),l2=Math.hypot(p2[0]-p1[0],p2[1]-p1[1]),l3=Math.hypot(p3[0]-p2[0],p3[1]-p2[1]);
    const total=l1+l2+l3,from=centers[i-1],span=centers[i]-from;
    p1[2]=from+span*(total?l1/total:1);p2[2]=from+span*(total?(l1+l2)/total:1);p3[2]=from+span;
  }
  return points;
}

// viewport.interior (viewport fractions, from denseInterior) is covered by a
// solid fill. Convert it to curve units that stay covered for every scroll
// position sharing this cache block, shrunk by a margin for snapping and
// stroke width so no visible geometry is coarsened.
function solidHole(width,viewport,block){
  const box=viewport.interior;
  if(!box)return null;
  const margin=16,first=Math.floor(viewport.top/block)*block,h=viewport.height;
  const hole={
    left:box.x0<=0?-Infinity:Math.ceil(box.x0*width+margin),
    right:box.x1>=1?Infinity:Math.floor(box.x1*width-margin),
    top:box.y0<=0?-Infinity:Math.ceil(first+block+box.y0*h+margin),
    bottom:box.y1>=1?Infinity:Math.floor(first+box.y1*h-margin),
  };
  return hole.right>hole.left&&hole.bottom>hole.top?hole:null;
}

// Highest level (0–FINEST) used anywhere near a cell for any scroll position
// sharing this cache block. Morphing at level r reads levels floor(r)
// and floor(r)+1 (weight 0 at integers), and alpha draws level L only where
// its level > L−1, so level L may stop at ceil of this bound. Every mode's
// density is unimodal or monotone per axis, so its maximum over a rectangle
// lies at an endpoint or at the axis midpoint.
function levelCap(width,viewport,block){
  const {mode,shortSide,ramp=0.25,spread=3}=viewport;
  if(!mode)return null;
  // Morphed points stay within the coarsest cell in use.
  const h=viewport.height,first=Math.floor(viewport.top/block)*block,margin=cellSize(FINEST-Math.ceil(spread));
  const clamp=v=>Math.max(0,Math.min(1,v));
  const cap=(left,top,right,bottom)=>{
    const ya=(top-margin-first-block)/h,yb=(bottom+margin-first)/h;
    if(yb<0||ya>1)return 0;
    const xa=clamp((left-margin)/width),xb=clamp((right+margin)/width);
    const ys=[clamp(ya),clamp(yb),clamp(Math.max(ya,Math.min(yb,.5)))],xs=[xa,xb,Math.max(xa,Math.min(xb,.5))];
    let best=0;
    for(const x of xs)for(const y of ys)best=Math.max(best,density(mode,x,y,width,h,shortSide,ramp));
    return levelOf(best,spread);
  };
  cap.key=[mode,shortSide,ramp,spread,h].join(',');
  return cap;
}
// Union of ascending arrays, without duplicates, in linear time.
function mergeSorted(lists){
  const out=[],cursors=lists.map(()=>0);
  for(;;){
    let next=Infinity;
    for(let i=0;i<lists.length;i++)if(cursors[i]<lists[i].length)next=Math.min(next,lists[i][cursors[i]]);
    if(next===Infinity)return out;
    out.push(next);
    for(let i=0;i<lists.length;i++)while(cursors[i]<lists[i].length&&lists[i][cursors[i]]===next)cursors[i]++;
  }
}

// One bounded cache, shared by both renderers. Quantized viewport bounds
// provide overscan so normal scrolling reuses geometry and correspondences.
let preparedCache=null;
function prepare(width,height,viewport){
  const block=256;
  const top=Math.max(0,Math.floor(viewport.top/block)*block-block);
  const bottom=Math.min(height,Math.ceil((viewport.top+viewport.height)/block)*block+block);
  const hole=solidHole(width,viewport,block);
  const cap=levelCap(width,viewport,block);
  const key=[width,height,top,bottom,hole?Object.values(hole).join(','):'',cap?.key??''].join(':');
  if(preparedCache?.key===key)return preparedCache;
  // The same hole and cap at every level keep shared leaves identical across levels.
  const curves=Array.from({length:LEVELS},(_,level)=>buildCurve('bottom',width,height,{top,height:bottom-top,level,hole,cap}));
  // Leaf centers per level as flat typed arrays: progress t, x, y.
  const layers=curves.map(({leaves})=>{
    const n=leaves.length,t=new Float64Array(n),x=new Float64Array(n),y=new Float64Array(n);
    let progress=0;
    for(let i=0;i<n;i++){
      const leaf=leaves[i],area=(leaf.right-leaf.left)*(leaf.bottom-leaf.top);
      t[i]=progress+area/2;x[i]=leaf.cx;y[i]=leaf.cy;progress+=area;
    }
    return {t,x,y,length:n};
  });
  const parameters=mergeSorted(layers.map(layer=>layer.t));
  const cursors=new Array(LEVELS).fill(0),stride=2*LEVELS;
  const samples=new Float64Array(parameters.length*stride);
  const minY=new Float64Array(parameters.length),maxY=new Float64Array(parameters.length);
  for(let i=0;i<parameters.length;i++){
    const t=parameters[i];let low=Infinity,high=-Infinity;
    for(let level=0;level<LEVELS;level++){
      const layer=layers[level],ts=layer.t;
      while(cursors[level]<layer.length-2&&ts[cursors[level]+1]<t)cursors[level]++;
      const a=cursors[level],b=Math.min(a+1,layer.length-1);
      const fraction=ts[b]===ts[a]?0:Math.max(0,Math.min(1,(t-ts[a])/(ts[b]-ts[a])));
      const offset=i*stride+level*2;
      samples[offset]=layer.x[a]+(layer.x[b]-layer.x[a])*fraction;
      const y=layer.y[a]+(layer.y[b]-layer.y[a])*fraction;
      samples[offset+1]=y;low=Math.min(low,y);high=Math.max(high,y);
    }
    minY[i]=low;maxY[i]=high;
  }
  preparedCache={key,curves,samples,parameters,minY,maxY,count:parameters.length};
  return preparedCache;
}
export function subdivisionLayers(width,height,viewport){
  return prepare(width,height,viewport).curves;
}

// Continuous correspondence between levels, precomputed only when the
// overscan region changes. The hot loop has no per-iteration array allocations.
export function morphCurve(mode,width,height,viewport){
  const {samples,parameters,minY,maxY,count}=prepare(width,height,viewport);
  const points=[];
  const low=viewport.top-64,high=viewport.top+viewport.height+64;
  let inRun=false;
  for(let i=0;i<count;i++){
    const offset=i*2*LEVELS;
    if(maxY[i]<low||minY[i]>high){
      // null breaks prevent connecting across culled parts of the traversal.
      if(inRun){points.push(null);inRun=false;}
      continue;
    }
    inRun=true;
    let x=samples[offset],y=samples[offset+1];
    let r=viewport.morphLevel ?? levelOf(density(mode,x/width,Math.max(0,Math.min(1,(y-viewport.top)/viewport.height)),width,viewport.height,viewport.shortSide,viewport.ramp),viewport.spread);
    // Solve r = levelOf(density(position(r))). Both maps are piecewise linear, so
    // secant steps usually land in two or three iterations; the damped
    // fixed-point step is the fallback whenever a secant step leaves [0, 3].
    let previousR=NaN,previousGap=NaN;
    for(let iteration=0;iteration<24;iteration++){
      const coarse=Math.floor(r),fine=Math.min(FINEST,coarse+1),fraction=r-coarse;
      const a=offset+coarse*2,b=offset+fine*2;
      x=samples[a]+(samples[b]-samples[a])*fraction;
      y=samples[a+1]+(samples[b+1]-samples[a+1])*fraction;
      if(viewport.morphLevel!==undefined)break;
      const next=levelOf(density(mode,x/width,Math.max(0,Math.min(1,(y-viewport.top)/viewport.height)),width,viewport.height,viewport.shortSide,viewport.ramp),viewport.spread);
      // 1e-6 subdivision error is far below the renderer's pixel tolerance.
      const gap=next-r;
      if(Math.abs(gap)<1e-6)break;
      let step=gap!==previousGap?r-gap*(r-previousR)/(gap-previousGap):NaN;
      if(!(step>=0&&step<=FINEST))step=(r+next)/2;
      previousR=r;previousGap=gap;r=step;
    }
    points.push([x,y,parameters[i]]);
  }
  return points;
}

// Remove only screen-subpixel bends; keep visible turns and endpoints.
export function simplifyPolyline(points,tolerance){
  if(points.length<3)return points;
  const keep=new Uint8Array(points.length);keep[0]=keep[points.length-1]=1;
  const stack=[[0,points.length-1]],limit=tolerance*tolerance;
  while(stack.length){
    const [first,last]=stack.pop(),a=points[first],b=points[last];
    const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
    let greatest=limit,index=-1;
    for(let i=first+1;i<last;i++){
      const p=points[i],t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)):0;
      const distance=(p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dy)**2;
      if(distance>greatest){greatest=distance;index=i;}
    }
    if(index!==-1){keep[index]=1;stack.push([first,index],[index,last]);}
  }
  return points.filter((_,i)=>keep[i]);
}

// The flat region where density reaches 1, as viewport fractions, or null when
// a mode is only maximal on a boundary line (top-bottom, left-right, edges).
export function denseInterior(mode,width=1,height=1,shortSide=false,ramp=0.25){
  const reference=Math.min(width,height);
  const sx=shortSide?width/reference:1,sy=shortSide?height/reference:1;
  const mx=ramp/sx,my=ramp/sy,one=4*ramp;
  const full=[0,1];
  const rows={'bottom':[one/sy,1],'top':[0,1-one/sy],'height-middle':[my,1-my],'center':[my,1-my],'width-middle':full}[mode];
  const cols={'width-middle':[mx,1-mx],'center':[mx,1-mx]}[mode]??full;
  if(!rows)return null;
  const [x0,x1]=cols,[y0,y1]=rows;
  return x1>x0&&y1>y0?{x0,x1,y0,y1}:null;
}
