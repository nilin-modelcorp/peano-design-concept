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
function peanoFigure(){
  const figure=svg('0 0 27 27','Peano curve filling a square');
  const curve=document.createElementNS(SVG,'polyline');
  curve.setAttribute('points',peanoPoints(3).map(p=>p.join(',')).join(' '));
  curve.setAttribute('class','brand-curve');
  figure.append(curve);
  return figure;
}
// 2D Cantor set (Cantor dust): keep the four corner squares of each 3×3
// split, four levels deep.
function cantorFigure(){
  const figure=svg('0 0 1 1','Two-dimensional Cantor set in a square');
  (function split(x,y,size,depth){
    if(!depth){
      const square=document.createElementNS(SVG,'rect');
      for(const [k,v] of Object.entries({x,y,width:size,height:size}))square.setAttribute(k,v);
      figure.append(square);return;
    }
    const third=size/3;
    for(const dx of [0,2])for(const dy of [0,2])split(x+dx*third,y+dy*third,third,depth-1);
  })(0,0,1,4);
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
    motif(peanoFigure(),'Peano','Cover more ground','The Peano curve covers an n-dimensional space in finite time.'),
    motif(cantorFigure(),'Cantor','Lightweight performance','The Cantor set has uncountably many points, but its volume is 0.'),
  );
  return section;
}
