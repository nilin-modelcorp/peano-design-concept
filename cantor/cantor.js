const host=document.querySelector('#cantor');
const levels=document.querySelector('#levels');
const spacing=document.querySelector('#spacing');
const ns='http://www.w3.org/2000/svg';
function render(){
  const depth=Number(levels.value),pitch=Number(spacing.value);
  document.querySelector('#levels-value').value=depth;
  document.querySelector('#spacing-value').value=`${pitch} px`;
  const fragment=document.createDocumentFragment();
  let intervals=[[0,1]];
  for(let n=0;n<=depth;n++){
    const row=document.createElement('section');row.className='cantor-row';row.style.height=`${pitch}px`;
    const label=document.createElement('span');label.textContent=n;label.setAttribute('aria-hidden','true');
    const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 1 1');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('role','img');svg.setAttribute('aria-label',`Subdivision ${n}: ${2**n} intervals`);
    for(const [start,end] of intervals){
      const rect=document.createElementNS(ns,'rect');rect.setAttribute('x',start);rect.setAttribute('y',0);rect.setAttribute('width',end-start);rect.setAttribute('height',1);svg.append(rect);
    }
    row.append(label,svg);fragment.append(row);
    intervals=intervals.flatMap(([a,b])=>[[a,a+(b-a)/3],[b-(b-a)/3,b]]);
  }
  host.replaceChildren(fragment);
}
levels.addEventListener('input',render);spacing.addEventListener('input',render);render();
