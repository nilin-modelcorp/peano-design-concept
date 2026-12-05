import {buildCurve,density,morphCurve,simplifyPolyline} from './geometry.mjs';
const canvas=document.querySelector('#adaptive-curve'),context=canvas.getContext('2d');
const extent=document.querySelector('#extent');
const buttons=[...document.querySelectorAll('[data-mode]')];
const W=1024,H=16384;
let mode='bottom',interpolation='continuous',scale=1,pending=0;
const interpolationButtons=[...document.querySelectorAll('[data-interpolation]')];
for(const button of interpolationButtons)button.addEventListener('click',()=>{
  interpolation=button.dataset.interpolation;
  interpolationButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  schedule();
});
function rebuild(){
  schedule();
}
function draw(){
  pending=0;
  const dpr=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
  scale=w/W;
  extent.style.height=`${H*scale}px`;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  context.setTransform(dpr,0,0,dpr,0,0);context.clearRect(0,0,w,h);
  context.strokeStyle='#d9f18b';context.lineWidth=1.1;context.lineJoin='round';context.lineCap='round';
  const low=scrollY/scale-2,high=(scrollY+h)/scale+2;
  if(interpolation==='continuous'){
    const points=morphCurve(mode,W,H,{top:scrollY/scale,height:h/scale});
    context.beginPath();
    let segment=[];
    function flush(){
      const clean=simplifyPolyline(segment,.65/scale);
      if(clean.length){
        context.moveTo(clean[0][0]*scale,clean[0][1]*scale-scrollY);
        for(let i=1;i<clean.length;i++)context.lineTo(clean[i][0]*scale,clean[i][1]*scale-scrollY);
      }
      segment=[];
    }
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(Math.max(a[1],b[1])<low||Math.min(a[1],b[1])>high){if(segment.length)flush();continue;}
      if(!segment.length)segment.push(a);
      segment.push(b);
    }
    flush();
    context.stroke();
    return;
  }
  // Blend adjacent integer subdivision levels using the fractional local
  // level. Additive premultiplied alpha preserves shared line brightness.
  context.globalCompositeOperation='lighter';
  for(let level=0;level<=3;level++){
    const {points}=buildCurve(mode,W,H,{top:scrollY/scale,height:h/scale,level});
    const batches=Array.from({length:65},()=>new Path2D());
    const used=new Set();
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if((a[0]===b[0]&&a[1]===b[1])||Math.max(a[1],b[1])<low||Math.min(a[1],b[1])>high)continue;
      const x=(a[0]+b[0])/(2*W);
      const y=Math.max(0,Math.min(1,((a[1]+b[1])*scale/2-scrollY)/h));
      const fractionalLevel=3*density(mode,x,y);
      const alpha=Math.max(0,1-Math.abs(fractionalLevel-level));
      const bucket=Math.round(alpha*64);
      if(!bucket)continue;
      batches[bucket].moveTo(a[0]*scale,a[1]*scale-scrollY);
      batches[bucket].lineTo(b[0]*scale,b[1]*scale-scrollY);
      used.add(bucket);
    }
    for(const bucket of used){context.globalAlpha=bucket/64;context.stroke(batches[bucket]);}
  }
  context.globalAlpha=1;
  context.globalCompositeOperation='source-over';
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
