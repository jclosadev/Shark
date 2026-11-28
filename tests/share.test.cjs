const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto');
const {Input,FilePathSource,WEBM,EncodedPacketSink}=require('mediabunny');
const {silentVideo,ShareService}=require('../src/share.cjs');
const {Library}=require('../src/library.cjs');
const fixture=path.resolve('tests/fixtures/with-audio.webm');
async function inspect(file){const input=new Input({source:new FilePathSource(file),formats:[WEBM]});try{const videos=await input.getVideoTracks(),audios=await input.getAudioTracks(),hash=createHash('sha256');for await(const packet of new EncodedPacketSink(videos[0]).packets())hash.update(packet.data);return {video:videos.length,audio:audios.length,payload:hash.digest('hex'),duration:await input.computeDuration()};}finally{input.dispose();}}
test('la copia para IA elimina el audio y conserva los fotogramas codificados sin recodificar',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'shark-share-'));t.after(()=>fs.rm(root,{force:true,recursive:true}));const target=path.join(root,'silent.webm');const original=await inspect(fixture);assert.equal(original.audio,1);await silentVideo(fixture,target);const result=await inspect(target);assert.equal(result.video,1);assert.equal(result.audio,0);assert.equal(result.payload,original.payload);assert.ok(Math.abs(result.duration-original.duration)<.1);assert.equal((await inspect(fixture)).audio,1);
});
test('el arrastre de grabaciones con voz exige transcripción y solo incluye vídeo sin audio y TXT',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'shark-share-'));t.after(()=>fs.rm(root,{force:true,recursive:true}));const lib=new Library(root);await lib.load();const source=path.join(lib.media,'original.webm');await fs.copyFile(fixture,source);const item=await lib.add({kind:'video',path:source,owned:true,size:(await fs.stat(source)).size,source:'Grabación',audioMode:'both',transcriptionStatus:'key-required',transcript:'',hash:'fixture'}),service=new ShareService(lib);
 const first=service.prepare(item.id),second=service.prepare(item.id);assert.equal(service.jobs.size,1);await Promise.all([first,second]);assert.deepEqual(service.files(item.id),[]);assert.equal(lib.snapshot().items[0].shareReady,false);
 item.transcript='Pon el título más grande.\nMantén el margen.';item.transcriptionStatus='done';await service.prepare(item.id);const files=service.files(item.id);assert.equal(files.length,2);assert.ok(!files.includes(source));assert.equal((await inspect(files[0])).audio,0);assert.equal((await fs.readFile(files[1],'utf8')).trim(),item.transcript);assert.equal(lib.snapshot().items[0].shareReady,true);assert.equal(JSON.stringify(lib.snapshot()).includes(root.replaceAll('\\','\\\\')),false);
 await lib.remove(item.id);assert.deepEqual(service.files(item.id),[]);assert.ok(await lib.undoDelete(item.id));assert.equal(service.files(item.id).length,2);await lib.remove(item.id);await lib.purgeDeleted(Date.now()+9000);for(const file of [source,...files])await assert.rejects(fs.access(file));
});
