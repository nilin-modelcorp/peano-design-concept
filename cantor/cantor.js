const host=document.querySelector('#cantor');
const levels=document.querySelector('#levels');
const ns='http://www.w3.org/2000/svg';
function node(tag,attributes){
  const element=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attributes))element.setAttribute(key,value);
  return element;
}
function render(){
  const depth=Number(levels.value);
  document.querySelector('#levels-value').value=depth;
  const fragment=document.createDocumentFragment();
  let intervals=[[0,1]];
  for(let n=0;n<depth;n++){
    const row=document.createElement('section');row.className='cantor-row';
    const label=document.createElement('span');label.textContent=n;label.setAttribute('aria-hidden','true');
    const svg=node('svg',{viewBox:'0 0 1 1',preserveAspectRatio:'none',role:'img','aria-label':`Subdivision ${n} fading into subdivision ${n+1}`});
    const defs=node('defs',{});
    const gradient=node('linearGradient',{id:`level-fade-${n}`,x1:0,y1:0,x2:0,y2:1,gradientUnits:'userSpaceOnUse'});
    gradient.append(node('stop',{offset:0,'stop-color':'#d9f18b','stop-opacity':1}),node('stop',{offset:1,'stop-color':'#d9f18b','stop-opacity':0}));
    defs.append(gradient);svg.append(defs);
    const next=[];
    for(const [start,end] of intervals){
      const third=(end-start)/3;
      // Only the removed middle third fades; the next level stays opaque.
      svg.append(node('rect',{x:start+third,y:0,width:third,height:1,fill:`url(#level-fade-${n})`}));
      for(const [a,b] of [[start,start+third],[end-third,end]]){
        svg.append(node('rect',{x:a,y:0,width:b-a,height:1,fill:'#d9f18b'}));
        next.push([a,b]);
      }
    }
    row.append(label,svg);fragment.append(row);intervals=next;
  }
  host.replaceChildren(fragment);
}
levels.addEventListener('input',render);render();
