const {test}=require('node:test');const assert=require('node:assert/strict');const {replaceFile}=require('../src/files.cjs');
test('guardar tolera bloqueos transitorios de Windows, conserva errores definitivos y limita los reintentos',async()=>{
 let attempts=0;const pauses=[];await replaceFile('pending','existing',async()=>{if(++attempts<3)throw Object.assign(new Error('Locked'),{code:'EPERM'});},async ms=>pauses.push(ms));assert.equal(attempts,3);assert.deepEqual(pauses,[25,75]);
 const denied=Object.assign(new Error('Denied'),{code:'EACCES'});attempts=0;await assert.rejects(replaceFile('pending','existing',async()=>{attempts++;throw denied;},async()=>{}),error=>error===denied);assert.equal(attempts,6);
 const missing=Object.assign(new Error('Missing'),{code:'ENOENT'});attempts=0;await assert.rejects(replaceFile('pending','existing',async()=>{attempts++;throw missing;},async()=>{}),error=>error===missing);assert.equal(attempts,1);
});
