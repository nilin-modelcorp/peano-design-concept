const canvas=document.querySelector('#cantor-canvas');
const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
if(!gl)throw new Error('This visualization requires WebGL.');
const vertex=`attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}`;
const fragment=`precision highp float;
#define WAVE_LENGTH 1.
#define WAVE_LAYER_PHASE .382
uniform vec2 resolution;
uniform float pixelRatio,scrollOffset,opacity,blocks,middleFade,wavePhase,waveMax;
uniform vec3 background,inks[8];
uniform int mode,shortSideRamps,copies;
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
float cantorMask(vec2 p,float depth,float cellPixels){
 float aa=.7/cellPixels;
 vec2 bounds=smoothstep(vec2(-aa),vec2(aa),p)*(1.-smoothstep(vec2(1.-aa),vec2(1.+aa),p));
 if(bounds.x*bounds.y<=0.)return 0.;
 vec2 coverage=bounds;
 p=clamp(p,0.,1.);
 float gap=1./(5.*blocks-1.);
 for(int i=0;i<10;i++){
   float amount=clamp(depth-float(i),0.,1.);
   if(amount<=0.)break;
   // Keep a 4:1 block-to-gap ratio at every integer depth.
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
 float gap=1./(5.*blocks-1.);
 float scroll=scrollOffset*pixelRatio/resolution.x;
 float baseDepth=1.+4.*density(screen);
 // Fineness wave: blocks shrink by 1/side per depth step, so multiplying
 // fineness by f adds log(f)/log(1/side) depth. f runs 1 → waveMax → 1 and
 // travels along x over time. It is geometric (exp of a cosine), so log f,
 // and with it the added depth, is a plain sine: the fine and coarse halves
 // are equally wide at any peak.
 float side0=(1.-(blocks-1.)*gap)/blocks;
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
   vec2 plane=vec2(projected.x,projected.y*resolution.y/resolution.x+scroll);
   vec2 source=mod(plane+gap*.5,vec2(1.+gap))-gap*.5;
   // Each layer's wave runs along its own plane, so it shrinks with the
   // layer (smaller wavelength behind), and is offset in phase by
   // WAVE_LAYER_PHASE per layer so the layers' waves don't line up.
   float rise=.5-.5*cos(6.2831853*(plane.x/WAVE_LENGTH-wavePhase+WAVE_LAYER_PHASE*float(layer)));
   float depth=min(baseDepth+log(waveMax)*rise/log(1./side0),10.);
   float coverage=cantorMask(source,depth,resolution.x*scale);
   float brightness=(layer==0?1.:.5)/(1.+.28*float(layer));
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
 gl_FragColor=vec4(mix(background,ink,mask*opacity*(1.-middleFade*middle)),1.);
}`;
function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
const program=gl.createProgram();const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);
gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);
const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
const uniforms=Object.fromEntries(['resolution','pixelRatio','scrollOffset','opacity','background','inks','mode','blocks','shortSideRamps','copies','middleFade','wavePhase','waveMax'].map(name=>[name,gl.getUniformLocation(program,name)]));
const modes=['bottom','top','height-middle','top-bottom','width-middle','left-right','center','edges'];
let mode=2,shortSideRamps=1,pending=0;
const WAVE_PERIOD=4000;
// Wave peak: the fineness multiplier at the wave's crest (its trough is 1×).
const wavePeakControl=document.querySelector('#wave-peak');
wavePeakControl.addEventListener('input',()=>{document.querySelector('#wave-peak-value').value=`${wavePeakControl.value}×`;});
const middleFadeControl=document.querySelector('#middle-fade');
middleFadeControl.addEventListener('input',()=>{document.querySelector('#middle-fade-value').value=`${middleFadeControl.value}%`;schedule();});
const copiesControl=document.querySelector('#depth-copies');
// The page scrolls at normal speed; the pattern follows at this fraction.
const speedControl=document.querySelector('#pattern-speed');
speedControl.addEventListener('input',()=>{document.querySelector('#pattern-speed-value').value=`${Number(speedControl.value).toFixed(2)}×`;schedule();});
const blockControl=document.querySelector('#block-count');
const bg=document.querySelector('#background-color'),alpha=document.querySelector('#line-opacity');
// Layer colors: #line-color is layer 1 (front); the rest follow, one per depth copy.
const layerControls=[...document.querySelectorAll('[data-layer-color] input')];
function updateLayerControls(){layerControls.forEach((control,i)=>control.parentElement.hidden=i>=Number(copiesControl.value));}
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
function draw(){
 pending=0;const ratio=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
 const width=Math.round(w*ratio),height=Math.round(h*ratio);
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);}
 // Frame size for the text column (lipsum.js): quarter-length ramps.
 const reference=shortSideRamps?Math.min(w,h):null,root=document.documentElement.style;
 // Height modes (0–3) vary only vertically: the text keeps its own side margin.
 root.setProperty('--frame-x',`${mode<4?0:.25*(reference??w)}px`);root.setProperty('--frame-y',`${.25*(reference??h)}px`);root.setProperty('--view-h',`${h}px`);
 gl.uniform2f(uniforms.resolution,width,height);gl.uniform1f(uniforms.pixelRatio,ratio);gl.uniform1f(uniforms.scrollOffset,scrollY*Number(speedControl.value));
 gl.uniform1i(uniforms.copies,Number(copiesControl.value));
 gl.uniform1f(uniforms.blocks,Number(blockControl.value));
 gl.uniform1f(uniforms.middleFade,Number(middleFadeControl.value)/100);
 gl.uniform1f(uniforms.opacity,Number(alpha.value)/100);gl.uniform3fv(uniforms.background,rgb(bg.value));gl.uniform3fv(uniforms.inks,layerControls.flatMap(control=>rgb(control.value)));
 // The fineness wave moves one wavelength every WAVE_PERIOD ms, so the
 // pattern redraws every frame while the page is visible.
 gl.uniform1f(uniforms.wavePhase,performance.now()/WAVE_PERIOD%1);
 gl.uniform1f(uniforms.waveMax,Number(wavePeakControl.value));
 gl.uniform1i(uniforms.shortSideRamps,shortSideRamps);gl.uniform1i(uniforms.mode,mode);gl.drawArrays(gl.TRIANGLES,0,6);
 schedule();
}
function schedule(){if(!pending&&!document.hidden)pending=requestAnimationFrame(draw);}
const modeButtons=[...document.querySelectorAll('[data-mode]')];
for(const button of modeButtons)button.addEventListener('click',()=>{mode=modes.indexOf(button.dataset.mode);modeButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));document.querySelector('#current-mode').textContent=button.textContent;schedule();});
const rampButtons=[...document.querySelectorAll('[data-ramp]')];
for(const button of rampButtons)button.addEventListener('click',()=>{shortSideRamps=button.dataset.ramp==='short'?1:0;rampButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));schedule();});
copiesControl.addEventListener('input',()=>{document.querySelector('#depth-copies-value').value=copiesControl.value;updateLayerControls();schedule();});
updateLayerControls();
blockControl.addEventListener('input',()=>{document.querySelector('#block-count-value').value=blockControl.value;schedule();});
for(const input of [bg,alpha,...layerControls])input.addEventListener('input',()=>{document.querySelector('#opacity-value').value=`${alpha.value}%`;schedule();});
for(const button of document.querySelectorAll('[data-jump]'))button.addEventListener('click',()=>scrollTo(0,Math.max(0,document.documentElement.scrollHeight-innerHeight)*Number(button.dataset.jump)));
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);document.addEventListener('visibilitychange',()=>{if(document.hidden&&pending){cancelAnimationFrame(pending);pending=0;}else schedule();});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(pending)cancelAnimationFrame(pending);pending=0;});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
schedule();
