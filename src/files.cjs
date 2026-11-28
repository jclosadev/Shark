const fs=require('node:fs/promises');
// Windows can briefly lock an existing file while antivirus/indexing reads it.
// Keep the previous file intact and retry the atomic rename, never unlink it.
async function replaceFile(source,target,rename=fs.rename,pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 const delays=[25,75,150,300,600];
 for(let attempt=0;;attempt++){
  try{return await rename(source,target);}catch(error){if(!['EPERM','EACCES','EBUSY'].includes(error.code)||attempt===delays.length)throw error;await pause(delays[attempt]);}
 }
}
module.exports={replaceFile};
