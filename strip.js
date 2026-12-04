// Generalized Hilbert (Gilbert) traversal, adapted from Jakub Červený.
// BSD-2-Clause; see GILBERT-LICENSE.txt and https://github.com/jakubcerveny/gilbert.
const canvas=document.querySelector('#curve');
const context=canvas.getContext('2d');
// A single fixed rectangular traversal. Generate only recursion branches
// intersecting the viewport; never regenerate its enclosing dimensions.
const WIDTH=32, HEIGHT=2**40;
let step=10, frame=0;
function visiblePoints(width,height,low,high) {
  const result=[];
  let index=0;
  function visit(x,y,ax,ay,bx,by){
    const w=Math.abs(ax+ay),h=Math.abs(bx+by);
    const dx=Math.sign(ax),dy=Math.sign(ay),ex=Math.sign(bx),ey=Math.sign(by);
    const endY=y+ay-dy+by-ey;
    if(Math.max(y,endY)<low || Math.min(y,endY)>high){index+=w*h;return;}
    if(h===1){for(let i=0;i<w;i++){const py=y+i*dy;if(py>=low&&py<=high)result.push([x+i*dx,py,index]);index++;}return;}
    if(w===1){for(let i=0;i<h;i++){const py=y+i*ey;if(py>=low&&py<=high)result.push([x+i*ex,py,index]);index++;}return;}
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
  visit(0,0,0,height,width,0);return result;
}
let offset=0;
const SPEED=46; // CSS pixels of path length per second, independent of direction.
let ballIndex=null,lastTime=null,cacheKey='',points=[],pointMap=new Map();
function ballPosition(){
  const base=Math.floor(ballIndex),a=pointMap.get(base),b=pointMap.get(base+1);
  if(!a||!b)return null;
  const t=ballIndex-base;
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
}
function anchorBall(top,h){
  const target=(top+h*.46-40)/step;
  let best=null,score=Infinity;
  for(const p of points){
    if(!pointMap.has(p[2]+1))continue;
    const distance=Math.abs(p[1]-target)+Math.abs(p[0]-(WIDTH-1)/2)*.08;
    if(distance<score){score=distance;best=p;}
  }
  if(best)ballIndex=best[2];
}
function draw(time=performance.now()){
  frame=0;
  const ratio=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  context.setTransform(ratio,0,0,ratio,0,0);context.clearRect(0,0,w,h);
  step=Math.min(11,(w-48)/(WIDTH-1));
  const top=offset+scrollY,left=(w-(WIDTH-1)*step)/2;
  const low=Math.floor((top-40)/step)-4,high=Math.ceil((top+h-40)/step)+4;
  const key=`${low}:${high}`;
  if(key!==cacheKey){
    points=visiblePoints(WIDTH,HEIGHT,low,high);
    pointMap=new Map(points.map(p=>[p[2],p]));cacheKey=key;
  }
  const elapsed=lastTime===null?0:Math.min((time-lastTime)/1000,.05);
  lastTime=time;
  if(ballIndex===null)anchorBall(top,h);
  else ballIndex+=SPEED*elapsed/step;
  let position=ballPosition();
  if(!position||40+position[1]*step-top<14||40+position[1]*step-top>h-14){
    anchorBall(top,h);position=ballPosition();
  }
  context.strokeStyle='#d9f18b';context.lineWidth=1.2;context.lineJoin='round';context.beginPath();
  let previous;
  for(const [x,y] of points){
    const px=left+x*step,py=40+y*step-top;
    if(previous&&Math.abs(previous[0]-x)+Math.abs(previous[1]-y)===1)context.lineTo(px,py);
    else context.moveTo(px,py);
    previous=[x,y];
  }
  context.stroke();
  if(position){
    const x=left+position[0]*step,y=40+position[1]*step-top;
    context.beginPath();context.arc(x,y,6,0,Math.PI*2);
    context.fillStyle='#ff875e';context.shadowColor='#ff875e';context.shadowBlur=16;
    context.fill();context.shadowBlur=0;
    context.strokeStyle='#fff0d9';context.lineWidth=1.3;context.stroke();
  }
  schedule();
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw);}
addEventListener('scroll',()=>{
  // Rebase the browser's finite scroll range while preserving world position.
  if(scrollY>150000){offset+=100000;scrollTo(0,scrollY-100000);}
  else if(scrollY<20000&&offset>0){offset-=100000;scrollTo(0,scrollY+100000);}
  schedule();
},{passive:true});
addEventListener('resize',schedule);
document.addEventListener('visibilitychange',()=>{lastTime=null;});
draw();
