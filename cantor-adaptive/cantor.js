const canvas=document.querySelector('#cantor-canvas');
const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
if(!gl)throw new Error('This visualization requires WebGL.');
const vertex=`attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}`;
const fragment=`precision highp float;
#define WINDOW_ZOOM 2.
#define WINDOW_FALLOFF .7
#define WINDOW_FINENESS 5.
#define WINDOW_Y_DEPTH 0.
uniform vec2 resolution;
// gap: the cut between blocks, as a share of the parent square.
uniform float pixelRatio,scrollOffset,opacity,blocks,gap,middleFade,drift,topBoost;
uniform vec3 background,inks[8],warm;
uniform int mode,shortSideRamps,copies,depthByLayer;
// The window's section, top and bottom (incl. padding) as shares of the screen height.
uniform vec2 band;
float density(vec2 p){
 // Paired ramps span a quarter of the selected reference dimension.
 vec2 scale=shortSideRamps==1?resolution/min(resolution.x,resolution.y):vec2(1.);
 vec2 center=clamp(4.*min(p,1.-p)*scale,0.,1.);
 float hx=center.x,hy=center.y;
 if(mode==0)return clamp(p.y*scale.y,0.,1.);
 if(mode==1)return clamp((1.-p.y)*scale.y,0.,1.);
 if(mode==2)return hy;
 if(mode==3)return 1.-hy;
 if(mode==4)return hx;
 if(mode==5)return 1.-hx;
 if(mode==6)return min(hx,hy);
 return 1.-min(hx,hy);
}
// depth per axis: x and y can be subdivided to different levels.
float cantorMask(vec2 p,vec2 depth,float cellPixels){
 float aa=.7/cellPixels;
 vec2 bounds=smoothstep(vec2(-aa),vec2(aa),p)*(1.-smoothstep(vec2(1.-aa),vec2(1.+aa),p));
 if(bounds.x*bounds.y<=0.)return 0.;
 vec2 coverage=bounds;
 p=clamp(p,0.,1.);
 for(int i=0;i<8;i++){
   vec2 amount=clamp(depth-float(i),0.,1.);
   if(amount.x<=0.&&amount.y<=0.)break;
   float side=(1.-(blocks-1.)*gap)/blocks;
   float pitch=side+gap;
   vec2 gapIndex=clamp(floor((p-vec2(side+gap*.5))/pitch+.5),vec2(0.),vec2(blocks-2.));
   vec2 distance=abs(p-(vec2(side+gap*.5)+gapIndex*pitch))-vec2(gap*.5);
   float aa=.7/max(cellPixels,1.);
   vec2 survives=smoothstep(vec2(-aa),vec2(aa),distance);
   coverage*=mix(vec2(1.),survives,amount);
   if(coverage.x*coverage.y<.001)break;
   vec2 blockIndex=clamp(floor((p+vec2(gap*.5))/pitch),vec2(0.),vec2(blocks-1.));
   p=(p-blockIndex*pitch)/side;
   cellPixels*=side;
 }
 return coverage.x*coverage.y;
}
void main(){
 vec2 screen=vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y)/resolution;
 float scroll=scrollOffset*pixelRatio/resolution.x;
 float baseDepth=1.+4.*density(screen);
 // In the window, fineness follows the band instead of the screen: x gets
 // steadily finer going down, from depth 1 at the band's top to
 // 1 + WINDOW_FINENESS at its bottom, plus one level per layer back.
 // (Y is not cut; see WINDOW_Y_DEPTH.)
 if(depthByLayer==1){
   float t=clamp((screen.y-band.x)/max(band.y-band.x,1e-4),0.,1.);
   baseDepth=1.+WINDOW_FINENESS*t;
 }
 float mask=0.,remaining=1.;
 vec3 inkSum=vec3(0.);
 // Equal depth steps under perspective: scale = focal / (focal + z).
 for(int layer=0;layer<8;layer++){
   if(layer>=copies||remaining<.001)break;
   float scale=1./(1.+.38*float(layer));
   // A plane tiles in both axes. Its projected scroll speed is scale:
   // dividing screen coordinates by scale but not scroll creates parallax.
   vec2 vanishingPoint=vec2(.5,.12);
   vec2 projected=(screen-vanishingPoint)/scale+vanishingPoint;
   // Every layer drifts right by the same amount in its own plane, so on
   // screen it moves at its scale: the front layer fastest, the back slowest.
   // In the window the pattern is WINDOW_ZOOM times smaller.
   float zoom=depthByLayer==1?WINDOW_ZOOM:1.;
   vec2 plane=vec2(projected.x-drift,projected.y*resolution.y/resolution.x+scroll)*zoom;
   vec2 source=mod(plane+gap*.5,vec2(1.+gap))-gap*.5;
   // The window has no cuts or tile edges in y: every block runs the full height.
   if(depthByLayer==1)source.y=.5;
   float depth=baseDepth;
   // In the window y is not cut at all (WINDOW_Y_DEPTH 0), so only the x
   // cuts remain, as full-height vertical lines.
   // The front layer is the coarsest and highest contrast; each layer back
   // is one level finer in x and WINDOW_FALLOFF times the contrast.
   // (Flipped, rank = copies-1-layer, puts the fine faint layer in front.)
   float rank=float(layer);
   vec2 depths=depthByLayer==1?vec2(depth+rank,WINDOW_Y_DEPTH):vec2(depth);
   float coverage=cantorMask(source,depths,resolution.x*scale/zoom);
   float brightness=(layer==0?1.:.5)/(1.+.28*float(layer));
   if(depthByLayer==1){
     // Window: opaque layers in one color (nearer ones hide those behind),
     // each WINDOW_FALLOFF times as far from the background as the one in
     // front, so contrast fades exponentially with depth.
     float weight=remaining*coverage*pow(WINDOW_FALLOFF,rank);
     mask+=weight;inkSum+=weight*inks[layer];
     remaining*=1.-coverage;
     continue;
   }
   float weight=remaining*coverage*brightness;
   // Each layer (depth copy) has its own color, blended by its weight.
   mask+=weight;inkSum+=weight*inks[layer];
   remaining*=1.-coverage;
 }
 // Use the center profile even when subdivision is finer at the edges.
 vec2 rampScale=shortSideRamps==1?resolution/min(resolution.x,resolution.y):vec2(1.);
 vec2 center=clamp(4.*min(screen,1.-screen)*rampScale,0.,1.);
 float middle=mode>=6?min(center.x,center.y):(mode>=4?center.x:center.y);
 vec3 ink=mask>0.?inkSum/mask:inks[0];
 // The window's stripes fade out across the whole band, from full at its top
 // (the top of the page) to nothing at its bottom, so they are already fading
 // behind the text.
 float fadeOut=depthByLayer==1?smoothstep(0.,1.,clamp((band.y-screen.y)/max(band.y-band.x,1e-4),0.,1.)):1.;
 // And they are stronger toward the band's top: 1 + topBoost times as strong
 // there, easing linearly to 1x at its bottom.
 if(depthByLayer==1)fadeOut*=1.+topBoost*(1.-clamp((screen.y-band.x)/max(band.y-band.x,1e-4),0.,1.));
 // Going down the band the stripes' color turns to warm (the Cantor
 // figure's orange), from just below the top to fully by just past
 // halfway, while they still fade out.
 if(depthByLayer==1)ink=mix(ink,warm,smoothstep(.05,.55,clamp((screen.y-band.x)/max(band.y-band.x,1e-4),0.,1.)));
 gl_FragColor=vec4(mix(background,ink,mask*opacity*fadeOut*(1.-middleFade*middle)),1.);
}`;
function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
const program=gl.createProgram();const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);
gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);
const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
const uniforms=Object.fromEntries(['resolution','pixelRatio','scrollOffset','opacity','background','inks','warm','mode','blocks','gap','shortSideRamps','copies','middleFade','drift','depthByLayer','band','topBoost'].map(name=>[name,gl.getUniformLocation(program,name)]));
const modes=['bottom','top','height-middle','top-bottom','width-middle','left-right','center','edges'];
let mode=2,shortSideRamps=1,pending=0;
// Rightward drift, in plane widths per second (the front layer's screen
// speed; layers behind move slower, by their scale).
const DRIFT_SPEED=.01;
// Window mode (a canvas with data-window, e.g. on the Peano page): the
// pattern shows only through a full-width band around the element that
// data-window names, which moves with the page as it scrolls. That page has
// none of the Cantor controls, so their defaults below apply, and the
// colors follow its text: Dark preset colors under light text, Light under
// dark text. The page's own density and ramp buttons still steer it.
// (A selector, looked up each frame: the page builds that element itself.)
const windowTarget=canvas.dataset.window||null;
// px the band reaches past the element's bottom: 0, so the stripes end where
// the Peano section (and its frame, 48px further down) begins.
const WINDOW_PAD=0;
const WINDOW_LAYERS=4,WINDOW_ROWS=8;
// opacity: contrast of the full-contrast layer (the Cantor page defaults to
// .5): a bit more in light mode, where the ink is pale, and less in dark.
// Colored inks stand out more than the old grays (#d9d9d9 / #5b594a), so the
// opacities are lower than with gray (.4 and .24) to stay as subtle.
// inks: one shade of blue-purple per layer, front first (bluer in light mode,
// brighter in dark mode to read on navy). topBoost: how much stronger the
// stripes are at the band's top than at its bottom (1 = twice as strong).
// warm: the color the stripes turn to toward the band's bottom, a muted orange.
const WINDOW_COLORS={
  light:{background:'#ffffff',inks:['#7f9ae0','#8c95dc','#6c8fda','#8aa4e8'],opacity:.22,topBoost:1,warm:'#cd7d53'},
  dark:{background:'#000114',inks:['#7b82e0','#9b7fe0','#6f8fe8','#a99cf0'],opacity:.16,topBoost:.6,warm:'#dc9f7b'},
};
const value=(control,fallback)=>control?Number(control.value):fallback;
const middleFadeControl=document.querySelector('#middle-fade');
middleFadeControl?.addEventListener('input',()=>{document.querySelector('#middle-fade-value').value=`${middleFadeControl.value}%`;schedule();});
const copiesControl=document.querySelector('#depth-copies');
// The page scrolls at normal speed; the pattern follows at this fraction.
const speedControl=windowTarget?null:document.querySelector('#pattern-speed');
speedControl?.addEventListener('input',()=>{document.querySelector('#pattern-speed-value').value=`${Number(speedControl.value).toFixed(2)}×`;schedule();});
const blockControl=document.querySelector('#block-count');
const bg=windowTarget?null:document.querySelector('#background-color'),alpha=windowTarget?null:document.querySelector('#line-opacity');
const textControl=document.querySelector('#text-color');
// Layer colors: #line-color is layer 1 (front); the rest follow, one per depth copy.
const layerControls=windowTarget?[]:[...document.querySelectorAll('[data-layer-color] input')];
function updateLayerControls(){layerControls.forEach((control,i)=>control.parentElement.hidden=i>=value(copiesControl,3));}
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
function windowColors(){
 const [r,g,b]=rgb(textControl?.value??'#eef1f6');
 return WINDOW_COLORS[.2126*r+.7152*g+.0722*b>.5?'dark':'light'];
}
// The band in device pixels from the top, or null when it is off screen.
let lastClip='';
function windowBand(h,ratio){
 const element=document.querySelector(windowTarget);
 if(!element)return null;
 const box=element.getBoundingClientRect();
 // The band runs from the top of the page to just below the section, and at
 // least one window height down the page, so before scrolling it fills the
 // whole window; scrolling carries its bottom edge up with the page.
 const pageBottom=Math.max(box.bottom+WINDOW_PAD+scrollY,h);
 // When the section is shorter than that, push what follows it (the Peano
 // motif) down past the band's bottom, so it never sits on the stripes: it
 // then starts WINDOW_PAD above the band's bottom, like after a taller
 // section, and its own top padding keeps it clear.
 const gapBelow=`${Math.max(0,Math.round(h-(box.bottom+scrollY+WINDOW_PAD)))}px`;
 if(element.style.marginBottom!==gapBelow)element.style.marginBottom=gapBelow;
 const top=0,bottom=Math.min(h,pageBottom-scrollY);
 if(bottom<=top)return null;
 // Set only when it changes (the style reads back normalized, so keep our own).
 const clip=`inset(${top}px 0 ${h-bottom}px 0)`;
 if(lastClip!==clip)canvas.style.clipPath=lastClip=clip;
 // The whole band, even where it runs off screen, for the fineness ramp:
 // x gets finer going down it.
 gl.uniform2f(uniforms.band,-scrollY/h,(pageBottom-scrollY)/h);
 return {top:Math.floor(top*ratio),bottom:Math.ceil(bottom*ratio)};
}
function draw(){
 pending=0;const ratio=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
 // In a window the stripes are full-height lines: down the screen only the
 // fade, fineness and color change, all smoothly. So the canvas is rendered
 // WINDOW_ROWS times coarser vertically (full resolution across) and the
 // browser stretches it, for that many times fewer pixels to shade.
 const yRatio=ratio/(windowTarget?WINDOW_ROWS:1);
 const width=Math.round(w*ratio),height=Math.round(h*yRatio);
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);}
 if(windowTarget){
   const band=windowBand(h,yRatio);
   canvas.hidden=!band;
   if(!band){schedule();return;}
   // Shade only the band's rows.
   gl.enable(gl.SCISSOR_TEST);gl.scissor(0,height-band.bottom,width,band.bottom-band.top);
 }else{
   // Frame size for the text column (lipsum.js): quarter-length ramps.
   const reference=shortSideRamps?Math.min(w,h):null,root=document.documentElement.style;
   // Height modes (0–3) vary only vertically: the text keeps its own side margin.
   root.setProperty('--frame-x',`${mode<4?0:.25*(reference??w)}px`);root.setProperty('--frame-y',`${.25*(reference??h)}px`);root.setProperty('--view-h',`${h}px`);
 }
 const colors=windowTarget?windowColors():null;
 // The window splits like the branding square's figure: 2 blocks per side
 // with one 1/5 cut (blocks 2/5 of their parent). Otherwise a 4:1
 // block-to-gap ratio for the chosen block count.
 const blocks=windowTarget?2:value(blockControl,3),gap=windowTarget?1/5:1/(5*blocks-1);
 gl.uniform2f(uniforms.resolution,width,height);gl.uniform1f(uniforms.pixelRatio,ratio);gl.uniform1f(uniforms.scrollOffset,scrollY*value(speedControl,.02));
 // The window shows WINDOW_LAYERS layers.
 gl.uniform1i(uniforms.copies,windowTarget?WINDOW_LAYERS:value(copiesControl,3));gl.uniform1i(uniforms.depthByLayer,windowTarget?1:0);
 gl.uniform1f(uniforms.blocks,blocks);gl.uniform1f(uniforms.gap,gap);
 // In a window the band sits mid-screen, where the middle fade would hide it.
 gl.uniform1f(uniforms.middleFade,windowTarget?0:value(middleFadeControl,100)/100);
 // The window is fainter than the Cantor page's default.
 gl.uniform1f(uniforms.opacity,colors?colors.opacity:value(alpha,50)/100);gl.uniform1f(uniforms.topBoost,colors?colors.topBoost:0);
 gl.uniform3fv(uniforms.background,rgb(colors?colors.background:bg.value));gl.uniform3fv(uniforms.warm,rgb(colors?colors.warm:'#000000'));
 gl.uniform3fv(uniforms.inks,colors?Array.from({length:8},(_,i)=>rgb(colors.inks[i%colors.inks.length])).flat():layerControls.flatMap(control=>rgb(control.value)));
 // The drift redraws every frame while the page is visible. It wraps at
 // the tile period (1 + gap plane widths), where the pattern repeats.
 const period=1+gap;
 gl.uniform1f(uniforms.drift,performance.now()/1000*DRIFT_SPEED%period);
 gl.uniform1i(uniforms.shortSideRamps,shortSideRamps);gl.uniform1i(uniforms.mode,mode);gl.drawArrays(gl.TRIANGLES,0,6);
 schedule();
}
function schedule(){if(!pending&&!document.hidden)pending=requestAnimationFrame(draw);}
// In a window, the page's own script already updates these buttons' state.
const modeButtons=[...document.querySelectorAll('[data-mode]')];
for(const button of modeButtons)button.addEventListener('click',()=>{mode=modes.indexOf(button.dataset.mode);if(!windowTarget){modeButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));document.querySelector('#current-mode').textContent=button.textContent;}schedule();});
const rampButtons=[...document.querySelectorAll('[data-ramp]')];
for(const button of rampButtons)button.addEventListener('click',()=>{shortSideRamps=button.dataset.ramp==='short'?1:0;if(!windowTarget)rampButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));schedule();});
copiesControl?.addEventListener('input',()=>{document.querySelector('#depth-copies-value').value=copiesControl.value;updateLayerControls();schedule();});
updateLayerControls();
blockControl?.addEventListener('input',()=>{document.querySelector('#block-count-value').value=blockControl.value;schedule();});
for(const input of [bg,alpha,...layerControls].filter(Boolean))input.addEventListener('input',()=>{document.querySelector('#opacity-value').value=`${alpha.value}%`;schedule();});
if(!windowTarget)for(const button of document.querySelectorAll('[data-jump]'))button.addEventListener('click',()=>scrollTo(0,Math.max(0,document.documentElement.scrollHeight-innerHeight)*Number(button.dataset.jump)));
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);document.addEventListener('visibilitychange',()=>{if(document.hidden&&pending){cancelAnimationFrame(pending);pending=0;}else schedule();});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(pending)cancelAnimationFrame(pending);pending=0;});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
schedule();
