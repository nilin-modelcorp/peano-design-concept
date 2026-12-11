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
// Animated Peano figure: snakes draw the curve in the text color, each
// taking LAP ms to cross the square. A new snake starts every SPAWN ms,
// before the last one finishes, so they overlap. Colored as on the website
// (PeanoFigure.tsx): each cell is at the theme's maximum opacity (TRAIL_MAX:
// 50% under dark text, the light theme; 100% under light text) from when a
// snake passes it until SOLID of the time between snakes, then fades to 0
// just before the next snake arrives, in FADE_STEPS steps small enough
// (~0.6% opacity) that the tail fades smoothly, not in patches.
const LAP=16000,SPAWN=LAP*.6,SOLID=.6,FADE_STEPS=160,CELLS=54,LINE=.9;
const TRAIL_MAX={light:.5,dark:1};
// 0 = solid, FADE_STEPS = gone.
function fadeStep(age){return age<SOLID?0:Math.ceil((age-SOLID)/(1-SOLID)*FADE_STEPS);}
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
    // Check both sides: a fresh canvas is 300×150, so width alone can match.
    const side=Math.round(box*dpr);
    if(canvas.width!==side||canvas.height!==side)canvas.width=canvas.height=side;
    const cell=canvas.width/CELLS;
    context.setTransform(cell,0,0,cell,0,0);context.clearRect(0,0,CELLS,CELLS);
    const [r,g,b]=getComputedStyle(canvas).color.match(/[\d.]+/g).map(Number);
    context.lineWidth=LINE;context.lineCap='square';context.lineJoin='miter';
    // Time since segment i was last passed: snakes pass it every SPAWN ms,
    // the first at i/n of a lap. (Shifted a lap so all have been passed.)
    // Reduced motion shows the whole curve, still.
    const t=now-start+LAP;
    // Light text means the dark theme.
    const max=TRAIL_MAX[.2126*r+.7152*g+.0722*b>128?'dark':'light'];
    // Group segments by fade step.
    const paths=Array.from({length:FADE_STEPS},()=>new Path2D());
    for(let i=0;i<n;i++){
      const step=still.matches?0:fadeStep(((t-(i+1)/n*LAP)%SPAWN+SPAWN)%SPAWN/SPAWN);
      if(step>=FADE_STEPS)continue;
      const a=path[i],c=path[(i+1)%n];
      paths[step].moveTo(a[0],a[1]);paths[step].lineTo(c[0],c[1]);
    }
    // Most faded first; each bucket first clears what it covers, so where
    // neighboring buckets' square caps overlap they don't stack into dark spots.
    for(let step=FADE_STEPS-1;step>=0;step--){
      context.globalCompositeOperation='destination-out';context.strokeStyle='#000';context.stroke(paths[step]);
      context.globalCompositeOperation='source-over';
      context.strokeStyle=`rgba(${r},${g},${b},${max*(1-step/FADE_STEPS)})`;
      context.stroke(paths[step]);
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
// 2D Cantor set (Cantor dust), as on the website (modelcorp/website PR 37,
// CantorFigure.tsx): six levels, each square keeping [0,2/5] and [3/5,1] of
// each side, i.e. four corner squares 2/5 its size with a 1/5 gap.
// Animated: levels appear coarsest first, one every STEP_MS. Each fades in,
// holds, then fades out (coarser levels slower and fainter) as finer levels
// arrive, so the set seems to resolve. Cycles overlap without a gap.
// Reduced motion shows every level at its peak alpha.
const LEVELS=6,KEEP=2/5,OFFSETS=[0,3/5];
const MAX_ALPHA=[.04,.08,.15,.28,.55,1];
const FADE_OUT=[4.4,3.8,3.2,2.6,2,1.6]; // in steps
const STEP_MS=375,FADE_IN=.8,HOLD=.6,CYCLE=LEVELS;
function levelSquares(level){
  let squares=[{x:0,y:0,size:1}];
  for(let i=0;i<level;i++)squares=squares.flatMap(({x,y,size})=>OFFSETS.flatMap(dx=>OFFSETS.map(dy=>({x:x+dx*size,y:y+dy*size,size:size*KEEP}))));
  return squares;
}
const LEVEL_SQUARES=Array.from({length:LEVELS},(_,i)=>levelSquares(i+1));
const smooth=t=>t*t*(3-2*t);
function envelope(age,fadeOut){
  if(age<=0)return 0;
  if(age<FADE_IN)return smooth(age/FADE_IN);
  const out=age-FADE_IN-HOLD;
  if(out<=0)return 1;
  return out<fadeOut?1-smooth(out/fadeOut):0;
}
function cantorFigure(){
  const canvas=document.createElement('canvas');
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Two-dimensional Cantor set in a square');
  const context=canvas.getContext('2d'),still=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,visible=true,elapsed=0,last=0,layers=[],layerKey='';
  // Each level is drawn once into its own bitmap (text color, pixel size);
  // a frame only layers the six bitmaps at their alphas.
  function buildLayers(){
    const dpr=Math.min(devicePixelRatio||1,2),size=Math.round(canvas.clientWidth*dpr),color=getComputedStyle(canvas).color,key=`${size}:${color}`;
    if(key===layerKey||!size)return;
    layerKey=key;canvas.width=canvas.height=size;
    layers=LEVEL_SQUARES.map(squares=>{
      const layer=document.createElement('canvas');layer.width=layer.height=size;
      const ctx=layer.getContext('2d');ctx.fillStyle=color;
      // Snap edges to pixels so neighboring levels line up crisply.
      for(const {x,y,size:s} of squares){
        const x0=Math.round(x*size),y0=Math.round(y*size);
        ctx.fillRect(x0,y0,Math.max(1,Math.round((x+s)*size)-x0),Math.max(1,Math.round((y+s)*size)-y0));
      }
      return layer;
    });
  }
  function paint(steps){
    buildLayers();
    context.clearRect(0,0,canvas.width,canvas.height);
    layers.forEach((layer,i)=>{
      const age=((steps-i)%CYCLE+CYCLE)%CYCLE;
      const alpha=still.matches?MAX_ALPHA[i]:MAX_ALPHA[i]*envelope(age,FADE_OUT[i]);
      if(alpha<=.001)return;
      context.globalAlpha=alpha;context.drawImage(layer,0,0);
    });
    context.globalAlpha=1;
  }
  const steps=()=>elapsed/STEP_MS%CYCLE;
  function tick(now){
    frame=0;
    // Time advances only while animating, so it resumes where it paused.
    if(last)elapsed+=Math.min(now-last,1000);
    last=now;paint(steps());schedule();
  }
  function schedule(){
    if(frame)return;
    if(!visible||document.hidden||still.matches){last=0;return;}
    frame=requestAnimationFrame(tick);
  }
  const restart=()=>{paint(steps());schedule();};
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();}).observe(canvas);
  // Resizes and color preset changes rebuild the layers.
  new ResizeObserver(()=>paint(steps())).observe(canvas);
  document.querySelector('#text-color')?.addEventListener('input',()=>requestAnimationFrame(()=>paint(steps())));
  document.addEventListener('visibilitychange',schedule);
  still.addEventListener('change',restart);
  requestAnimationFrame(restart);
  return canvas;
}
function motif(figure,name,headline,text,flip=false){
  const section=document.createElement('section');
  section.className=flip?'brand-motif brand-flip':'brand-motif';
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
    // As on the website's home page: Cantor first, filling the window, text
    // left and figure right; then Peano, figure left of a large headline.
    motif(cantorFigure(),'Cantor','Lightweight, yet deep','The Cantor set has uncountably many points, but its volume is 0. It represents how Cant0r is lightweight but has a depth of knowledge and capabilities.',true),
    motif(peanoFigure(),'Peano','Cover more ground','The Peano curve covers an n-dimensional space in finite time. It represents our agents covering the vast space of possibilities or possible security vulnerabilities.'),
  );
  return section;
}
