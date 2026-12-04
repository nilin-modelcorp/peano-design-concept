// Generalized Hilbert (Gilbert) traversal, adapted from Jakub Červený.
// BSD-2-Clause; see GILBERT-LICENSE.txt and https://github.com/jakubcerveny/gilbert.
const canvas=document.querySelector('#curve');
const screen=canvas.getContext('2d');
const tile=document.createElement('canvas');
const context=tile.getContext('2d');
// A single fixed rectangular traversal. Generate only recursion branches
// intersecting the viewport; never regenerate its enclosing dimensions.
let WIDTH=16;
const HEIGHT=2**40;
const BALL_LEVELS=[0,.25,.5,.75,1];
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
function pointAt(width,height,target) {
  let result=null;
  function visit(x,y,ax,ay,bx,by){
    const w=Math.abs(ax+ay),h=Math.abs(bx+by);
    const dx=Math.sign(ax),dy=Math.sign(ay),ex=Math.sign(bx),ey=Math.sign(by);
    if(result)return;
    if(target>=w*h){target-=w*h;return;}
    if(h===1){result=[x+target*dx,y+target*dy];return;}
    if(w===1){result=[x+target*ex,y+target*ey];return;}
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
// One scroll pixel advances WIDTH pixels along the curve. This matches
// the average path length per row and is independent of time or frame rate.

let cacheKey='',points=[];
let mode='cutoff';
const widthControl=document.querySelector('#strip-width');
const fineControl=document.querySelector('#fineness');
const ballControl=document.querySelector('#show-balls');
ballControl.addEventListener('change',schedule);
for(const control of [widthControl,fineControl])control.addEventListener('input',()=>{
  document.querySelector('#width-value').value=`${widthControl.value} px`;
  document.querySelector('#fineness-value').value=`${2**Number(fineControl.value)} cells`;
  schedule();
});
const modeButtons=[...document.querySelectorAll('[data-mode]')];
for(const button of modeButtons)button.addEventListener('click',()=>{
  mode=button.dataset.mode;
  for(const item of modeButtons)item.setAttribute('aria-pressed',String(item===button));
  schedule();
});
function scrollPosition(distance,cellSize,screenOffset){
  const index=Math.min(WIDTH*HEIGHT-2,Math.max(0,(distance+screenOffset-40)*WIDTH/cellSize));
  const base=Math.floor(index),fraction=index-base;
  const a=pointAt(WIDTH,HEIGHT,base),b=pointAt(WIDTH,HEIGHT,base+1);
  return [a[0]+(b[0]-a[0])*fraction,a[1]+(b[1]-a[1])*fraction];
}
function draw(){
  frame=0;
  const ratio=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  const stripWidth=Number(widthControl.value);
  WIDTH=2**Number(fineControl.value);
  tile.width=Math.round(stripWidth*ratio);tile.height=Math.round(h*ratio);
  context.setTransform(ratio,0,0,ratio,0,0);
  screen.setTransform(ratio,0,0,ratio,0,0);screen.clearRect(0,0,w,h);
  // Half a cell on each edge gives adjacent strips one full grid-step gap.
  step=stripWidth/WIDTH;
  const distance=offset+scrollY,left=step/2;
  const inset=Math.min(115,h*.22);
  const positions=BALL_LEVELS.map(level=>scrollPosition(distance,step,inset+(h-2*inset)*level));
  // Keep the group visible without changing any ball's arc-length mapping.
  const ys=positions.map(position=>40+position[1]*step);
  const lower=Math.max(...ys)-h+14,upper=Math.min(...ys)-14;
  const top=Math.max(0,Math.max(lower,Math.min(distance,upper)));
  const low=Math.floor((top-40)/step)-4,high=Math.ceil((top+h-40)/step)+4;
  const key=`${WIDTH}:${low}:${high}`;
  if(key!==cacheKey){
    points=visiblePoints(WIDTH,HEIGHT,low,high);
    cacheKey=key;
  }
  // Fade in traversal space, with the same offsets as the five balls.
  const startIndex=Math.max(0,(distance+inset-40)*WIDTH/step);
  const indexSpan=(h-2*inset)*WIDTH/step;
  function curveAlpha(index){
    const t=(index-startIndex)/indexSpan;
    if(mode==='cutoff')return t<.25||t>.75?1:0;
    if(t<.25)return Math.max(0,Math.min(1,1-4*t));
    if(t<=.75)return 0;
    return Math.max(0,Math.min(1,4*(t-.75)));
  }
  context.strokeStyle='#d9f18b';context.lineWidth=1.2;context.lineJoin='round';
  let previous;
  for(const point of points){
    const [x,y,index]=point;
    if(previous&&index===previous[2]+1){
      const cuts=[index-1,index];
      if(mode==='cutoff')for(const fraction of [.25,.75]){
        const boundary=startIndex+indexSpan*fraction;
        if(boundary>index-1&&boundary<index)cuts.push(boundary);
      }
      cuts.sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i++){
        context.globalAlpha=curveAlpha((cuts[i-1]+cuts[i])/2);
        if(context.globalAlpha===0)continue;
        const from=cuts[i-1]-(index-1),to=cuts[i]-(index-1);
        const dx=x-previous[0],dy=y-previous[1];
        context.beginPath();
        context.moveTo(left+(previous[0]+dx*from)*step,40+(previous[1]+dy*from)*step-top);
        context.lineTo(left+(previous[0]+dx*to)*step,40+(previous[1]+dy*to)*step-top);
        context.stroke();
      }
    }
    previous=point;
  }
  context.globalAlpha=1;
  for(const position of ballControl.checked ? positions : []){
    const x=left+position[0]*step,y=40+position[1]*step-top;
    context.beginPath();context.arc(x,y,6,0,Math.PI*2);
    context.fillStyle='#ff875e';context.shadowColor='#ff875e';context.shadowBlur=16;
    context.fill();context.shadowBlur=0;
    context.strokeStyle='#fff0d9';context.lineWidth=1.3;context.stroke();
  }
  // Render the shared geometry once, then repeat it across the viewport.
  for(let x=0;x<w;x+=stripWidth)screen.drawImage(tile,x,0,stripWidth,h);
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
