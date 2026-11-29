const {test}=require('node:test');
const assert=require('node:assert/strict');
const {THEMES,paletteFor,customPalette,contrast}=require('../src/themes.cjs');
const {preferences}=require('../src/preferences.cjs');
test('los temas conservan las paletas anteriores y el fondo personalizado se valida y se restablece',()=>{
 for(const theme of THEMES)assert.equal(preferences({appearance:theme.id}).appearance,theme.id);
 for(const theme of ['nord','one-dark','github-dark','dracula'])assert.ok(THEMES.some(entry=>entry.id===theme));
 assert.equal(THEMES.filter(theme=>theme.primary).length,6);
 assert.deepEqual(preferences({customBackground:'#AbCdEf'}),{customBackground:'#abcdef'});
 for(const value of ['red','#123','url(file)',null,4])assert.throws(()=>preferences({customBackground:value}));
 assert.equal(paletteFor({customBackground:'#abcdef'},'dark').bg,'#abcdef');
 assert.equal(paletteFor({customBackground:''},'dark').bg,THEMES[0].palette.bg);
 assert.equal(paletteFor({},'light').bg,THEMES.find(theme=>theme.id==='light').palette.bg);
});
test('el texto mantiene contraste en fondos personalizados claros, oscuros y de tonos medios',()=>{
 for(let r=0;r<=255;r+=17)for(let g=0;g<=255;g+=17)for(let b=0;b<=255;b+=17){
  const bg='#'+[r,g,b].map(value=>value.toString(16).padStart(2,'0')).join(''),palette=customPalette(bg);
  for(const key of ['bg','surface','hover','sidebar'])assert.ok(contrast(palette[key],palette.ink)>=4.5,`${bg} ${key}`);
 }
});
