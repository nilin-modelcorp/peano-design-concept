// Rectangle recursion adapted from Jakub Červený's BSD-2-Clause Gilbert algorithm.
// See ../GILBERT-LICENSE.txt. Adaptive leaves retain the traversal ordering.
export const MODES=['bottom','top','height-middle','top-bottom','width-middle','left-right','center','edges'];
export function density(mode,x,y,width=1,height=1,shortSide=false){
  const reference=Math.min(width,height);
  const sx=shortSide?width/reference:1,sy=shortSide?height/reference:1;
  // Quarter-length ramps leave a flat middle, matching Cantor.
  const hx=Math.min(1,4*Math.min(x,1-x)*sx),hy=Math.min(1,4*Math.min(y,1-y)*sy);
  switch(mode){
    case 'bottom':return Math.min(1,y*sy);
    case 'top':return Math.min(1,(1-y)*sy);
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
    // Only visible regions need fine geometry. Keep the offscreen traversal
    // connected but coarse, including a one-cell buffer at either edge.
    const visible=bottom>=viewport.top-64&&top<=viewport.top+viewport.height+64;
    const refinement=viewport.level ?? 3*density(mode,cx/width,screenY,width,viewport.height,viewport.shortSide);
    const target=visible?64*2**(-refinement):64;
    if(Math.max(w,h)<=target){leaves.push({left,top,right,bottom,cx,cy});return;}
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
    const start=(i-1)*3;
    const lengths=[1,2,3].map(j=>Math.hypot(points[start+j][0]-points[start+j-1][0],points[start+j][1]-points[start+j-1][1]));
    const total=lengths.reduce((a,b)=>a+b,0);let distance=0;
    for(let j=1;j<=3;j++){distance+=lengths[j-1];points[start+j][2]=centers[i-1]+(centers[i]-centers[i-1])*(total?distance/total:1);}
  }
  return {points,leaves};
}

// One bounded cache, shared by both renderers. Quantized viewport bounds
// provide overscan so normal scrolling reuses geometry and correspondences.
let preparedCache=null;
function prepare(width,height,viewport){
  const block=256;
  const top=Math.max(0,Math.floor(viewport.top/block)*block-block);
  const bottom=Math.min(height,Math.ceil((viewport.top+viewport.height)/block)*block+block);
  const key=`${width}:${height}:${top}:${bottom}`;
  if(preparedCache?.key===key)return preparedCache;
  const curves=Array.from({length:4},(_,level)=>buildCurve('bottom',width,height,{top,height:bottom-top,level}));
  const layers=curves.map(({leaves})=>{
    let progress=0;
    return leaves.map(leaf=>{
      const area=(leaf.right-leaf.left)*(leaf.bottom-leaf.top);
      const vertex={t:progress+area/2,x:leaf.cx,y:leaf.cy};
      progress+=area;return vertex;
    });
  });
  const parameters=[...new Set(layers.flatMap(layer=>layer.map(p=>p.t)))].sort((a,b)=>a-b);
  const cursors=[0,0,0,0];
  const samples=new Float64Array(parameters.length*8);
  const minY=new Float64Array(parameters.length),maxY=new Float64Array(parameters.length);
  for(let i=0;i<parameters.length;i++){
    const t=parameters[i];let low=Infinity,high=-Infinity;
    for(let level=0;level<4;level++){
      const layer=layers[level];
      while(cursors[level]<layer.length-2&&layer[cursors[level]+1].t<t)cursors[level]++;
      const a=layer[cursors[level]],b=layer[Math.min(cursors[level]+1,layer.length-1)];
      const fraction=b.t===a.t?0:Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t)));
      const offset=i*8+level*2;
      samples[offset]=a.x+(b.x-a.x)*fraction;
      const y=a.y+(b.y-a.y)*fraction;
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
    const offset=i*8;
    if(maxY[i]<low||minY[i]>high){
      // null breaks prevent connecting across culled parts of the traversal.
      if(inRun){points.push(null);inRun=false;}
      continue;
    }
    inRun=true;
    let x=samples[offset],y=samples[offset+1];
    let r=viewport.morphLevel ?? 3*density(mode,x/width,Math.max(0,Math.min(1,(y-viewport.top)/viewport.height)),width,viewport.height,viewport.shortSide);
    for(let iteration=0;iteration<24;iteration++){
      const coarse=Math.floor(r),fine=Math.min(3,coarse+1),fraction=r-coarse;
      const a=offset+coarse*2,b=offset+fine*2;
      x=samples[a]+(samples[b]-samples[a])*fraction;
      y=samples[a+1]+(samples[b+1]-samples[a+1])*fraction;
      if(viewport.morphLevel!==undefined)break;
      const next=3*density(mode,x/width,Math.max(0,Math.min(1,(y-viewport.top)/viewport.height)),width,viewport.height,viewport.shortSide);
      // 1e-6 subdivision error is far below the renderer's pixel tolerance.
      if(Math.abs(next-r)<1e-6)break;
      r=(r+next)/2;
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
export function denseInterior(mode,width=1,height=1,shortSide=false){
  const reference=Math.min(width,height);
  const sx=shortSide?width/reference:1,sy=shortSide?height/reference:1;
  const mx=1/(4*sx),my=1/(4*sy);
  const full=[0,1];
  const rows={'bottom':[1/sy,1],'top':[0,1-1/sy],'height-middle':[my,1-my],'center':[my,1-my],'width-middle':full}[mode];
  const cols={'width-middle':[mx,1-mx],'center':[mx,1-mx]}[mode]??full;
  if(!rows)return null;
  const [x0,x1]=cols,[y0,y1]=rows;
  return x1>x0&&y1>y0?{x0,x1,y0,y1}:null;
}
