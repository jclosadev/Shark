const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {FontLibrary}=require('../src/fonts.cjs');
const {AnnotationBoard,registerFonts}=require('../src/annotations.cjs');
test('fuentes importadas: copia propia, deduplicación, persistencia y eliminación',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'shark-font-test-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const lib=new FontLibrary(root);await lib.load();const original=path.resolve('assets/fonts/Manrope.ttf');
 const [font]=await lib.importFiles([original,original]);assert.equal(lib.snapshot().length,1);assert.ok((await fs.stat(lib.get(font.id).path)).size>1000);assert.equal(lib.snapshot()[0].path,undefined);assert.equal(lib.snapshot()[0].hash,undefined);
 const again=new FontLibrary(root);await again.load();assert.equal(again.snapshot()[0].family,font.family);registerFonts(again.snapshot());const board=new AnnotationBoard();board.configure({textFont:font.family});assert.equal(board.state.textFont,font.family);registerFonts([]);assert.throws(()=>board.configure({textFont:font.family}));
 await again.remove(font.id);assert.equal(again.snapshot().length,0);await assert.rejects(fs.stat(lib.get(font.id).path));assert.ok((await fs.stat(original)).size>1000);
});
test('rechaza archivos que no son fuentes y limita importaciones',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'shark-font-test-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));const lib=new FontLibrary(root);await lib.load();
 const invalid=path.join(root,'invalid.ttf');await fs.writeFile(invalid,'this is not a font file');await assert.rejects(lib.importFiles([invalid]),/reconocible/);await assert.rejects(lib.importFiles(['file.exe']),/TTF/);await assert.rejects(lib.importFiles(Array(21).fill(invalid)),/20 fuentes/);await assert.rejects(lib.importFiles([path.resolve('assets/fonts/Manrope.ttf'),invalid]),/reconocible/);assert.equal(lib.snapshot().length,0);assert.equal((await fs.readdir(lib.root)).length,0);
});
