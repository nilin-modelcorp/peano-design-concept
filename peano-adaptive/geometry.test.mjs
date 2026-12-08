import test from 'node:test';
import assert from 'node:assert/strict';
import {MODES,morphCurve,subdivisionLayers,density} from './geometry.mjs';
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
  const a=morphCurve('center',width,height,{...viewport,morphLevel:1.99999});
  const b=morphCurve('center',width,height,{...viewport,morphLevel:2.00001});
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
  for(const [w,h] of [[1440,900],[600,1200]])for(const shortSide of [false,true])for(const mode of MODES){
    const box=denseInterior(mode,w,h,shortSide);
    for(let i=1;i<40;i++)for(let j=1;j<40;j++){
      const x=i/40,y=j/40,inside=!!box&&x>=box.x0&&x<=box.x1&&y>=box.y0&&y<=box.y1;
      assert.equal(inside,density(mode,x,y,w,h,shortSide)>=1-1e-12,`${mode} ${w}x${h} ${shortSide} ${x},${y}`);
    }
  }
});
