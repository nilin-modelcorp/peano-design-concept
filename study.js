const svg = document.querySelector('#art');
const slider = document.querySelector('#depth');
const output = document.querySelector('#depth-value');
const isPeano = document.body.dataset.study === 'peano';
const ns = 'http://www.w3.org/2000/svg';
let animations = [];
function element(tag, attrs) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
// Generalized Hilbert (Gilbert) traversal, adapted from Jakub Červený.
// BSD-2-Clause; see GILBERT-LICENSE.txt and https://github.com/jakubcerveny/gilbert.
function rectanglePoints(width, height) {
  const result = [];
  function visit(x,y,ax,ay,bx,by) {
    const w=Math.abs(ax+ay), h=Math.abs(bx+by);
    const dx=Math.sign(ax),dy=Math.sign(ay),ex=Math.sign(bx),ey=Math.sign(by);
    if(h===1){for(let i=0;i<w;i++)result.push([x+i*dx,y+i*dy]);return;}
    if(w===1){for(let i=0;i<h;i++)result.push([x+i*ex,y+i*ey]);return;}
    let a=Math.floor(ax/2),b=Math.floor(ay/2),c=Math.floor(bx/2),d=Math.floor(by/2);
    if(2*w>3*h){
      if(Math.abs(a+b)%2 && w>2){a+=dx;b+=dy;}
      visit(x,y,a,b,bx,by);
      visit(x+a,y+b,ax-a,ay-b,bx,by);
    }else{
      if(Math.abs(c+d)%2 && h>2){c+=ex;d+=ey;}
      visit(x,y,c,d,a,b);
      visit(x+c,y+d,ax,ay,bx-c,by-d);
      visit(x+ax-dx+c-ex,y+ay-dy+d-ey,-c,-d,-(ax-a),-(ay-b));
    }
  }
  if(width>=height)visit(0,0,width,0,0,height);
  else visit(0,0,0,height,width,0);
  return result;
}
function render() {
  animations.forEach(a=>a.cancel()); animations=[];
  svg.replaceChildren();
  const depth=Number(slider.value);
  output.value=depth;
  document.querySelector('#art-order').textContent=`${isPeano?'ORDER':'ITERATION'} ${depth}`;
  if(isPeano){
    const width=2**(depth+2),height=width*3-4;
    const points=rectanglePoints(width,height);
    const scale=Math.min(340/(width-1),1040/(height-1));
    const left=(400-(width-1)*scale)/2,top=(1100-(height-1)*scale)/2;
    const path=element('path',{d:points.map(([x,y],i)=>`${i?'L':'M'}${left+x*scale},${top+y*scale}`).join(' ')});
    svg.append(path);
    document.querySelector('#count').textContent=points.length.toLocaleString();
  }else{
    let segments=[[0,1]];
    for(let level=0;level<=depth;level++){
      const group=element('g',{class:level===depth?'last':'', 'data-level':level});
      const y=30+level*560/depth;
      const label=element('text',{x:0,y:y+20});label.textContent=level;group.append(label);
      for(const [start,end] of segments)group.append(element('rect',{x:50+start*1140,y,width:(end-start)*1140,height:28}));
      svg.append(group);
      segments=segments.flatMap(([a,b])=>[[a,a+(b-a)/3],[b-(b-a)/3,b]]);
    }
    document.querySelector('#count').textContent=2**depth;
  }
}
slider.addEventListener('input',render);
document.querySelector('#trace').addEventListener('click',()=>{
  render();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  if(isPeano){
    const path=svg.querySelector('path'),length=path.getTotalLength();
    animations.push(path.animate([{strokeDasharray:`${length}`,strokeDashoffset:length},{strokeDasharray:`${length}`,strokeDashoffset:0}],{duration:3500,easing:'ease-in-out'}));
  }else{
    svg.querySelectorAll('g').forEach((g,i)=>animations.push(g.animate([{opacity:0},{opacity:1}],{duration:500,delay:i*180,fill:'backwards'})));
  }
});
render();
