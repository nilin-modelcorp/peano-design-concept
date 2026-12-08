// Branding section, the first part of both studies' article (lipsum.js):
// a Peano curve and a 2D Cantor set, each in a square box beside its line.
// Figures draw in the text color, so they follow the color presets.
const SVG='http://www.w3.org/2000/svg';

// Peano curve on a 3^n grid: the base-3 digits of the step index split into
// x and y digits, each flipped (d → 2−d) by the parity of the other axis's
// earlier digits. Every step moves to a neighboring cell.
function peanoPoints(n){
  const points=[],size=3**n;
  for(let t=0;t<size*size;t++){
    const d=[];let v=t;
    for(let i=0;i<2*n;i++){d.unshift(v%3);v=Math.floor(v/3);}
    let x=0,y=0,sumX=0,sumY=0;
    for(let j=0;j<n;j++){
      const a=d[2*j],b=d[2*j+1];
      x=x*3+(sumY%2?2-a:a);sumX+=a;
      y=y*3+(sumX%2?2-b:b);sumY+=b;
    }
    points.push([x+.5,size-.5-y]);
  }
  return points;
}
function svg(viewBox,label){
  const element=document.createElementNS(SVG,'svg');
  element.setAttribute('viewBox',viewBox);element.setAttribute('role','img');element.setAttribute('aria-label',label);
  return element;
}
// Twice the order-3 density: four 27×27 Peano curves in a 2×2, reflected so
// each ends beside the next one's start. The 54×54 path is a closed loop
// (its end is beside its start), so the animation repeats seamlessly.
function peanoLoop(){
  const base=peanoPoints(3).map(([x,y])=>[x-.5,26.5-y]),size=27,path=[];
  for(const [ox,oy,fx,fy] of [[0,0,false,true],[size,0,false,false],[size,size,true,false],[0,size,true,true]]){
    for(const [x,y] of base)path.push([ox+(fx?size-1-x:x)+.5,oy+(fy?size-1-y:y)+.5]);
  }
  return path;
}
// Animated Peano figure: the curve draws itself in light gray, a dark dot
// at its tip. The trail stays solid for most of a lap, then fades out
// just ahead of the tip, so each new lap fills in over the fading old one.
const LAP=16000,SOLID=.6,FADE_STEPS=24,CELLS=54,LINE=.9;
function peanoFigure(){
  const canvas=document.createElement('canvas');
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Peano curve filling a square');
  const context=canvas.getContext('2d'),path=peanoLoop(),n=path.length;
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=true,frame=0,start=performance.now();
  function draw(now){
    frame=0;
    const box=canvas.clientWidth,dpr=Math.min(devicePixelRatio||1,2);
    if(!box)return;
    if(canvas.width!==Math.round(box*dpr)){canvas.width=canvas.height=Math.round(box*dpr);}
    const cell=canvas.width/CELLS;
    context.setTransform(cell,0,0,cell,0,0);context.clearRect(0,0,CELLS,CELLS);
    const [r,g,b]=getComputedStyle(canvas).color.match(/[\d.]+/g).map(Number);
    context.lineWidth=LINE;context.lineCap='square';context.lineJoin='miter';
    // Head position in steps; reduced motion shows the whole curve, still.
    const head=still.matches?n:((now-start)/LAP%1)*n;
    // Group segments by age bucket: solid for SOLID of a lap, then fading.
    const paths=Array.from({length:FADE_STEPS+1},()=>new Path2D());
    for(let i=0;i<n;i++){
      const age=still.matches?0:((head-i-1)%n+n)%n/n;
      const step=age<SOLID?0:Math.ceil((age-SOLID)/(1-SOLID)*FADE_STEPS);
      if(step>FADE_STEPS)continue;
      const a=path[i],c=path[(i+1)%n];
      paths[step].moveTo(a[0],a[1]);paths[step].lineTo(c[0],c[1]);
    }
    // Most faded first; each bucket first clears what it covers, so where
    // neighboring buckets' square caps overlap they don't stack into dark spots.
    for(let step=FADE_STEPS;step>=0;step--){
      context.globalCompositeOperation='destination-out';context.strokeStyle='#000';context.stroke(paths[step]);
      context.globalCompositeOperation='source-over';
      context.strokeStyle=`rgba(${r},${g},${b},${.22*(1-step/FADE_STEPS)})`;
      context.stroke(paths[step]);
    }
    if(!still.matches){
      // Tip: interpolated between path points, so it glides.
      const i=Math.floor(head)%n,f=head-Math.floor(head),a=path[i],c=path[(i+1)%n];
      context.fillStyle='#000';
      context.beginPath();context.arc(a[0]+(c[0]-a[0])*f,a[1]+(c[1]-a[1])*f,1.2,0,2*Math.PI);context.fill();
    }
    schedule();
  }
  function schedule(){if(!frame&&visible&&!document.hidden&&!still.matches)frame=requestAnimationFrame(draw);}
  // Animate only while on screen.
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule();}).observe(canvas);
  document.addEventListener('visibilitychange',schedule);
  still.addEventListener('change',()=>requestAnimationFrame(draw));
  new ResizeObserver(()=>requestAnimationFrame(draw)).observe(canvas);
  return canvas;
}
// 2D Cantor set (Cantor dust): keep the four corner squares of each 3×3
// split, four levels deep. The coarser levels' squares are drawn faintly
// underneath; they stack, so each nested level reads a shade darker.
const CANTOR_DEPTH=4,COARSE_ALPHA=.08;
function cantorFigure(){
  const figure=svg('0 0 1 1','Two-dimensional Cantor set in a square');
  (function split(x,y,size,depth){
    if(depth<CANTOR_DEPTH){
      const square=document.createElementNS(SVG,'rect');
      for(const [k,v] of Object.entries({x,y,width:size,height:size}))square.setAttribute(k,v);
      if(depth)square.setAttribute('fill-opacity',COARSE_ALPHA);
      figure.append(square);
    }
    if(!depth)return;
    const third=size/3;
    for(const dx of [0,2])for(const dy of [0,2])split(x+dx*third,y+dy*third,third,depth-1);
  })(0,0,1,CANTOR_DEPTH);
  return figure;
}
function motif(figure,name,headline,text){
  const section=document.createElement('section');
  section.className='brand-motif';
  const box=document.createElement('div');box.className='brand-figure';box.append(figure);
  const copy=document.createElement('div');
  copy.innerHTML=`<p class="brand-name">${name}</p><h2>${headline}</h2><p>${text}</p>`;
  section.append(box,copy);
  return section;
}
export function brandingSection(){
  const section=document.createElement('section');
  section.className='branding';
  section.append(
    motif(peanoFigure(),'Peano','Cover more ground','The Peano curve covers an n-dimensional space in finite time. It represents our agents covering the vast space of possibilities or possible security vulnerabilities.'),
    motif(cantorFigure(),'Cantor','Lightweight, yet deep','The Cantor set has uncountably many points, but its volume is 0. It represents how Cant0r is lightweight but has a depth of knowledge and capabilities.'),
  );
  return section;
}
