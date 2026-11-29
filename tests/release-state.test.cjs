const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {ReleaseState}=require('../src/release-state.cjs');
test('las novedades sobreviven al reinicio y solo se consumen al cerrar la bienvenida',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'shark-release-'));
 try{const state=new ReleaseState(root);await state.load();assert.equal(state.shouldShow('0.10.0',false),false);await state.prepare({nextVersion:'0.10.0',releaseNotes:'Notas de GitHub'});
 const restarted=new ReleaseState(root);await restarted.load();assert.equal(restarted.shouldShow('0.10.0',true),true);assert.equal(restarted.news('0.10.0','local').notes,'Notas de GitHub');assert.equal(restarted.news('0.11.0','local').notes,'local');await restarted.seen('0.10.0');const seen=new ReleaseState(root);await seen.load();assert.equal(seen.shouldShow('0.10.0',true),false);assert.equal(seen.shouldShow('0.11.0',true),true);assert.equal(seen.value.pending,null);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
