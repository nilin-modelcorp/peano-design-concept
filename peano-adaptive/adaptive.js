import {subdivisionLayers,density,morphCurve,simplifyPolyline,denseInterior,levelOf,FINEST} from './geometry.mjs?v=excursion';
const canvas=document.querySelector('#adaptive-curve'),context=canvas.getContext('2d');
const buttons=[...document.querySelectorAll('[data-mode]')];
// Curve domain: W units across the window, 16 widths tall. Pattern density
// scales W, so finest cells (8 units) shrink or grow on screen.
const frameControl=document.querySelector('#frame-width');
const patternDensityControl=document.querySelector('#pattern-density');
let W=Math.round(1024*Number(patternDensityControl.value)),H=16*W,ramp=Number(frameControl.value)/100;
frameControl.addEventListener('input',()=>{ramp=Number(frameControl.value)/100;document.querySelector('#frame-width-value').value=`${frameControl.value}%`;schedule();});
const speedControl=document.querySelector('#pattern-speed');
let patternY=0;
speedControl.addEventListener('input',()=>{document.querySelector('#pattern-speed-value').value=`${Number(speedControl.value).toFixed(2)}×`;schedule();});
// Sparse size: sparse-end cells are 2^spread times the dense cell.
const sparseControl=document.querySelector('#sparse-size');
let spread=Number(sparseControl.value);
sparseControl.addEventListener('input',()=>{
  spread=Number(sparseControl.value);
  document.querySelector('#sparse-size-value').value=`${(2**spread).toFixed(1)}×`;
  schedule();
});
patternDensityControl.addEventListener('input',()=>{
  const value=Number(patternDensityControl.value);
  W=Math.round(1024*value);H=16*W;
  document.querySelector('#pattern-density-value').value=`${value.toFixed(2)}×`;
  schedule();
});
const backgroundControl=document.querySelector('#background-color');
const lineControl=document.querySelector('#line-color');
const middleFadeControl=document.querySelector('#middle-fade');
const backgroundFadeControl=document.querySelector('#background-fade');
const thicknessControl=document.querySelector('#line-thickness');
const denseFillControl=document.querySelector('#dense-fill');
// Window fade and background fade share one budget: together at most 100%.
function updateFades(changed){
  const other=changed===middleFadeControl?backgroundFadeControl:middleFadeControl;
  if(Number(changed.value)+Number(other.value)>100)other.value=100-Number(changed.value);
  document.querySelector('#middle-fade-value').value=`${middleFadeControl.value}%`;
  document.querySelector('#background-fade-value').value=`${backgroundFadeControl.value}%`;
  schedule();
}
for(const control of [middleFadeControl,backgroundFadeControl])control.addEventListener('input',()=>updateFades(control));
thicknessControl.addEventListener('input',()=>{document.querySelector('#thickness-value').value=Number(thicknessControl.value).toFixed(2);schedule();});
denseFillControl.addEventListener('change',schedule);
const opacityControl=document.querySelector('#line-opacity');
document.documentElement.style.backgroundColor=backgroundControl.value;
backgroundControl.addEventListener('input',()=>{
  document.documentElement.style.backgroundColor=backgroundControl.value;
});
for(const control of [lineControl,opacityControl])control.addEventListener('input',()=>{
  document.querySelector('#opacity-value').value=`${opacityControl.value}%`;
  schedule();
});
let mode='height-middle',interpolation='continuous',shortSide=true,fadeSpace='curve',scale=1,pending=0;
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
let palette=[],paletteColors=[];
function updatePalette(){
  const count=Number(countControl.value);
  document.querySelector('#color-count-value').value=count;
  paletteControls.forEach((control,i)=>control.parentElement.hidden=i>=count);
  const colors=paletteControls.slice(0,count).map(control=>[1,3,5].map(i=>parseInt(control.value.slice(i,i+2),16)));
  paletteColors=colors.map(color=>`rgb(${color.join(',')})`);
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
}
for(const control of [countControl,...paletteControls])control.addEventListener('input',updatePalette);
for(const button of fadeButtons)button.addEventListener('click',()=>{fadeSpace=button.dataset.fadeSpace;fadeButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));updateColorControls();schedule();});
updatePalette();updateColorControls();
const fadeCanvas=document.createElement('canvas');
fadeCanvas.width=fadeCanvas.height=256;
const fadeContext=fadeCanvas.getContext('2d');
let fadeKey='';
// Curve-length coloring lives only in the top and bottom frame strips.
// Each excursion of the curve into a strip starts at color 1 where it
// leaves the dense part and blends toward the last color with arc length
// traveled, returning to color 1 as it approaches its crossing back. An end
// that runs off screen does not count. The dense part is color 1.
// strips = dense part's vertical extent [top, bottom] as screen fractions,
// set once per frame; modes without a dense interior split at the middle.
let strips={top:0,bottom:0};
function updateStrips(w,h){
  const box=denseInterior(mode,w,h,shortSide,ramp);
  strips=box?{top:box.y0,bottom:box.y1}:{top:.5,bottom:.5};
}
// Arc length (px) over which an excursion reaches the last color.
function excursionLength(h){return 3*Math.max(strips.top,1-strips.bottom,.05)*h;}
// Writes each point's shade (0 = color 1, 1 = last color) into p[3].
// points: curve-unit [x, y, …] in traversal order; null marks a break.
function shadeExcursions(points,h){
  const top=strips.top*h,bottom=strips.bottom*h,length=excursionLength(h),n=points.length;
  const inStrip=p=>{const y=p[1]*scale-patternY;return y<top||y>bottom;};
  const step=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])*scale;
  let start=-1;
  for(let i=0;i<=n;i++){
    const p=i<n?points[i]:null;
    if(p&&inStrip(p)){if(start<0)start=i;continue;}
    if(p)p[3]=0;
    if(start<0)continue;
    // Excursion points[start..i-1]; its ends are crossings unless broken.
    const first=start,last=i-1,before=points[first-1],after=points[last+1];
    const from=before?step(before,points[first])/2:Infinity,to=after?step(points[last],after)/2:Infinity;
    let total=0;
    for(let k=first+1;k<=last;k++)total+=step(points[k-1],points[k]);
    let along=0;
    for(let k=first;k<=last;k++){
      if(k>first)along+=step(points[k-1],points[k]);
      points[k][3]=Math.min(1,Math.min(from+along,to+total-along)/length);
    }
    start=-1;
  }
}
const shadeBucket=(a,b)=>Math.round(64*(a[3]+b[3]));
function fadeCenterMode(){
  return ['width-middle','left-right'].includes(mode)?'width-middle':['center','edges'].includes(mode)?'center':'height-middle';
}
function lineFill(target,height){
  if(fadeSpace!=='curve')return lineControl.value;
  // For fills (dense interior, background fade): color 1 across the dense
  // part, the palette running outward to the top and bottom edges.
  const gradient=target.createLinearGradient(0,0,0,height),last=paletteColors.length-1;
  paletteColors.forEach((color,i)=>{
    const f=last?i/last:0;
    gradient.addColorStop(strips.top*(1-f),color);
    gradient.addColorStop(strips.bottom+(1-strips.bottom)*f,color);
  });
  return gradient;
}
const backgroundCanvas=document.createElement('canvas');
backgroundCanvas.width=backgroundCanvas.height=256;
const backgroundContext=backgroundCanvas.getContext('2d');
let backgroundKey='';
// Fades the background toward the line color in the middle, behind the curve.
function fadeBackground(w,h){
  const amount=Number(backgroundFadeControl.value)/100;
  if(amount===0)return;
  const centerMode=fadeCenterMode();
  const key=[w,h,mode,shortSide,ramp,centerMode,amount,fadeSpace,lineControl.value,paletteColors.join(),strips.top,strips.bottom].join(':');
  if(key!==backgroundKey){
    const pixels=backgroundContext.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      pixels.data[(y*256+x)*4+3]=Math.round(255*amount*density(centerMode,x/255,y/255,w,h,shortSide,ramp));
    }
    backgroundContext.putImageData(pixels,0,0);
    backgroundContext.globalCompositeOperation='source-in';
    backgroundContext.fillStyle=lineFill(backgroundContext,256);backgroundContext.fillRect(0,0,256,256);
    backgroundContext.globalCompositeOperation='source-over';
    backgroundKey=key;
  }
  context.globalAlpha=1;context.globalCompositeOperation='destination-over';
  context.drawImage(backgroundCanvas,0,0,w,h);
  context.globalCompositeOperation='source-over';
}
// Finest leaves are 64·2^-3 = 8 curve units; thickness 1 fills them.
const CELL=8;
function solidInterior(w,h){
  return denseFillControl.checked?denseInterior(mode,w,h,shortSide,ramp):null;
}
function interiorRect(w,h){
  const box=solidInterior(w,h);
  if(!box)return null;
  // Snap to the finest cell grid so the fill edge meets the cell edges.
  const x=f=>f<=0?-CELL*scale:f>=1?w+CELL*scale:Math.round(f*W/CELL)*CELL*scale;
  const y=f=>f<=0?-CELL*scale:f>=1?h+CELL*scale:Math.round((patternY+f*h)/scale/CELL)*CELL*scale-patternY;
  const rect={x0:x(box.x0),x1:x(box.x1),y0:y(box.y0),y1:y(box.y1)};
  return rect.x1>rect.x0&&rect.y1>rect.y0?rect:null;
}
function fadeMiddle(w,h){
  const amount=Number(middleFadeControl.value)/100;
  if(amount===0)return;
  const centerMode=fadeCenterMode();
  const key=[w,h,shortSide,ramp,centerMode,amount].join(':');
  if(key!==fadeKey){
    const pixels=fadeContext.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      pixels.data[(y*256+x)*4+3]=Math.round(255*(1-amount*density(centerMode,x/255,y/255,w,h,shortSide,ramp)));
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
  // The page scrolls at normal speed; the pattern follows at a fraction of
  // it, stopping at the end of the tall rectangle.
  patternY=Math.min(scrollY*Number(speedControl.value),Math.max(0,H*scale-h));
  publishFrame(w,h);
  updateStrips(w,h);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  context.setTransform(dpr,0,0,dpr,0,0);context.clearRect(0,0,w,h);
  const lineOpacity=Number(opacityControl.value)/100;
  if(lineOpacity>0){
    const interior=interiorRect(w,h);
    context.save();
    if(interior){
      // Draw the curve only outside the dense interior.
      const outside=new Path2D();
      outside.rect(0,0,w,h);outside.rect(interior.x0,interior.y0,interior.x1-interior.x0,interior.y1-interior.y0);
      context.clip(outside,'evenodd');
    }
    drawCurve(w,h);
    context.restore();
    if(interior){context.fillStyle=lineFill(context,h);context.fillRect(interior.x0,interior.y0,interior.x1-interior.x0,interior.y1-interior.y0);}
    // Opacity is applied once to the finished layer, so thick overlapping
    // strokes and the fill do not stack up.
    if(lineOpacity<1){
      context.globalCompositeOperation='destination-in';context.fillStyle=`rgba(0,0,0,${lineOpacity})`;
      context.fillRect(0,0,w,h);context.globalCompositeOperation='source-over';
    }
    fadeMiddle(w,h);
  }
  fadeBackground(w,h);
}
function drawCurve(w,h){
  context.globalAlpha=1;
  context.strokeStyle=lineControl.value;context.lineWidth=Number(thicknessControl.value)*CELL*scale;
  // Square caps and miter joins cover whole cells at turns.
  context.lineJoin='miter';context.miterLimit=2;context.lineCap='square';
  const low=patternY/scale-2,high=(patternY+h)/scale+2;
  if(interpolation==='continuous'){
    const points=morphCurve(mode,W,H,{top:patternY/scale,height:h/scale,mode,shortSide,ramp,spread,interior:solidInterior(w,h)});
    context.beginPath();
    const curveColoring=fadeSpace==='curve';
    if(curveColoring)shadeExcursions(points,h);
    const fadeBatches=new Map();
    let segment=[];
    function flush(){
      const clean=simplifyPolyline(segment,.65/scale);
      if(clean.length){
        if(curveColoring){
          for(let i=1;i<clean.length;i++){
            const a=clean[i-1],b=clean[i];
            const bucket=shadeBucket(a,b);
            if(!fadeBatches.has(bucket))fadeBatches.set(bucket,new Path2D());
            const path=fadeBatches.get(bucket);path.moveTo(a[0]*scale,a[1]*scale-patternY);path.lineTo(b[0]*scale,b[1]*scale-patternY);
          }
        }else{
          context.moveTo(clean[0][0]*scale,clean[0][1]*scale-patternY);
          for(let i=1;i<clean.length;i++)context.lineTo(clean[i][0]*scale,clean[i][1]*scale-patternY);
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
    if(curveColoring){for(const [bucket,path] of fadeBatches){context.strokeStyle=palette[bucket];context.stroke(path);}}else context.stroke();
    return;
  }
  // Each level is drawn opaque into its own layer (so overlapping strokes
  // never stack: within a level every pixel has one alpha), then masked by a
  // smooth per-pixel weight max(0, 1−|levelOf(density) − level|). Adjacent weights
  // sum to one, so adding the masked layers cross-fades levels and lines
  // shared by both stay fully opaque.
  const layers=subdivisionLayers(W,H,{top:patternY/scale,height:h/scale,mode,shortSide,ramp,spread,interior:solidInterior(w,h)});
  const dpr=canvas.width/w;
  if(levelCanvas.width!==canvas.width||levelCanvas.height!==canvas.height){levelCanvas.width=canvas.width;levelCanvas.height=canvas.height;}
  for(let level=0;level<=FINEST;level++){
    // Levels more than one below the sparse end have zero weight everywhere.
    if(level<=FINEST-spread-1)continue;
    levelContext.setTransform(1,0,0,1,0,0);levelContext.clearRect(0,0,levelCanvas.width,levelCanvas.height);
    // Paths are cached in curve units; scrolling only changes the transform.
    levelContext.setTransform(dpr*scale,0,0,dpr*scale,0,-patternY*dpr);
    levelContext.lineWidth=Number(thicknessControl.value)*CELL;levelContext.lineJoin='miter';levelContext.miterLimit=2;levelContext.lineCap='square';
    if(fadeSpace==='curve'&&paletteColors.length>1){
      // Excursion shades move with scrolling, so these paths are per frame.
      for(const [bucket,path] of shadedLevelPaths(layers[level].points,h,low,high)){levelContext.strokeStyle=palette[bucket];levelContext.stroke(path);}
    }else{
      levelContext.strokeStyle=fadeSpace==='curve'?palette[0]:lineControl.value;
      levelContext.stroke(levelPath(layers[level]));
    }
    levelContext.setTransform(1,0,0,1,0,0);
    levelContext.globalCompositeOperation='destination-in';
    levelContext.drawImage(levelWeight(level,w,h),0,0,levelCanvas.width,levelCanvas.height);
    levelContext.globalCompositeOperation='source-over';
    context.globalCompositeOperation='lighter';
    context.setTransform(1,0,0,1,0,0);context.drawImage(levelCanvas,0,0);context.setTransform(dpr,0,0,dpr,0,0);
    context.globalCompositeOperation='source-over';
  }
}
// One level's polyline as a single Path2D in curve units, cached with the
// geometry; scrolling only changes the transform.
const levelPathCache=new WeakMap();
function levelPath(curve){
  let path=levelPathCache.get(curve);
  if(path)return path;
  path=new Path2D();
  const points=curve.points;
  path.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++)path.lineTo(points[i][0],points[i][1]);
  levelPathCache.set(curve,path);
  return path;
}
// A level's visible segments grouped by excursion shade, in curve units.
function shadedLevelPaths(points,h,low,high){
  shadeExcursions(points,h);
  const paths=new Map();
  let runBucket=-1,runEnd=-1;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if((a[0]===b[0]&&a[1]===b[1])||Math.max(a[1],b[1])<low||Math.min(a[1],b[1])>high)continue;
    const bucket=shadeBucket(a,b);
    let path=paths.get(bucket);
    if(!path)paths.set(bucket,path=new Path2D());
    if(bucket!==runBucket||runEnd!==i-1)path.moveTo(a[0],a[1]);
    path.lineTo(b[0],b[1]);
    runBucket=bucket;runEnd=i;
  }
  return paths;
}
const levelCanvas=document.createElement('canvas'),levelContext=levelCanvas.getContext('2d');
// Per-level blend weights as cached 256×256 alpha maps, stretched to the window.
const weightMaps=Array.from({length:FINEST+1},()=>{const c=document.createElement('canvas');c.width=c.height=256;return {canvas:c,key:''};});
function levelWeight(level,w,h){
  const map=weightMaps[level],key=[w,h,mode,shortSide,ramp,spread].join(':');
  if(map.key!==key){
    const target=map.canvas.getContext('2d'),pixels=target.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      pixels.data[(y*256+x)*4+3]=Math.round(255*Math.max(0,1-Math.abs(levelOf(density(mode,(x+.5)/256,(y+.5)/256,w,h,shortSide,ramp),spread)-level)));
    }
    target.putImageData(pixels,0,0);map.key=key;
  }
  return map.canvas;
}
// Frame size in pixels, for the text column (lipsum.js): it sits inside the
// side frames and fades across the top and bottom ones.
let frameKey='';
function publishFrame(w,h){
  const reference=Math.min(w,h),x=ramp*(shortSide?reference:w),y=ramp*(shortSide?reference:h);
  const key=`${x}:${y}:${h}`;
  if(key===frameKey)return;
  frameKey=key;
  const root=document.documentElement.style;
  root.setProperty('--frame-x',`${x}px`);root.setProperty('--frame-y',`${y}px`);root.setProperty('--view-h',`${h}px`);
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
  scrollTo({top:Math.max(0,document.documentElement.scrollHeight-innerHeight)*Number(button.dataset.jump),behavior:'instant'});
});
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);rebuild();
