const {test}=require('node:test');const assert=require('node:assert/strict');
const {launcherAnchor,launcherLayout,panelLayout}=require('../src/launcher-layout.cjs');const {preferences}=require('../src/preferences.cjs');
test('ampliar y plegar la aleta conserva su ancla y deja todo el menú dentro de la pantalla',()=>{
 const area={x:0,y:0,width:1920,height:1080};
 for(const scale of [1,1.25,1.5,1.75,2])for(const x of [30,1800]){
  const anchor={x,y:450},expanded=launcherLayout(anchor,area,{scale,expanded:true}),bounds=expanded.bounds;
  assert.equal(expanded.scale,scale);assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=1920&&bounds.y+bounds.height<=1080);assert.deepEqual(launcherAnchor(bounds,true,expanded.left,scale),{x:Math.min(x,1920-80*scale),y:450});
  const collapsed=launcherLayout(launcherAnchor(bounds,true,expanded.left,scale),area,{scale,recording:true});assert.equal(collapsed.bounds.width,Math.round(168*scale));assert.equal(collapsed.bounds.x,Math.min(x,1920-collapsed.bounds.width));assert.equal(preferences({launcherScale:scale}).launcherScale,scale);
 }
 assert.throws(()=>preferences({launcherScale:5}));const small=launcherLayout({x:10,y:20},{x:0,y:0,width:500,height:400},{scale:2,expanded:true});assert.ok(small.bounds.width<=500&&small.bounds.height<=400);assert.ok(small.scale<2);
});
test('las ventanas se abren a la derecha y centradas en la aleta, con el mismo ancla al plegarla',()=>{
 const area={x:0,y:0,width:2560,height:1440};
 for(const scale of [1,1.25,1.5,1.75,2])for(const size of [{width:660,height:650},{width:980,height:710},{width:940,height:590},{width:790,height:370}]){
  const anchor={x:160,y:650},menu=launcherLayout(anchor,area,{scale,expanded:true});
  const actual=panelLayout(launcherAnchor(menu.bounds,true,menu.left,menu.scale),area,{...size,scale});
  assert.equal(actual.x,Math.round(anchor.x+96*scale));assert.ok(Math.abs(actual.y+actual.height/2-anchor.y-40*scale)<=.5);
 }
});
test('las ventanas siguen dentro del monitor al faltar espacio a la derecha y admiten monitores con coordenadas negativas',()=>{
 for(const area of [{x:0,y:0,width:1920,height:1080},{x:-1920,y:-200,width:1920,height:1080},{x:0,y:0,width:700,height:500}]){
  const anchor={x:area.x+area.width-90,y:area.y+50},bounds=panelLayout(anchor,area,{width:980,height:710,scale:1});
  assert.ok(bounds.x>=area.x&&bounds.y>=area.y&&bounds.x+bounds.width<=area.x+area.width&&bounds.y+bounds.height<=area.y+area.height);
  if(area.width>=1100)assert.ok(bounds.x+bounds.width<=anchor.x-16);
 }
});

test('el panel deja libre el contador cuando se abre durante una grabación',()=>{const bounds=panelLayout({x:100,y:500},{x:0,y:0,width:2560,height:1440},{width:980,height:710,scale:1.5,recording:true});assert.equal(bounds.x,376);assert.equal(bounds.y,205);});
