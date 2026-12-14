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
const LAP=16000,SPAWN=LAP*.6,SOLID=.6,FADE_STEPS=160,CELLS=54,LINE=1;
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
// Cantor figure, animated as a story in the square box (its mask):
//  1. The classic Cantor ladder: a bar, then each row below keeps the outer
//     2/5 of every piece of the row above (a 1/5 gap, as on the website).
//     At first the rows are spread far apart, so only the top bar shows.
//  2. The ladder compresses in y: the rows rush in from below, fading into
//     view as they rise, and the gaps between rows close to 0.
//  3. The ladder slides up out of the box until only rows past level X_LEVELS
//     show; they all look alike, so the box holds vertical lines.
//  4. The y direction splits the same way into the 2D Cantor set, growing
//     finer: each level's middle gap opens over SPLIT_OVERLAP levels' time,
//     so the next one starts opening before the last is done.
//  5. The 2D set flips up in 3D, in perspective: it is a slab as thick as
//     the ladder's first bar, hinged at its top back edge, and tips back
//     until it is seen edge-on, a bar at the top of the box.
//  6. The edge-on slab cross-fades (alpha) into the ladder's first bar, a
//     solid bar, exactly step 1's first frame, so the loop starts over with
//     no seam.
//     After the first loop, the next one's rows start coming in while the
//     bar is still settling (NEXT_EARLY).
// No motion is linear in time: each eases in and out (smootherstep, so even
// its acceleration starts and ends at 0), and the phases overlap, so one
// movement is already under way as the last settles.
// Reduced motion shows the flat 2D set, still.
const X_LEVELS=4,Y_LEVELS=4,KEEP=2/5,GAP=1-2*KEEP,SPLIT_OVERLAP=2;
// The second row starts just below the box (spacing 1), so rows come in as
// soon as the motion starts.
const ROW_START={h:.16,gap:.84},ROW_END=1/8;
// Phase windows in seconds, [start, end].
// While the rows come in, the box's bottom fades out, so new rows fade into
// view as they rise. The fade starts at BOTTOM_FADE (down to the bottom
// edge) and shrinks toward the bottom edge with the compression, gone as it
// ends.
const COMPRESS=[0,2.4],SLIDE=[0.8,4.8],SPLIT=[3.4,7.4],FLIP=[8,10.3],SETTLE=[10.1,10.5],BOTTOM_FADE=.45;
// Loops overlap: each one after the first starts at PERIOD, NEXT_EARLY
// seconds before the last one's bar has settled, so new rows already come
// in while it settles (the new loop's own first bar waits until then). The
// first new row takes about .6s to show (it starts slowly, under the bottom
// fade), so starting at 9.7s brings it in just as the flip lands (FLIP[1]).
const SLIDE_SHARE=.5,THIN=[.3,4.6],ROLL=[3.4,5.2];
const PERIOD=9.7,NEXT_EARLY=SETTLE[1]-PERIOD;
// Light mode draws in solid black; dark mode in the text color at 90%.
const CANTOR_MAX={light:1,dark:.9};
const smoother=t=>t*t*t*(t*(6*t-15)+10);
const ease=(t,[start,end])=>smoother(Math.min(1,Math.max(0,(t-start)/(end-start))));
// Like ease, but with a longer, gentler start (time is warped by u^SOFT_START
// first): it gathers speed from rest more gradually, then still stops
// smoothly. For the ladder sliding up and the flip.
const SOFT_START=1.6;
const easeSoft=(t,[start,end],soft=SOFT_START)=>smoother(Math.min(1,Math.max(0,(t-start)/(end-start)))**soft);
// The flip's angle eases in softer still, then turns faster at its peak
// (about 138°/s, from 111°/s at SOFT_START over 1.9s).
const FLIP_SOFT=2.8;
// Intervals of [0,1] kept at a split amount: level j's middle gap opens,
// eased, as the amount goes from j to j+SPLIT_OVERLAP.
const SPLIT_MAX=Y_LEVELS-1+SPLIT_OVERLAP;
// `roll` (0 to 1), if given, places the first cut instead: it rolls in from
// the box's bottom edge up to the middle, slowing as it comes (eased out),
// while it widens to its full 1/5.
function cantorIntervals(amount,overlap=1,roll){
  let pieces=[[0,1]];
  // With overlap, levels stop at Y_LEVELS (the y split), so it ends with the
  // same pieces as x.
  for(let j=0;j<(overlap===1?amount:Math.min(amount,Y_LEVELS));j++){
    if(j===0&&roll!==undefined){
      const centre=1-.5*(1-(1-roll)**3),half=GAP/2*(1-(1-roll)**2);
      pieces=[[0,centre-half],[Math.min(1,centre+half),1]].filter(([a,b])=>b>a);
      continue;
    }
    const open=overlap===1?Math.min(1,amount-j):smoother(Math.min(1,(amount-j)/overlap));
    const keep=(1-GAP*open)/2;
    pieces=pieces.flatMap(([a,b])=>[[a,a+keep*(b-a)],[b-keep*(b-a),b]]);
  }
  return pieces;
}
const X_PIECES=Array.from({length:X_LEVELS+1},(_,level)=>cantorIntervals(level));
function cantorState(t){
  const squeeze=ease(t,COMPRESS);
  // Row spacing shrinks geometrically (evenly in log scale), so the first
  // rows, spaced far apart, come in fast; the rest follow, closing up.
  const h=ROW_START.h+(ROW_END-ROW_START.h)*squeeze,start=ROW_START.h+ROW_START.gap;
  const gap=Math.max(0,start*(ROW_END/start)**squeeze-h);
  // As the ladder slides up it also squeezes: the rows above the vertical
  // lines (k < X_LEVELS) thin to nothing, so it slides only SLIDE_SHARE of
  // the way and the rows seem to compress away rather than leave the box.
  // The thinning starts sooner than the slide (THIN), already as the rows
  // come in.
  const slide=easeSoft(t,SLIDE);
  return {
    h,gap,thin:1-easeSoft(t,THIN),
    offset:-X_LEVELS*ROW_END*SLIDE_SHARE*slide,
    ySplit:SPLIT_MAX*ease(t,SPLIT),
  };
}
// The flip (step 5). The slab is x,y in [0,1] (y down), z from -thick (back)
// to 0 (front, the screen plane); thick grows with the flip from 0 to THICK,
// so the depth is invisible as the flip starts and shows gradually. It is
// seen from EYE in front of the box and turns by angle about its top back
// edge (y=0, z=-thick), bottom going back and up. Faces are lit from LIGHT (toward the viewer, a little above), so
// the front starts at full color and the top face, which ends facing the
// viewer, ends at full color too. Faces are drawn far to near, opaque (the
// text color mixed toward the background), and the result is laid on the
// figure at its usual alpha.
const THICK=ROW_START.h,EYE=[.5,THICK/2,2.6],LIGHT=(([x,y,z])=>{const l=Math.hypot(x,y,z);return [x/l,y/l,z/l];})([0,-.3,1]);
const FACES=[
  // [normal, corners as [x index, y index, z index] into [x0,x1],[y0,y1],[back,front]]
  [[0,0,1],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]],
  [[0,0,-1],[[0,0,0],[1,0,0],[1,1,0],[0,1,0]]],
  [[0,-1,0],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]],
  [[0,1,0],[[0,1,0],[1,1,0],[1,1,1],[0,1,1]]],
  [[-1,0,0],[[0,0,0],[0,1,0],[0,1,1],[0,0,1]]],
  [[1,0,0],[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]],
];
let flipBlocks=null;
// Faces fade with depth, in two ways that cross over during the flip (by
// `late`, eased over the flip's second half):
//  - early: along each stick, a side face runs from its shade at the front
//    edge to DEPTH_FADE of it at the back edge (the back face is at
//    DEPTH_FADE);
//  - late: each stick is even along its own length, and whole sticks fade
//    with how deep they lie once flipped: full near the hinge (y=0, nearest
//    the viewer), DEPTH_FADE at the far edge (y=1).
const DEPTH_FADE=.2;
// While it flips, the slab also spins SPIN in its own plane (about the
// square's center, counterclockwise as first seen: negative, since y points
// down), with the same easing as the flip. At 135° the set lies on the
// diagonal, so seen edge-on its sticks spread across the bar evenly, without
// big holes.
const SPIN=-Math.PI*3/4;
// Screen corners are pulled toward whole pixels by `snap`, which is 1 as the
// flip starts: there the 3D drawing lands on exactly the pixels of the flat
// drawing (whose edges snap to pixels), so
// the switch between the two shows no change.
// A slab point [x,y,z] shrunk by `scale` and spun by `spin` in its plane
// (about the square's center), then flipped by `angle` about its top back
// edge.
function slabTurn(spin,angle,thick,scale){
  const cs=Math.cos(spin)*scale,ss=Math.sin(spin)*scale,c=Math.cos(angle),s=Math.sin(angle);
  return ([x,y,z])=>{
    [x,y]=[.5+(x-.5)*cs-(y-.5)*ss,.5+(x-.5)*ss+(y-.5)*cs];
    const rz=z+thick;return [x,y*c+rz*s,-y*s+rz*c-thick];
  };
}
// Turned 135°, the square spans √2 across, so as it flips the 2D set
// shrinks (to SHRINK, with the flip's easing) and the view goes from
// perspective to orthographic (the eye backs off to infinity): edge-on it
// is then exactly as wide as the box and exactly THICK high, the bar it
// fades into.
const SHRINK=Math.SQRT1_2;
function paintFlip(target,size,angle,spin,thick,scale,ortho,late,snap,fg,side,bg){
  // Each block: its x and y extents.
  flipBlocks??=cantorIntervals(SPLIT_MAX,SPLIT_OVERLAP).flatMap(ys=>X_PIECES[X_LEVELS].map(xs=>[xs,ys]));
  const cs=Math.cos(spin),ss=Math.sin(spin),c=Math.cos(angle),s=Math.sin(angle),zs=[-thick,0];
  const turn=slabTurn(spin,angle,thick,scale);
  // The eye's distance grows from EYE[2] to (nearly) infinity with `ortho`.
  const eye=[EYE[0],EYE[1],Math.min(1e4,EYE[2]/Math.max(1e-9,1-ortho))];
  const project=([x,y,z])=>{const k=eye[2]/(eye[2]-z);return [(eye[0]+(x-eye[0])*k)*size,(eye[1]+(y-eye[1])*k)*size];};
  const normals=FACES.map(([[mx,my,nz]])=>{const nx=mx*cs-my*ss,ny=mx*ss+my*cs;return [nx,ny*c+nz*s,-ny*s+nz*c];});
  // Front and back are the text color, the four sides the accent.
  const mix=(k,f)=>{const c=f<2?fg:side;return `rgb(${bg.map((v,i)=>Math.round(v+(c[i]-v)*Math.min(1,k))).join(',')})`;};
  const light=normals.map(([nx,ny,nz])=>.35+.65*Math.max(0,(nx*LIGHT[0]+ny*LIGHT[1]+nz*LIGHT[2])/LIGHT[2]));
  const along=DEPTH_FADE+(1-DEPTH_FADE)*late;
  const faces=[];
  for(const [xs,ys] of flipBlocks)FACES.forEach(([,corners],f)=>{
    const points=corners.map(([i,j,k])=>turn([xs[i],ys[j],zs[k]]));
    const n=normals[f],p=points[0];
    if(n[0]*(eye[0]-p[0])+n[1]*(eye[1]-p[1])+n[2]*(eye[2]-p[2])<=0)return;
    let depth=0;for(const q of points)depth+=(q[0]-eye[0])**2+(q[1]-eye[1])**2+(q[2]-eye[2])**2;
    const screen=points.map((q,n)=>{
      const [x,y]=project(q);
      return snap>0?[x+(Math.round(x)-x)*snap,y+(Math.round(y)-y)*snap]:[x,y];
    });
    const deepY=.5+((xs[0]+xs[1])/2-.5)*ss+((ys[0]+ys[1])/2-.5)*cs;
    faces.push([depth,f,screen,corners,1-late*(1-DEPTH_FADE)*Math.min(1,Math.max(0,deepY))]);
  });
  // Far to near, but the front faces (the Cantor squares) last: they all lie
  // on the slab's front plane, which nothing of the slab is in front of, and
  // sorting by distance alone let neighbours' long sides cover them.
  faces.sort((a,b)=>(a[1]===0)-(b[1]===0)||b[0]-a[0]);
  for(const [,f,points,corners,deep] of faces){
    const k=light[f]*deep,solid=mix(f===1?k*along:k,f);
    if(f<2)target.fillStyle=solid;
    else{
      // Side faces: gradient from the back edge's midpoint to the front edge's.
      const mid=z=>{const q=points.filter((_,i)=>corners[i][2]===z);return [(q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2];};
      const [bx,by]=mid(0),[fx,fy]=mid(1);
      if(along>.999||Math.hypot(fx-bx,fy-by)<.5)target.fillStyle=solid;
      else{const gradient=target.createLinearGradient(bx,by,fx,fy);gradient.addColorStop(0,mix(k*along,f));gradient.addColorStop(1,solid);target.fillStyle=gradient;}
    }
    target.beginPath();
    points.forEach(([x,y],i)=>i?target.lineTo(x,y):target.moveTo(x,y));
    target.fill();
  }
}
const rgbOf=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const FIGURE_PAD=.25,WIPE_SOFT=.6,SPEED=2.6;
// The accent: the first bar, the slab's sides, and so the bar it ends as.
// Per theme: the accent (the first bar, the slab's sides, and so the bar it
// ends as) and a blue-leaning violet (periwinkle) the gradient passes through on its way from the
// accent to the text color. Dark mode's orange is softer, so it sits with
// the 90% text color rather than shouting over it.
const ACCENTS={
  dark:{accent:[238,150,96],via:[157,167,238]},
  light:{accent:[226,110,40],via:[96,103,216]},
};
// SATURATION scales both colors' chroma (in OKLab), keeping lightness and hue.
// CANTOR_COLOR: whether the figure uses the accent colors at all (off: one color).
const CANTOR_COLOR=false,SIDE_WARM=[9.3,10.3],ACCENT_ROWS=3,SATURATION=.35;
// Colors are mixed in OKLab, so the gradient goes evenly in lightness and
// hue instead of through the muddy middle a plain RGB mix gives.
const toLinear=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};
const fromLinear=c=>255*(c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055);
function toOklab(rgb){
  const [r,g,b]=rgb.map(toLinear);
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];
}
function fromOklab([L,a,b]){
  const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
  return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(c=>Math.round(Math.min(255,Math.max(0,fromLinear(c)))));
}
const soften=rgb=>{const [L,a,b]=toOklab(rgb);return fromOklab([L,a*SATURATION,b*SATURATION]);};
// Accent → via → text, at u from 0 to 1.
function accentRamp(accent,via,text){
  const [A,V,T]=[accent,via,text].map(toOklab),lerp=(p,q,u)=>p.map((v,i)=>v+(q[i]-v)*u);
  return u=>`rgb(${fromOklab(u<.5?lerp(A,V,u*2):lerp(V,T,u*2-1))})`;
}
function cantorFigure(){
  const canvas=document.createElement('canvas');canvas.className='cantor-figure';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Cantor set: a ladder of rows compressing into vertical lines, splitting into the two-dimensional Cantor set, then flipping up into a bar');
  const context=canvas.getContext('2d'),still=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,visible=true,elapsed=0,last=0;
  const layer=document.createElement('canvas'),slab=document.createElement('canvas');
  // Paints global time `time`: the current loop at time % PERIOD and, in the
  // overlap, the previous loop's bar still settling on top of it.
  // The canvas reaches FIGURE_PAD of the box past each side (shared.css), so
  // the 3D part, spinning and in perspective, is not cut off at the box. The
  // flat part stays clipped to the box, its mask. Drawing is in box pixels,
  // offset by pad.
  function paint(time){
    const dpr=Math.min(devicePixelRatio||1,2),size=Math.round(canvas.clientWidth*dpr/(1+2*FIGURE_PAD));
    if(!size)return;
    const pad=Math.round(size*FIGURE_PAD),full=size+2*pad;
    if(canvas.width!==full||canvas.height!==full)canvas.width=canvas.height=full;
    context.clearRect(0,0,full,full);
    const t=time%PERIOD,previous=time>=PERIOD&&t<NEXT_EARLY?t+PERIOD:null;
    let color=getComputedStyle(canvas).color,[r,g,b]=color.match(/[\d.]+/g).map(Number);
    const dark=.2126*r+.7152*g+.0722*b>128,alpha=CANTOR_MAX[dark?'dark':'light'];
    if(!dark){color='rgb(0,0,0)';r=g=b=0;}
    // With CANTOR_COLOR off the figure is all the text color: no accent row,
    // gradient, or colored sides.
    const [accent,via]=CANTOR_COLOR?Object.values(ACCENTS[dark?'dark':'light']).map(soften):[[r,g,b],[r,g,b]];
    const background=document.querySelector('#background-color')?.value;
    const bg=/^#[0-9a-f]{6}$/i.test(background??'')?rgbOf(background):dark?[0,1,20]:[255,255,255];
    // Both parts are drawn opaque off screen, then laid on at the figure's
    // alpha the same way, so the switch between them changes no pixel.
    if(layer.width!==full)layer.width=layer.height=full;
    const target=layer.getContext('2d');
    const lay=()=>{context.globalAlpha=alpha;context.drawImage(layer,0,0);context.globalAlpha=1;};
    // `bar` is where the bar settles, [top, bottom]: the first bar of the loop
    // that takes over from it (by then already moving). As it settles the
    // slab, drawn opaque on its own, cross-fades into that bar: the two are
    // added ('lighter') at 1−settle and settle, so where they overlap the sum
    // is opaque, and at the end it is just the bar, drawn with the ladder's
    // pixel rounding.
    if(slab.width!==full)slab.width=slab.height=full;
    const slabContext=slab.getContext('2d');
    // The cross-fade sweeps up from the bar's bottom edge: at height v in
    // the bar (0 top, 1 bottom) the bar shows by `wipe`, a ramp WIPE_SOFT of
    // the bar tall moving up as it settles. The slab is masked by the
    // complement, so the two still add up to opaque.
    const wipe=(settle,v)=>Math.min(1,Math.max(0,(settle*(1+WIPE_SOFT)-(1-v))/WIPE_SOFT));
    const wipeGradient=(context,settle,bar,rgb)=>{
      const gradient=context.createLinearGradient(0,pad+bar[0]*size,0,pad+bar[1]*size);
      for(let i=0;i<=8;i++)gradient.addColorStop(i/8,`rgba(${rgb},${wipe(settle,i/8)})`);
      return gradient;
    };
    const drawFlip=(t,bar=[0,THICK])=>{
      const flip=easeSoft(t,FLIP,FLIP_SOFT),settle=ease(t,SETTLE);
      target.clearRect(0,0,full,full);
      if(settle<1){
        slabContext.clearRect(0,0,full,full);
        slabContext.save();slabContext.translate(pad,pad);
        paintFlip(slabContext,size,Math.PI/2*flip,SPIN*flip,THICK*flip,1-(1-SHRINK)*flip,flip,ease(t,[(FLIP[0]+FLIP[1])/2,FLIP[1]]),1-smoother(Math.min(1,flip/.15)),[r,g,b],
          // The sides start the text color and turn to the accent late in
          // the flip (SIDE_WARM), so the orange arrives as it lands.
          [r,g,b].map((v,i)=>v+(accent[i]-v)*ease(t,SIDE_WARM)),bg);
        slabContext.restore();
        if(settle>0){
          slabContext.globalCompositeOperation='destination-out';
          slabContext.fillStyle=wipeGradient(slabContext,settle,bar,'0,0,0');slabContext.fillRect(0,0,full,full);
          slabContext.globalCompositeOperation='source-over';
        }
        target.drawImage(slab,0,0);
      }
      if(settle>0){
        const px=v=>Math.round(v*size),top=px(bar[0]);
        target.globalCompositeOperation='lighter';
        target.fillStyle=wipeGradient(target,settle,bar,accent);target.fillRect(pad,pad+top,px(1),px(bar[1])-top);
        target.globalCompositeOperation='source-over';
      }
      lay();
    };
    if(t>FLIP[0])drawFlip(t);
    // While the previous bar settles, it stands in for this loop's first bar.
    else{
      target.clearRect(0,0,full,full);
      target.save();target.translate(pad,pad);target.beginPath();target.rect(0,0,size,size);target.clip();
      drawLadder(target,t,size,color,CANTOR_COLOR?accentRamp(accent,via,[r,g,b]):null,previous!==null);
      target.restore();lay();
    }
    // The ladder is clipped to the box, so the bar's target is too: with the
    // loops overlapping longer, the first row has begun sliding up past the
    // top by the time the bar settles.
    if(previous!==null){const {h,thin,offset}=cantorState(t);drawFlip(previous,[Math.max(0,offset),offset+h*thin]);}
  }
  function drawLadder(context,t,size,color,ramp,skipFirst){
    const {h,gap,thin,offset,ySplit}=cantorState(t);
    // The first row is the accent, shading through violet to the text color
    // by the bottom of row ACCENT_ROWS. The gradient is pinned to the rows, so it compresses
    // with them as they thin and is gone once they are.
    const rowBottom=n=>offset+(n+1)*h*thin+n*gap;
    const from=rowBottom(0)*size,to=rowBottom(ACCENT_ROWS)*size;
    if(ramp&&to-from>.01){
      const gradient=context.createLinearGradient(0,from,0,to);
      for(let i=0;i<=12;i++)gradient.addColorStop(i/12,ramp(i/12));
      context.fillStyle=gradient;
    }
    else context.fillStyle=color;
    // Bands of rows: one per row down to X_LEVELS; rows past it all look
    // alike, so once the gaps are closed they draw as one band.
    const bands=[];
    for(let k=0,top=offset;top<1;k++){
      const rowH=k<X_LEVELS?h*thin:h;
      if(k>=X_LEVELS&&gap<1e-4){bands.push([top,1,X_PIECES[X_LEVELS]]);break;}
      if(k>0||!skipFirst)bands.push([top,top+rowH,X_PIECES[Math.min(k,X_LEVELS)]]);
      top+=rowH+gap;
    }
    // Edges snap to pixels the same way on both sides, so touching rows and
    // pieces meet without seams.
    const px=v=>Math.round(v*size);
    for(const [y0,y1] of cantorIntervals(ySplit,SPLIT_OVERLAP,Math.min(1,Math.max(0,(t-ROLL[0])/(ROLL[1]-ROLL[0])))))for(const [top,bottom,pieces] of bands){
      const a=px(Math.max(y0,top,0)),z=px(Math.min(y1,bottom,1));
      if(z<=a)continue;
      for(const [x0,x1] of pieces){const left=px(x0);context.fillRect(left,a,Math.max(1,px(x1)-left),z-a);}
    }
    const fadeTop=1-(1-BOTTOM_FADE)*(1-ease(t,COMPRESS));
    if(fadeTop<1-1e-3){
      const gradient=context.createLinearGradient(0,fadeTop*size,0,size);
      gradient.addColorStop(0,'rgba(0,0,0,0)');gradient.addColorStop(1,'rgba(0,0,0,1)');
      context.globalCompositeOperation='destination-out';
      context.fillStyle=gradient;context.fillRect(0,fadeTop*size,size,size*(1-fadeTop));
      context.globalCompositeOperation='source-over';
    }
  }
  // ?cantor-t=<seconds> freezes the animation at that moment, for checking.
  const frozen=Number(new URLSearchParams(location.search).get('cantor-t'))||null;
  // The timeline above is in animation seconds; it plays SPEED times as fast
  // (?cantor-t is in animation seconds too). It starts at the flip (FLIP[0]):
  // the page opens on the flat 2D set, which tips up into the bar, and the
  // ladder comes in from there.
  const time=()=>frozen??(still.matches?(SPLIT[1]+FLIP[0])/2:FLIP[0]+elapsed/1000*SPEED);
  function tick(now){
    frame=0;
    // Time advances only while animating, so it resumes where it paused.
    if(last)elapsed+=Math.min(now-last,1000);
    last=now;paint(time());schedule();
  }
  function schedule(){
    if(frame)return;
    if(!visible||document.hidden||still.matches){last=0;return;}
    frame=requestAnimationFrame(tick);
  }
  const restart=()=>{paint(time());schedule();};
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();}).observe(canvas);
  new ResizeObserver(()=>paint(time())).observe(canvas);
  // Color preset changes repaint a paused figure.
  document.querySelector('#text-color')?.addEventListener('input',()=>requestAnimationFrame(()=>paint(time())));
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
    motif(peanoFigure(),'Peano','Leave no gaps.','The search space of software is vast, and attackers only need one gap. Peano’s security models explore all of it.'),
  );
  return section;
}
