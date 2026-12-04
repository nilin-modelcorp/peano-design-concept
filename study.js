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
// The Peano L-system uses nine self-similar copies per iteration.
function peanoPoints(depth) {
  let word = 'X';
  const rules = {X:'XFYFX+F+YFXFY-F-XFYFX',Y:'YFXFY-F-XFYFX+F+YFXFY'};
  for (let i=0;i<depth;i++) word = [...word].map(c=>rules[c] || c).join('');
  let x=0,y=0,d=0;
  const points=[[x,y]], directions=[[0,1],[1,0],[0,-1],[-1,0]];
  for (const c of word) {
    if(c==='F'){x+=directions[d][0];y+=directions[d][1];points.push([x,y]);}
    if(c==='+') d=(d+1)%4;
    if(c==='-') d=(d+3)%4;
  }
  return points;
}
function render() {
  animations.forEach(a=>a.cancel()); animations=[];
  svg.replaceChildren();
  const depth=Number(slider.value);
  output.value=depth;
  document.querySelector('#art-order').textContent=`${isPeano?'ORDER':'ITERATION'} ${depth}`;
  if(isPeano){
    const points=peanoPoints(depth);
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const minX=Math.min(...xs),minY=Math.min(...ys);
    const scale=820/(3**depth-1);
    const path=element('path',{d:points.map(([x,y],i)=>`${i?'L':'M'}${40+(x-minX)*scale},${40+(y-minY)*scale}`).join(' ')});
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
