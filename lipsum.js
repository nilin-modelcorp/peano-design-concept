import {brandingSection} from './branding.js?v=17';
// Placeholder article shared by both studies. It scrolls at normal speed
// above the pattern; deterministic, so every load reads the same.
const words='lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
let seed=7;
function random(){seed=(seed*16807)%2147483647;return seed/2147483647;}
function pick(){return words[Math.floor(random()*words.length)];}
function sentence(){
  const n=7+Math.floor(random()*11),out=[];
  for(let i=0;i<n;i++)out.push(pick());
  if(n>10)out[Math.floor(n/2)]+=',';
  const text=out.join(' ');
  return text[0].toUpperCase()+text.slice(1)+'.';
}
function paragraph(){return Array.from({length:4+Math.floor(random()*4)},sentence).join(' ');}
function title(){const t=Array.from({length:2+Math.floor(random()*3)},pick).join(' ');return t[0].toUpperCase()+t.slice(1);}

const article=document.createElement('main');
article.className='lipsum';
// Branding comes first, above the placeholder text.
article.append(brandingSection());
const heading=document.createElement('h1');heading.textContent='Lorem ipsum dolor sit amet';article.append(heading);
for(let section=0;section<9;section++){
  if(section){const h=document.createElement('h2');h.textContent=title();article.append(h);}
  for(let i=0;i<4;i++){const p=document.createElement('p');p.textContent=paragraph();article.append(p);}
}
document.body.append(article);

// The fade mask is one viewport tall; keep it fixed to the window as the
// article scrolls, so text fades across the top and bottom frames.
function updateMask(){article.style.setProperty('--mask-offset',`${scrollY-article.offsetTop}px`);}
addEventListener('scroll',updateMask,{passive:true});
addEventListener('resize',updateMask);
updateMask();

// Text color comes from the page's Text control (set by the color presets).
const textControl=document.querySelector('#text-color');
function updateTextColor(){article.style.setProperty('--text',textControl.value);}
textControl?.addEventListener('input',updateTextColor);
if(textControl)updateTextColor();
