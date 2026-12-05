// Rectangle recursion adapted from Jakub Červený's BSD-2-Clause Gilbert algorithm.
// See ../GILBERT-LICENSE.txt. Adaptive leaves retain the traversal ordering.
export const MODES=['bottom','top','height-middle','top-bottom','width-middle','left-right','center','edges'];
export function density(mode,x,y){
  const hx=1-Math.abs(2*x-1),hy=1-Math.abs(2*y-1);
  switch(mode){
    case 'bottom':return y;
    case 'top':return 1-y;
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
    const refinement=viewport.level ?? 3*density(mode,cx/width,screenY);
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
  return {points,leaves};
}
