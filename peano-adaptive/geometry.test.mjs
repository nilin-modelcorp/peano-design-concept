import test from 'node:test';
import assert from 'node:assert/strict';
import {MODES,FINEST,morphCurve,subdivisionLayers,density} from './geometry.mjs';
const width=1024,height=16384;
test('nearby scroll frames share bounded prepared geometry',()=>{
  const a=subdivisionLayers(width,height,{top:4097,height:768});
  const b=subdivisionLayers(width,height,{top:4110,height:768});
  assert.strictEqual(a,b);
  const c=subdivisionLayers(width,height,{top:6000,height:768});
  assert.notStrictEqual(b,c);
  for(const {leaves} of c)assert.equal(leaves.reduce((area,l)=>area+(l.right-l.left)*(l.bottom-l.top),0),width*height);
});
test('morph is deterministic, finite, and viewport bounded in every mode',()=>{
  const viewport={top:4097,height:768};
  for(const mode of MODES){
    const a=morphCurve(mode,width,height,viewport);
    assert.deepEqual(a,morphCurve(mode,width,height,viewport));
    for(const p of a){if(!p)continue;assert.ok(p.every(Number.isFinite));assert.ok(p[0]>=0&&p[0]<=width);assert.ok(p[1]>=viewport.top-128&&p[1]<=viewport.top+viewport.height+128);}
  }
});
test('integer-level transitions stay continuous after caching',()=>{
  const viewport={top:4097,height:768};
  const a=morphCurve('center',width,height,{...viewport,morphLevel:3.99999});
  const b=morphCurve('center',width,height,{...viewport,morphLevel:4.00001});
  assert.equal(a.length,b.length);
  for(let i=0;i<a.length;i++){if(!a[i]){assert.equal(b[i],null);continue;}assert.ok(Math.hypot(a[i][0]-b[i][0],a[i][1]-b[i][1])<.01);}
});

test('shorter-side ramps have equal physical lengths on both axes',()=>{
  for(const [w,h] of [[800,1200],[1200,800]]){
    const distance=100;
    assert.equal(density('width-middle',distance/w,.5,w,h,true),density('height-middle',.5,distance/h,w,h,true));
    assert.equal(density('center',.5,.5,w,h,true),1);
    assert.equal(density('edges',.5,.5,w,h,true),0);
  }
  assert.equal(density('height-middle',.5,.125,800,1200,false),.5);
});

