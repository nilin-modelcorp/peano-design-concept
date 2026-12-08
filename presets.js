// Color presets shared by both studies. Light is the Peano look, Dark the
// Cantor look. Colors are named by role, because the roles swap between
// pages: the Peano curve traces Cantor's open (non-filled) space, and the
// Peano background plays Cantor's filled blocks.
//   open:   Peano curve,      Cantor background
//   filled: Peano background, Cantor pattern
// A preset sets the page's own controls and fires their input events, so
// each page updates exactly as if the user had changed them.
export const PRESETS={
  light:{open:'#ffffff',filled:'#ebe5ff',opacity:100,text:'#15181d'},
  dark:{open:'#000231',filled:'#5d0ef5',opacity:50,text:'#eef1f6'},
};
const peano=Boolean(document.querySelector('#curve-color-1'));
const STORAGE_KEY='pattern-color-preset';
const controls={
  background:document.querySelector('#background-color'),
  // Peano colors its curve from the palette; Cantor and Peano's Solid color use #line-color.
  patterns:[document.querySelector('#curve-color-1'),document.querySelector('#line-color')].filter(Boolean),
  opacity:document.querySelector('#line-opacity'),
  text:document.querySelector('#text-color'),
  colorCount:document.querySelector('#color-count'),
};
const buttons=[...document.querySelectorAll('[data-preset]')];

function set(input,value){
  if(!input||input.value===String(value))return;
  input.value=value;
  input.dispatchEvent(new Event('input',{bubbles:true}));
}
// The preset's colors as this page's background and pattern colors.
function pageColors(preset){
  return peano?{background:preset.filled,pattern:preset.open}:{background:preset.open,pattern:preset.filled};
}
function apply(name){
  const preset=PRESETS[name];
  if(!preset)return;
  const colors=pageColors(preset);
  set(controls.colorCount,1);
  set(controls.background,colors.background);
  for(const input of controls.patterns)set(input,colors.pattern);
  set(controls.opacity,preset.opacity);
  set(controls.text,preset.text);
  markActive();
}
// A preset button stays pressed only while the controls still match it.
function markActive(){
  const active=Object.entries(PRESETS).find(([,p])=>controls.background.value===pageColors(p).background&&controls.patterns[0].value===pageColors(p).pattern&&Number(controls.opacity.value)===p.opacity&&controls.text.value===p.text&&(!controls.colorCount||controls.colorCount.value==='1'))?.[0];
  for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.preset===active));
}
for(const button of buttons)button.addEventListener('click',()=>{
  apply(button.dataset.preset);
  try{localStorage.setItem(STORAGE_KEY,button.dataset.preset);}catch{}
});
for(const input of [controls.background,...controls.patterns,controls.opacity,controls.text,controls.colorCount])input?.addEventListener('input',markActive);

// A preset picked on either page carries over; otherwise each page keeps its default.
let saved=null;
try{saved=localStorage.getItem(STORAGE_KEY);}catch{}
if(saved)apply(saved);else markActive();
