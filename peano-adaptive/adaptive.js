import {buildCurve,subdivisionLayers,density,morphCurve,simplifyPolyline,denseInterior,levelOf,FINEST} from './geometry.mjs?v=gosper';
import {gosperMorph,gosperSingle,gosperLayers,gosperLevel,gosperDepth} from './gosper.mjs?v=5';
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
let mode='height-middle',curveShape='gosper',interpolation='single',shortSide=true,fadeSpace='curve',scale=1,pending=0;
const interpolationButtons=[...document.querySelectorAll('[data-interpolation]')];
for(const button of interpolationButtons)button.addEventListener('click',()=>{
  interpolation=button.dataset.interpolation;
  interpolationButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  schedule();
});
// Curve shape: the square Peano (Gilbert) curve or the hexagonal Gosper curve.
const shapeButtons=[...document.querySelectorAll('[data-shape]')];
for(const button of shapeButtons)button.addEventListener('click',()=>{
  curveShape=button.dataset.shape;
  shapeButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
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
let paletteColors=[],paletteRgb=[],keyColors=new Map();
function updatePalette(){
  // Color 1 plus up to three pairs: (2, 3), (4, 5), (6, 7).
  const pairs=Number(countControl.value),count=1+2*pairs;
  document.querySelector('#color-count-value').value=pairs;
  document.querySelectorAll('.color-pair').forEach(row=>row.hidden=Number(row.dataset.pair)>pairs);
  const colors=paletteControls.slice(0,count).map(control=>[1,3,5].map(i=>parseInt(control.value.slice(i,i+2),16)));
  windowPalette=colors;
  // Around a section the curve leaves out white: it cycles between the
  // pairs' tinted colors only, (t1, t2), (t2, t1), … (website 0c73db7a).
  const white=color=>color[0]+color[1]+color[2]>=3*250;
  const tints=[];
  for(let i=1;i<colors.length;i+=2){const pair=colors.slice(i,i+2),tint=pair.find(color=>!white(color));if(tint)tints.push(tint);}
  sectionPalette=tints.length>1?[colors[0],...tints.flatMap((tint,i)=>[tint,tints[(i+1)%tints.length]])]:colors;
  paletteSection=null;
  schedule();
}
let windowPalette=[],sectionPalette=[],paletteSection=null;
// Uses the section palette while framing a section, else the window's.
function usePalette(section){
  if(paletteSection===section)return;
  paletteSection=section;
  paletteRgb=section?sectionPalette:windowPalette;
  paletteColors=paletteRgb.map(color=>`rgb(${color.join(',')})`);
  keyColors=new Map();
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
// Curve coloring. Color 1 covers the dense part and its boundary; across
// the top and bottom frame strips it fades outward, by screen position, into
// the color pairs. Along the curve, by traversal progress (area covered, so
// colors stay attached to the curve at every subdivision level), each pair
// fades from its first color to its second, then switches quickly to the next
// pair: 2→3 | 4→5 | 6→7 | 2→3 …. The cycle shifts along the curve with scroll.
// strips = dense part's vertical extent [top, bottom] as screen fractions,
// set once per frame; modes without a dense interior split at the middle.
let strips={top:0,bottom:0};
// Section framing (as on the website's home page): with data-frame on the
// canvas (a selector), the frames sit along that section's top and bottom
// edges and move with the page instead of framing the window. The top frame
// starts FRAME_TOP_GAP below the section's top, so plain background
// separates it from what comes before (the Cantor stripes). Outside the frames
// is plain background, and text no longer fades at the window's edges.
const frameTarget=canvas.dataset.frame||null;
// The curve there moves at FRAME_SPEED of the page's scroll, slower than the
// page (parallax), and its outer edges are crisp (website 7f056f37).
const FRAME_TOP_GAP=48,FRAME_SPEED=1/3;
// Around a section the frame strips are FRAME_RAMP of the shorter window
// side (the window's are the Frame width control), and the curve fades
// toward the inside on an eased curve: visibility (1 - t)^FRAME_EASE across
// the strip, so most of it is a long, soft tail (website 0c73db7a).
const FRAME_RAMP=.24,FRAME_EASE=2.2,FRAME_STOPS=12;
// Per frame: region = the section in window px, or null when framing the
// window; span = what the fade runs across (the window, or the section
// below its top gap); frameY = the frame strips' height around a section.
let region=null,span={top:0,bottom:0},frameY=0;
function updateRegion(w,h){
  region=null;
  if(!frameTarget)return;
  const box=document.querySelector(frameTarget)?.getBoundingClientRect();
  // Until the section exists, frame an empty span below the window.
  region=box?{top:box.top,bottom:box.bottom}:{top:h,bottom:h};
}
function updateStrips(w,h){
  if(region){
    // As wide as the window's frames would be, at most half the section.
    frameY=Math.max(0,Math.min(FRAME_RAMP*Math.min(w,h),(region.bottom-region.top-FRAME_TOP_GAP)/2));
    span={top:region.top+FRAME_TOP_GAP,bottom:region.bottom};
    const height=Math.max(span.bottom-span.top,1);
    strips={top:frameY/height,bottom:1-frameY/height};
    return;
  }
  span={top:0,bottom:h};
  const box=denseInterior(mode,w,h,shortSide,ramp);
  strips=box?{top:box.y0,bottom:box.y1}:{top:.5,bottom:.5};
}
// One cycle through colors 2, 3, … spans this much progress (curve area):
// a patch about a third of the pattern width across.
const cyclePeriod=()=>W*W/9;
// Progress offset; set per frame from the scroll position. Color drift is
// cycles moved along the curve per screen height scrolled.
let colorOffset=0;
const driftControl=document.querySelector('#color-drift');
driftControl.addEventListener('input',()=>{document.querySelector('#color-drift-value').value=Number(driftControl.value).toFixed(2);schedule();});
// Color time drift: cycles per minute moved along the curve over time, on
// top of the scroll drift. While it is nonzero the pattern redraws ~20×/s;
// colors step in 1/PHASE_STEPS of a cycle, so that is smooth enough.
const timeDriftControl=document.querySelector('#color-time-drift');
let timeOffset=0,lastTime=performance.now(),tick=0;
timeDriftControl.addEventListener('input',()=>{document.querySelector('#color-time-drift-value').value=`${Number(timeDriftControl.value).toFixed(2)}/min`;schedule();});
// Colors along the curve are bucketed into PHASE_STEPS per cycle: at 512,
// a step moves a color channel by under 2 levels (at 96 it was up to 7 and
// showed as flickering steps as the colors drift). The fade toward color 1
// across the frame is one smooth gradient laid over the lines afterwards
// (see fadeLines), not bands. Both as on the website.
const PHASE_STEPS=512;
// Share of each pair's stretch spent switching to the next pair.
const SWITCH=.1;
// Segment color as a cache key: its phase step, or -1 for color 1 (no pairs).
function colorKey(a,b){
  if(paletteRgb.length<3)return -1;
  const period=cyclePeriod();
  let phase=(((a[2]+b[2])/2+colorOffset)/period)%1;
  if(phase<0)phase+=1;
  return Math.floor(phase*PHASE_STEPS);
}
function keyColor(key){
  let color=keyColors.get(key);
  if(color)return color;
  const first=paletteRgb[0],pairs=[];
  for(let i=1;i+1<paletteRgb.length;i+=2)pairs.push([paletteRgb[i],paletteRgb[i+1]]);
  const mix=(a,b,f)=>a.map((v,j)=>v+(b[j]-v)*f);
  let target=first;
  if(key>=0&&pairs.length){
    const phase=key/PHASE_STEPS;
    const position=phase*pairs.length,index=Math.floor(position)%pairs.length,local=position-Math.floor(position);
    const [from,to]=pairs[index],next=pairs[(index+1)%pairs.length][0];
    target=local<1-SWITCH?mix(from,to,local/(1-SWITCH)):mix(to,next,(local-(1-SWITCH))/SWITCH);
  }
  color=`rgb(${target.map(v=>Math.round(v)).join(',')})`;
  keyColors.set(key,color);
  return color;
}
// Fades the lines toward color 1 with one gradient over them (source-atop
// paints only where lines are): fully color 1 in the dense part, clear at
// the window's top and bottom edges, rising linearly across each frame
// strip, with no bands.
function fadeLines(w,h){
  const top=Math.min(Math.max(strips.top,0),1),bottom=Math.min(Math.max(strips.bottom,top),1);
  const [r,g,b]=paletteRgb[0].map(Math.round);
  const fade=context.createLinearGradient(0,span.top,0,span.bottom);
  const color=alpha=>`rgba(${r},${g},${b},${alpha.toFixed(4)})`;
  if(region){
    // Eased fade, sampled in steps: full color at the crisp outer edges, then
    // a long tail toward the inside.
    const hidden=t=>1-(1-t)**FRAME_EASE;
    for(let i=0;i<=FRAME_STOPS;i++)fade.addColorStop(top*i/FRAME_STOPS,color(hidden(i/FRAME_STOPS)));
    for(let i=FRAME_STOPS;i>=0;i--)fade.addColorStop(1-top*i/FRAME_STOPS,color(hidden(i/FRAME_STOPS)));
  }else{
    fade.addColorStop(0,color(0));
    fade.addColorStop(top,color(1));
    fade.addColorStop(bottom,color(1));
    fade.addColorStop(1,color(0));
  }
  context.globalCompositeOperation='source-atop';
  context.fillStyle=fade;context.fillRect(0,0,w,h);
  context.globalCompositeOperation='source-over';
}
function fadeCenterMode(){
  return ['width-middle','left-right'].includes(mode)?'width-middle':['center','edges'].includes(mode)?'center':'height-middle';
}
function lineFill(){
  // Fills (dense interior, background fade) belong to the dense part, so
  // they take color 1; colors 2, 3, … appear only on the curve in the strips.
  return fadeSpace==='curve'?paletteColors[0]:lineControl.value;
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
  if(region)return null;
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
  updateRegion(w,h);
  usePalette(Boolean(region));
  // Around a section the pattern moves at a third of the page's speed.
  patternY=Math.min(scrollY*(region?FRAME_SPEED:Number(speedControl.value)),Math.max(0,H*scale-h));
  publishFrame(w,h);
  updateStrips(w,h);
  // Time drift accumulates, so changing its speed never jumps the colors.
  const now=performance.now();
  timeOffset+=(now-lastTime)/60000*Number(timeDriftControl.value);lastTime=now;
  colorOffset=(scrollY/h*Number(driftControl.value)+timeOffset)*cyclePeriod();
  // Around a section the curve shows only in its frame strips: walk and draw
  // just the parts of them on screen (window px, merged if they overlap),
  // and nothing at all while neither is, which is most of the page.
  const ranges=region?visibleStrips(h):[[0,h]];
  clearTimeout(tick);
  if(ranges.length&&Number(timeDriftControl.value)>0&&fadeSpace==='curve'&&paletteRgb.length>2)tick=setTimeout(schedule,50);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  context.setTransform(dpr,0,0,dpr,0,0);context.clearRect(0,0,w,h);
  const lineOpacity=Number(opacityControl.value)/100;
  if(lineOpacity>0&&ranges.length){
    const interior=interiorRect(w,h);
    context.save();
    if(region){
      // Draw the curve only in the frame strips at the section's edges.
      const frames=new Path2D();
      frames.rect(0,span.top,w,frameY);frames.rect(0,span.bottom-frameY,w,frameY);
      context.clip(frames);
    }else if(interior){
      // Draw the curve only outside the dense interior.
      const outside=new Path2D();
      outside.rect(0,0,w,h);outside.rect(interior.x0,interior.y0,interior.x1-interior.x0,interior.y1-interior.y0);
      context.clip(outside,'evenodd');
    }
    let fade=false;
    for(const [y0,y1] of interpolation==='alpha'?[[0,h]]:ranges)fade=drawCurve(w,h,y0,y1)||fade;
    // The fade toward color 1 goes over everything drawn, once.
    if(fade)fadeLines(w,h);
    context.restore();
    if(interior){context.fillStyle=lineFill(context,h);context.fillRect(interior.x0,interior.y0,interior.x1-interior.x0,interior.y1-interior.y0);}
    // Opacity is applied once to the finished layer, so thick overlapping
    // strokes and the fill do not stack up.
    if(lineOpacity<1){
      context.globalCompositeOperation='destination-in';context.fillStyle=`rgba(0,0,0,${lineOpacity})`;
      context.fillRect(0,0,w,h);context.globalCompositeOperation='source-over';
    }
    // Around a section, everything outside the frames is plain background.
    if(!region)fadeMiddle(w,h);
  }
  if(!region)fadeBackground(w,h);
}
// Thickness 1 fills the dense part: square cells are CELL apart. Gosper
// steps are CELL long too; a CELL-wide stroke (rows are only ROW apart)
// also covers the hexagons' corners. Square caps and miter joins cover whole
// square cells at turns; the hexagonal curve's 60° turns need round joins.
function lineStyle(target,unit){
  const gosper=curveShape==='gosper';
  target.lineWidth=Number(thicknessControl.value)*CELL*unit;
  target.lineJoin=gosper?'round':'miter';target.miterLimit=2;target.lineCap=gosper?'round':'square';
}
// The solid interior in curve units, for culling the Gosper curve.
function interiorCurveBox(w,h){
  const rect=interiorRect(w,h);
  return rect&&{x0:rect.x0/scale,x1:rect.x1/scale,y0:(rect.y0+patternY)/scale,y1:(rect.y1+patternY)/scale};
}
// Continuous morphs between levels; Single level draws the whole curve at
// one uniform level, the sparse-edge cell size, ignoring density.
function curvePoints(view,w,h){
  const interior=interiorCurveBox(w,h);
  if(curveShape==='gosper')return (interpolation==='single'?gosperSingle:gosperMorph)(W,H,{...view,interior});
  if(interpolation==='continuous')return morphCurve(mode,W,H,{...view,interior:solidInterior(w,h)});
  // Cells wholly under the solid fill stay whole: they are never seen.
  const hole=interior&&{left:interior.x0,right:interior.x1,top:interior.y0,bottom:interior.y1};
  return buildCurve(mode,W,H,{...view,hole,level:Math.max(0,Math.round(FINEST-spread))}).points;
}
// The frame strips' on-screen parts, in window px.
function visibleStrips(h){
  const strips=[[span.top,span.top+frameY],[span.bottom-frameY,span.bottom]]
    .map(([a,b])=>[Math.max(0,a),Math.min(h,b)]).filter(([a,b])=>b>a);
  if(strips.length===2&&strips[1][0]<=strips[0][1])return [[strips[0][0],Math.max(strips[0][1],strips[1][1])]];
  return strips;
}
// Draws the curve between window rows y0 and y1 (the single and continuous
// renderers walk only that part). Returns whether it wants fadeLines after.
function drawCurve(w,h,y0=0,y1=h){
  context.globalAlpha=1;
  context.strokeStyle=lineControl.value;
  lineStyle(context,scale);
  const low=(patternY+y0)/scale-2,high=(patternY+y1)/scale+2;
  if(interpolation!=='alpha'){
    const view={top:(patternY+y0)/scale,height:(y1-y0)/scale,mode,shortSide,ramp,spread};
    const points=curvePoints(view,w,h);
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
            const bucket=colorKey(a,b);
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
    // Stroke in key order, not first-seen order: buckets' round caps overlap,
    // and a draw order that changed from frame to frame made the overlaps flicker.
    if(curveColoring){for(const [bucket,path] of [...fadeBatches].sort((a,b)=>a[0]-b[0])){context.strokeStyle=keyColor(bucket);context.stroke(path);}}else context.stroke();
    return curveColoring;
  }
  // Each level is drawn opaque into its own layer (so overlapping strokes
  // never stack: within a level every pixel has one alpha), then masked by a
  // smooth per-pixel weight max(0, 1−|levelOf(density) − level|). Adjacent weights
  // sum to one, so adding the masked layers cross-fades levels and lines
  // shared by both stay fully opaque.
  const view={top:patternY/scale,height:h/scale,mode,shortSide,ramp,spread};
  // Levels more than one below the sparse end have zero weight everywhere.
  const levels=curveShape==='gosper'
    ?gosperLayers(W,H,{...view,interior:interiorCurveBox(w,h)}).layers
    :subdivisionLayers(W,H,{...view,interior:solidInterior(w,h)}).map((curve,level)=>({level,points:curve.points,curve})).filter(({level})=>level>FINEST-spread-1);
  const dpr=canvas.width/w;
  if(levelCanvas.width!==canvas.width||levelCanvas.height!==canvas.height){levelCanvas.width=canvas.width;levelCanvas.height=canvas.height;}
  for(const layer of levels){
    const level=layer.level;
    levelContext.setTransform(1,0,0,1,0,0);levelContext.clearRect(0,0,levelCanvas.width,levelCanvas.height);
    // Paths are cached in curve units; scrolling only changes the transform.
    levelContext.setTransform(dpr*scale,0,0,dpr*scale,0,-patternY*dpr);
    lineStyle(levelContext,1);
    if(fadeSpace==='curve'&&paletteColors.length>1){
      // Colors move with scrolling, so these paths are per frame.
      for(const [bucket,path] of shadedLevelPaths(layer.points,h,low,high)){levelContext.strokeStyle=keyColor(bucket);levelContext.stroke(path);}
    }else{
      levelContext.strokeStyle=fadeSpace==='curve'?paletteColors[0]:lineControl.value;
      levelContext.stroke(levelPath(layer.curve??layer));
    }
    levelContext.setTransform(1,0,0,1,0,0);
    levelContext.globalCompositeOperation='destination-in';
    levelContext.drawImage(levelWeight(level,w,h),0,0,levelCanvas.width,levelCanvas.height);
    levelContext.globalCompositeOperation='source-over';
    context.globalCompositeOperation='lighter';
    context.setTransform(1,0,0,1,0,0);context.drawImage(levelCanvas,0,0);context.setTransform(dpr,0,0,dpr,0,0);
    context.globalCompositeOperation='source-over';
  }
  return fadeSpace==='curve'&&paletteColors.length>1;
}
// One level's polyline as a single Path2D in curve units, cached with the
// geometry; scrolling only changes the transform.
const levelPathCache=new WeakMap();
function levelPath(curve){
  let path=levelPathCache.get(curve);
  if(path)return path;
  path=new Path2D();
  const points=curve.points;
  // null marks a break (Gosper layers skip off-screen and interior parts).
  let start=true;
  for(const point of points){
    if(!point){start=true;continue;}
    if(start)path.moveTo(point[0],point[1]);else path.lineTo(point[0],point[1]);
    start=false;
  }
  levelPathCache.set(curve,path);
  return path;
}
// A level's visible segments grouped by color, in curve units.
function shadedLevelPaths(points,h,low,high){
  const paths=new Map();
  let runBucket=-1,runEnd=-1;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(!a||!b||(a[0]===b[0]&&a[1]===b[1])||Math.max(a[1],b[1])<low||Math.min(a[1],b[1])>high)continue;
    const bucket=colorKey(a,b);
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
const weightMaps=new Map();
function levelWeight(level,w,h){
  const id=`${curveShape}:${level}`;
  if(!weightMaps.has(id)){const c=document.createElement('canvas');c.width=c.height=256;weightMaps.set(id,{canvas:c,key:''});}
  const map=weightMaps.get(id),key=[w,h,W,mode,shortSide,ramp,spread].join(':');
  // Gosper levels are √7 steps; convert the square curve's level to them.
  const depth=gosperDepth(W,H,spread),levelAt=curveShape==='gosper'?r=>gosperLevel(r,depth):r=>r;
  if(map.key!==key){
    const target=map.canvas.getContext('2d'),pixels=target.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      pixels.data[(y*256+x)*4+3]=Math.round(255*Math.max(0,1-Math.abs(levelAt(levelOf(density(mode,(x+.5)/256,(y+.5)/256,w,h,shortSide,ramp),spread))-level)));
    }
    target.putImageData(pixels,0,0);map.key=key;
  }
  return map.canvas;
}
// Frame size in pixels, for the text column (lipsum.js): it sits inside the
// side frames and fades across the top and bottom ones.
let frameKey='';
// Height modes vary only vertically, so the text keeps its own side margin
// rather than the pattern's.
const HEIGHT_MODES=['bottom','top','height-middle','top-bottom'];
function publishFrame(w,h){
  // Framing a section, the window has no frames for text to clear or fade at.
  const reference=Math.min(w,h),y=frameTarget?0:ramp*(shortSide?reference:h);
  const x=frameTarget||HEIGHT_MODES.includes(mode)?0:ramp*(shortSide?reference:w);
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
