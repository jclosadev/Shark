const {test}=require('node:test');const assert=require('node:assert/strict');
const {launcherAnchor,launcherLayout}=require('../src/launcher-layout.cjs');const {preferences}=require('../src/preferences.cjs');
test('ampliar y plegar la aleta conserva su ancla y deja todo el menú dentro de la pantalla',()=>{
 const area={x:0,y:0,width:1920,height:1080};
 for(const scale of [1,1.25,1.5,1.75,2])for(const x of [30,1800]){
  const anchor={x,y:450},expanded=launcherLayout(anchor,area,{scale,expanded:true}),bounds=expanded.bounds;
  assert.equal(expanded.scale,scale);assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=1920&&bounds.y+bounds.height<=1080);assert.deepEqual(launcherAnchor(bounds,true,expanded.left,scale),{x:Math.min(x,1920-80*scale),y:450});
  const collapsed=launcherLayout(launcherAnchor(bounds,true,expanded.left,scale),area,{scale,recording:true});assert.equal(collapsed.bounds.width,Math.round(168*scale));assert.equal(collapsed.bounds.x,Math.min(x,1920-collapsed.bounds.width));assert.equal(preferences({launcherScale:scale}).launcherScale,scale);
 }
 assert.throws(()=>preferences({launcherScale:5}));const small=launcherLayout({x:10,y:20},{x:0,y:0,width:500,height:400},{scale:2,expanded:true});assert.ok(small.bounds.width<=500&&small.bounds.height<=400);assert.ok(small.scale<2);
});
