// Generalized Hilbert (Gilbert) traversal, adapted from Jakub Červený.
// BSD-2-Clause; see GILBERT-LICENSE.txt and https://github.com/jakubcerveny/gilbert.
function rectanglePoints(width, height) {
  const result = [];
  function visit(x,y,ax,ay,bx,by) {
    const w=Math.abs(ax+ay), h=Math.abs(bx+by);
    const dx=Math.sign(ax),dy=Math.sign(ay),ex=Math.sign(bx),ey=Math.sign(by);
    if(h===1){for(let i=0;i<w;i++)result.push([x+i*dx,y+i*dy]);return;}
    if(w===1){for(let i=0;i<h;i++)result.push([x+i*ex,y+i*ey]);return;}
    let a=Math.floor(ax/2),b=Math.floor(ay/2),c=Math.floor(bx/2),d=Math.floor(by/2);
    if(2*w>3*h){
      if(Math.abs(a+b)%2 && w>2){a+=dx;b+=dy;}
      visit(x,y,a,b,bx,by);
      visit(x+a,y+b,ax-a,ay-b,bx,by);
    }else{
      if(Math.abs(c+d)%2 && h>2){c+=ex;d+=ey;}
      visit(x,y,c,d,a,b);
      visit(x+c,y+d,ax,ay,bx-c,by-d);
      visit(x+ax-dx+c-ex,y+ay-dy+d-ey,-c,-d,-(ax-a),-(ay-b));
    }
  }
  if(width>=height)visit(0,0,width,0,0,height);
  else visit(0,0,0,height,width,0);
  return result;
}

const canvas=document.querySelector('#curve');
const context=canvas.getContext('2d');
const spacer=document.querySelector('#scroll-space');
// A single fixed rectangular traversal. Generate only recursion branches
// intersecting the viewport; never regenerate its enclosing dimensions.
const WIDTH=32, HEIGHT=2**40;
let step=10, frame=0;
function visiblePoints(width,height,low,high) {
  const result=[];
  function visit(x,y,ax,ay,bx,by){
    const w=Math.abs(ax+ay),h=Math.abs(bx+by);
    const dx=Math.sign(ax),dy=Math.sign(ay),ex=Math.sign(bx),ey=Math.sign(by);
    const endY=y+ay-dy+by-ey;
    if(Math.max(y,endY)<low || Math.min(y,endY)>high)return;
    if(h===1){for(let i=0;i<w;i++){const py=y+i*dy;if(py>=low&&py<=high)result.push([x+i*dx,py]);}return;}
    if(w===1){for(let i=0;i<h;i++){const py=y+i*ey;if(py>=low&&py<=high)result.push([x+i*ex,py]);}return;}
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
function draw(){
  frame=0;
  const ratio=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  context.setTransform(ratio,0,0,ratio,0,0);context.clearRect(0,0,w,h);
  step=Math.min(11,(w-48)/(WIDTH-1));
  const top=offset+scrollY,left=(w-(WIDTH-1)*step)/2;
  const points=visiblePoints(WIDTH,HEIGHT,Math.floor((top-40)/step)-2,Math.ceil((top+h-40)/step)+2);
  context.strokeStyle='#d9f18b';context.lineWidth=1.2;context.lineJoin='round';context.beginPath();
  let previous;
  for(const [x,y] of points){
    const px=left+x*step,py=40+y*step-top;
    if(previous&&Math.abs(previous[0]-x)+Math.abs(previous[1]-y)===1)context.lineTo(px,py);
    else context.moveTo(px,py);
    previous=[x,y];
  }
  context.stroke();
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw);}
addEventListener('scroll',()=>{
  // Rebase the browser's finite scroll range while preserving world position.
  if(scrollY>150000){offset+=100000;scrollTo(0,scrollY-100000);}
  else if(scrollY<20000&&offset>0){offset-=100000;scrollTo(0,scrollY+100000);}
  schedule();
},{passive:true});
addEventListener('resize',schedule);
draw();
