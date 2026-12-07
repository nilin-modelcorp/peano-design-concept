import {subdivisionLayers,density,morphCurve,simplifyPolyline} from './geometry.mjs';
const canvas=document.querySelector('#adaptive-curve'),context=canvas.getContext('2d');
const extent=document.querySelector('#extent');
const buttons=[...document.querySelectorAll('[data-mode]')];
const W=1024,H=16384;
const backgroundControl=document.querySelector('#background-color');
const lineControl=document.querySelector('#line-color');
const middleFadeControl=document.querySelector('#middle-fade');
middleFadeControl.addEventListener('input',()=>{document.querySelector('#middle-fade-value').value=`${middleFadeControl.value}%`;schedule();});
const opacityControl=document.querySelector('#line-opacity');
backgroundControl.addEventListener('input',()=>{
  document.documentElement.style.backgroundColor=backgroundControl.value;
});
for(const control of [lineControl,opacityControl])control.addEventListener('input',()=>{
  document.querySelector('#opacity-value').value=`${opacityControl.value}%`;
  schedule();
});
let mode='bottom',interpolation='continuous',shortSide=false,fadeSpace='curve',scale=1,pending=0;
const interpolationButtons=[...document.querySelectorAll('[data-interpolation]')];
for(const button of interpolationButtons)button.addEventListener('click',()=>{
  interpolation=button.dataset.interpolation;
  interpolationButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  schedule();
});
const rampButtons=[...document.querySelectorAll('[data-ramp]')];
for(const button of rampButtons)button.addEventListener('click',()=>{
  shortSide=button.dataset.ramp==='short';
  rampButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  schedule();
});
const fadeButtons=[...document.querySelectorAll('[data-fade-space]')];
const palettePanel=document.querySelector('#curve-palette');
const countControl=document.querySelector('#color-count');
const paletteControls=[...document.querySelectorAll('[data-palette-color] input')];
let palette=[];
function updatePalette(){
  const count=Number(countControl.value);
  document.querySelector('#color-count-value').value=count;
  paletteControls.forEach((control,i)=>control.parentElement.hidden=i>=count);
  const colors=paletteControls.slice(0,count).map(control=>[1,3,5].map(i=>parseInt(control.value.slice(i,i+2),16)));
  palette=Array.from({length:129},(_,i)=>{
    const position=i/128*(count-1),index=Math.min(count-1,Math.floor(position)),fraction=position-index;
    const a=colors[index],b=colors[Math.min(index+1,count-1)];
    return `rgb(${a.map((v,j)=>Math.round(v+(b[j]-v)*fraction)).join(',')})`;
  });
  schedule();
}
function updateColorControls(){
  const curve=fadeSpace==='curve';
  palettePanel.hidden=!curve;
  lineControl.parentElement.hidden=curve;
  middleFadeControl.hidden=curve;
  document.querySelector('label[for="middle-fade"]').hidden=curve;
}
for(const control of [countControl,...paletteControls])control.addEventListener('input',updatePalette);
for(const button of fadeButtons)button.addEventListener('click',()=>{fadeSpace=button.dataset.fadeSpace;fadeButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));updateColorControls();schedule();});
function curveColor(progress,h){
  const t=(progress/W-scrollY/scale)/(h/scale);
  return Math.round(128*Math.max(0,Math.min(1,t)));
}
updatePalette();updateColorControls();
const fadeCanvas=document.createElement('canvas');
fadeCanvas.width=fadeCanvas.height=256;
const fadeContext=fadeCanvas.getContext('2d');
let fadeKey='';
function fadeMiddle(w,h){
  const amount=Number(middleFadeControl.value)/100;
  if(amount===0||fadeSpace==='curve')return;
  const centerMode=['width-middle','left-right'].includes(mode)?'width-middle':['center','edges'].includes(mode)?'center':'height-middle';
  const key=[w,h,shortSide,centerMode,amount].join(':');
  if(key!==fadeKey){
    const pixels=fadeContext.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      pixels.data[(y*256+x)*4+3]=Math.round(255*(1-amount*density(centerMode,x/255,y/255,w,h,shortSide)));
    }
    fadeContext.putImageData(pixels,0,0);fadeKey=key;
  }
  context.globalAlpha=1;context.globalCompositeOperation='destination-in';
  context.drawImage(fadeCanvas,0,0,w,h);
  context.globalCompositeOperation='source-over';
}
function rebuild(){
  schedule();
}
function draw(){
  pending=0;
  const dpr=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
  scale=w/W;
  const contentHeight=`${H*scale}px`;
  if(extent.style.height!==contentHeight)extent.style.height=contentHeight;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  context.setTransform(dpr,0,0,dpr,0,0);context.clearRect(0,0,w,h);
  const lineOpacity=Number(opacityControl.value)/100;
  context.globalAlpha=lineOpacity;
  if(lineOpacity===0)return;
  context.strokeStyle=lineControl.value;context.lineWidth=1.1;context.lineJoin='round';context.lineCap='round';
  const low=scrollY/scale-2,high=(scrollY+h)/scale+2;
  if(interpolation==='continuous'){
    const points=morphCurve(mode,W,H,{top:scrollY/scale,height:h/scale,shortSide});
    context.beginPath();
    const curveColoring=fadeSpace==='curve';
    const fadeBatches=new Map();
    let segment=[];
    function flush(){
      const clean=simplifyPolyline(segment,.65/scale);
      if(clean.length){
        if(curveColoring){
          for(let i=1;i<clean.length;i++){
            const a=clean[i-1],b=clean[i];
            const bucket=curveColor((a[2]+b[2])/2,h);
            if(!fadeBatches.has(bucket))fadeBatches.set(bucket,new Path2D());
            const path=fadeBatches.get(bucket);path.moveTo(a[0]*scale,a[1]*scale-scrollY);path.lineTo(b[0]*scale,b[1]*scale-scrollY);
          }
        }else{
          context.moveTo(clean[0][0]*scale,clean[0][1]*scale-scrollY);
          for(let i=1;i<clean.length;i++)context.lineTo(clean[i][0]*scale,clean[i][1]*scale-scrollY);
        }
      }
      segment=[];
    }
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(!a||!b){if(segment.length)flush();continue;}
      if(Math.max(a[1],b[1])<low||Math.min(a[1],b[1])>high){if(segment.length)flush();continue;}
      if(!segment.length)segment.push(a);
      segment.push(b);
    }
    flush();
    if(curveColoring){for(const [bucket,path] of fadeBatches){context.globalAlpha=lineOpacity;context.strokeStyle=palette[bucket];context.stroke(path);}}else context.stroke();
    fadeMiddle(w,h);
    return;
  }
  // Blend adjacent integer subdivision levels using the fractional local
  // level. Additive premultiplied alpha preserves shared line brightness.
  context.globalCompositeOperation='lighter';
  const layers=subdivisionLayers(W,H,{top:scrollY/scale,height:h/scale,shortSide});
  for(let level=0;level<=3;level++){
    const {points}=layers[level];
    const batches=new Map();
    const used=new Set();
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if((a[0]===b[0]&&a[1]===b[1])||Math.max(a[1],b[1])<low||Math.min(a[1],b[1])>high)continue;
      const x=(a[0]+b[0])/(2*W);
      const y=Math.max(0,Math.min(1,((a[1]+b[1])*scale/2-scrollY)/h));
      const fractionalLevel=3*density(mode,x,y,w,h,shortSide);
      const alpha=Math.max(0,1-Math.abs(fractionalLevel-level));
      const bucket=Math.round(alpha*64);
      if(!bucket)continue;
      const color=fadeSpace==='curve'?curveColor((a[2]+b[2])/2,h):0;
      const key=bucket*129+color;
      if(!batches.has(key))batches.set(key,new Path2D());
      batches.get(key).moveTo(a[0]*scale,a[1]*scale-scrollY);
      batches.get(key).lineTo(b[0]*scale,b[1]*scale-scrollY);
      used.add(key);
    }
    for(const key of used){context.globalAlpha=lineOpacity*Math.floor(key/129)/64;context.strokeStyle=fadeSpace==='curve'?palette[key%129]:lineControl.value;context.stroke(batches.get(key));}
  }
  context.globalAlpha=1;
  context.globalCompositeOperation='source-over';
  fadeMiddle(w,h);
}
function schedule(){if(!pending&&!document.hidden)pending=requestAnimationFrame(draw);}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&pending){cancelAnimationFrame(pending);pending=0;}
  else if(!document.hidden)schedule();
});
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
