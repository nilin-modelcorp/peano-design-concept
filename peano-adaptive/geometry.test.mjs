import test from 'node:test';
import assert from 'node:assert/strict';
import {MODES,morphCurve,subdivisionLayers} from './geometry.mjs';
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
