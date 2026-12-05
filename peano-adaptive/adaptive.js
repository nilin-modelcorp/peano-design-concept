import {buildCurve} from './geometry.mjs';
const canvas=document.querySelector('#adaptive-curve'),context=canvas.getContext('2d');
const extent=document.querySelector('#extent');
const buttons=[...document.querySelectorAll('[data-mode]')];
const W=1024,H=16384;
let mode='bottom',points=[],scale=1,pending=0;
function rebuild(){
  schedule();
}
function draw(){
  pending=0;
  const dpr=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
  scale=w/W;
  extent.style.height=`${H*scale}px`;
  points=buildCurve(mode,W,H,{top:scrollY/scale,height:h/scale}).points;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  context.setTransform(dpr,0,0,dpr,0,0);context.clearRect(0,0,w,h);
  context.strokeStyle='#d9f18b';context.lineWidth=1.1;context.lineJoin='round';context.lineCap='round';
  const low=scrollY/scale-2,high=(scrollY+h)/scale+2;
  context.beginPath();
  let connected=false;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(Math.max(a[1],b[1])<low||Math.min(a[1],b[1])>high){connected=false;continue;}
    if(!connected)context.moveTo(a[0]*scale,a[1]*scale-scrollY);
    context.lineTo(b[0]*scale,b[1]*scale-scrollY);connected=true;
  }
  context.stroke();
}
function schedule(){if(!pending)pending=requestAnimationFrame(draw);}
for(const button of buttons)button.addEventListener('click',()=>{
  mode=button.dataset.mode;
  buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  document.querySelector('#current-mode').textContent=button.textContent;
  rebuild();
});
for(const button of document.querySelectorAll('[data-jump]'))button.addEventListener('click',()=>{
  scrollTo({top:Math.max(0,H*scale-innerHeight)*Number(button.dataset.jump),behavior:'instant'});
});
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);rebuild();