test('middle profiles plateau from one quarter to three quarters',()=>{
  for(const t of [.25,.4,.5,.6,.75]){
    assert.equal(density('width-middle',t,.5),1);
    assert.equal(density('height-middle',.5,t),1);
    assert.equal(density('center',t,t),1);
    assert.equal(density('left-right',t,.5),0);
    assert.equal(density('top-bottom',.5,t),0);
    assert.equal(density('edges',t,t),0);
  }
  assert.equal(density('width-middle',.125,.5),.5);
  assert.equal(density('width-middle',.875,.5),.5);
});
test('dense interior is exactly where density reaches one',async()=>{
  const {denseInterior}=await import('./geometry.mjs');
  for(const [w,h] of [[1440,900],[600,1200]])for(const shortSide of [false,true])for(const ramp of [0.1,0.25,0.4])for(const mode of MODES){
    const box=denseInterior(mode,w,h,shortSide,ramp);
    for(let i=1;i<40;i++)for(let j=1;j<40;j++){
      const x=i/40+.003,y=j/40+.003,inside=!!box&&x>=box.x0&&x<=box.x1&&y>=box.y0&&y<=box.y1;
      assert.equal(inside,density(mode,x,y,w,h,shortSide,ramp)>=1-1e-12,`${mode} ${w}x${h} ${shortSide} ${ramp} ${x},${y}`);
    }
  }
});
test('arbitrary curve widths stay connected with leaves no larger than the target',async()=>{
  const {buildCurve}=await import('./geometry.mjs');
  for(const w of [256,384,500,777,1000,1536,2048]){
    const curve=buildCurve('center',w,16*w,{top:4*w,height:w,level:FINEST}),{leaves}=curve;
    assert.ok(curve.points.length===3*leaves.length-2,'polyline builds, so consecutive leaves are adjacent');
    for(const l of leaves)if(l.bottom>=4*w&&l.top<=5*w)assert.ok(Math.max(l.right-l.left,l.bottom-l.top)<=8,`${w}`);
  }
});
test('a solid-fill hole coarsens only hidden cells and stays connected',async()=>{
  const {buildCurve}=await import('./geometry.mjs');
  const viewport={top:4096,height:1024,level:FINEST};
  const hole={left:200,right:800,top:4300,bottom:4900};
  const plain=buildCurve('center',width,height,viewport).leaves;
  const holedCurve=buildCurve('center',width,height,{...viewport,hole}),holed=holedCurve.leaves;
  assert.ok(holedCurve.points.length===3*holed.length-2,'polyline builds, so consecutive leaves are adjacent');
  assert.ok(plain.length-holed.length>0.9*600*600/64,"most hidden 8-unit cells are merged");
  const key=l=>[l.left,l.top,l.right,l.bottom].join();
  const plainKeys=new Set(plain.map(key));
  for(const l of holed){
    const inside=l.left>=hole.left&&l.right<=hole.right&&l.top>=hole.top&&l.bottom<=hole.bottom;
    if(!inside)assert.ok(plainKeys.has(key(l)),'visible leaves are unchanged');
  }
  const morphA=morphCurve('center',width,height,{top:4097,height:768,interior:{x0:.3,x1:.7,y0:.3,y1:.7}});
  assert.ok(morphA.length<morphCurve('center',width,height,{top:4097,height:768}).length);
});
test('level caps and offscreen collapse leave every visible point unchanged',()=>{
  for(const mode of MODES)for(const [top,shortSide,ramp] of [[4097,true,.19],[9000,false,.25],[2050,true,.4]]){
    const viewport={top,height:900,shortSide,ramp};
    const full=new Map(morphCurve(mode,width,height,viewport).filter(Boolean).map(p=>[p[2],p]));
    const capped=morphCurve(mode,width,height,{...viewport,mode}).filter(Boolean);
    assert.ok(capped.length<=full.size);
    let compared=0;
    for(const p of capped){
      if(p[1]<top||p[1]>top+viewport.height)continue;
      const q=full.get(p[2]);
      if(!q)continue;
      compared++;
      assert.ok(Math.abs(p[0]-q[0])<1e-6&&Math.abs(p[1]-q[1])<1e-6,`${mode} ${top} t=${p[2]}`);
    }
    assert.ok(compared>50,`${mode} compared ${compared}`);
  }
});
test('sparse size spread: default matches three levels, and other spreads stay connected and visible-exact',()=>{
  const viewport={top:4097,height:900,shortSide:true,ramp:.19};
  const a=morphCurve('center',width,height,{...viewport,mode:'center'});
  const b=morphCurve('center',width,height,{...viewport,mode:'center',spread:3});
  assert.deepEqual(a,b);
  for(const spread of [0,1.5,5]){
    const full=new Map(morphCurve('center',width,height,{...viewport,spread}).filter(Boolean).map(p=>[p[2],p]));
    const capped=morphCurve('center',width,height,{...viewport,spread,mode:'center'}).filter(Boolean);
    let compared=0;
    for(const p of capped){
      if(p[1]<viewport.top||p[1]>viewport.top+viewport.height)continue;
      const q=full.get(p[2]);if(!q)continue;compared++;
      assert.ok(Math.abs(p[0]-q[0])<1e-6&&Math.abs(p[1]-q[1])<1e-6,`spread ${spread}`);
    }
    assert.ok(compared>50);
  }
  const layers=subdivisionLayers(width,height,{...viewport,mode:'center',spread:5});
  for(const curve of layers)assert.equal(curve.points.length,3*curve.leaves.length-2);
});
