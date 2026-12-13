// Color presets shared by both studies. Light is the Peano look, Dark the
// Cantor look. Colors are named by role, because the roles swap between
// pages: the Peano curve traces Cantor's open (non-filled) space, and the
// Peano background plays Cantor's filled blocks.
//   open:   Peano curve,      Cantor background
//   filled: Peano background, Cantor pattern
// A preset sets the page's own controls and fires their input events, so
// each page updates exactly as if the user had changed them.
export const PRESETS={
  // Light Peano draws on white instead of #d9d9d9 (as the website does), so
  // no gray shows between the curve's lines. Cantor keeps the filled colors.
  light:{open:'#ffffff',filled:'#d9d9d9',peanoBackground:'#ffffff',text:'#15181d'},
  // Dark Peano draws on navy, the open color, not olive #5b594a, so no olive
  // band shows between the lines in the frames (as the website does).
  dark:{open:'#000114',filled:'#5b594a',peanoBackground:'#000114',text:'#eef1f6'},
};
const peano=Boolean(document.querySelector('#curve-color-1'));
const STORAGE_KEY='pattern-color-preset';
const controls={
  background:document.querySelector('#background-color'),
  // Peano colors its curve from the palette; Cantor and Peano's Solid color use #line-color.
  // Cantor's layer colors all take the preset's pattern color.
  patterns:[document.querySelector('#curve-color-1'),document.querySelector('#line-color'),...document.querySelectorAll('[data-layer-color] input')].filter((input,i,all)=>input&&all.indexOf(input)===i),
  text:document.querySelector('#text-color'),
};
const buttons=[...document.querySelectorAll('[data-preset]')];

function set(input,value){
  if(!input||input.value===String(value))return;
  input.value=value;
  input.dispatchEvent(new Event('input',{bubbles:true}));
}
// The preset's colors as this page's background and pattern colors.
function pageColors(preset){
  return peano?{background:preset.peanoBackground??preset.filled,pattern:preset.open}:{background:preset.open,pattern:preset.filled};
}
function apply(name){
  const preset=PRESETS[name];
  if(!preset)return;
  const colors=pageColors(preset);
  // Colors only: color pairs, opacity and every other setting stay as they are.
  set(controls.background,colors.background);
  for(const input of controls.patterns)set(input,colors.pattern);
  set(controls.text,preset.text);
  markActive();
}
// A preset button stays pressed only while the controls still match it.
function markActive(){
  const active=Object.entries(PRESETS).find(([,p])=>controls.background.value===pageColors(p).background&&controls.patterns[0].value===pageColors(p).pattern&&controls.text.value===p.text)?.[0];
  for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.preset===active));
}
for(const button of buttons)button.addEventListener('click',()=>{
  apply(button.dataset.preset);
  try{localStorage.setItem(STORAGE_KEY,button.dataset.preset);}catch{}
});
for(const input of [controls.background,...controls.patterns,controls.text])input?.addEventListener('input',markActive);

// The settings panel is hidden; only the Light/Dark toggle shows. A theme
// picked there carries over between pages; until one is picked, the page
// follows the system's light or dark setting, live.
const scheme=matchMedia('(prefers-color-scheme: light)');
const followSystem=()=>{
  let saved=null;
  try{saved=localStorage.getItem(STORAGE_KEY);}catch{}
  apply(PRESETS[saved]?saved:scheme.matches?'light':'dark');
};
scheme.addEventListener('change',followSystem);
followSystem();
