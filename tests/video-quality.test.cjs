const {test}=require('node:test');const assert=require('node:assert/strict');
const {videoDimensions}=require('../src/video-quality.cjs');const {preferences}=require('../src/preferences.cjs');
test('la resolución conserva la proporción, limita el tamaño y no amplía imágenes pequeñas',()=>{
 assert.deepEqual(videoDimensions(3840,2160,'1080'),{width:1920,height:1080});assert.deepEqual(videoDimensions(3840,2160,'720'),{width:1280,height:720});assert.deepEqual(videoDimensions(1280,720,'2160'),{width:1280,height:720});assert.deepEqual(videoDimensions(1080,1920,'1080'),{width:606,height:1080});assert.throws(()=>videoDimensions(0,0));
 for(const frameRate of [24,30,60])assert.equal(preferences({frameRate}).frameRate,frameRate);for(const videoResolution of ['native','720','1080','1440','2160'])assert.equal(preferences({videoResolution}).videoResolution,videoResolution);assert.throws(()=>preferences({videoResolution:'unbounded'}));assert.throws(()=>preferences({frameRate:999}));
});
