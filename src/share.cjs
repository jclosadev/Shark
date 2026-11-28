const {replaceFile}=require('./files.cjs');
const fs=require('node:fs/promises');
const {existsSync}=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const digest=text=>createHash('sha256').update(text||'').digest('hex');
async function silentVideo(source,target){
 const {Input,Output,FilePathSource,FilePathTarget,WEBM,WebMOutputFormat,Conversion}=require('mediabunny');
 const input=new Input({source:new FilePathSource(source),formats:[WEBM]});
 const output=new Output({format:new WebMOutputFormat(),target:new FilePathTarget(target)});
 try{
  const conversion=await Conversion.init({input,output,audio:{discard:true},copy:{mode:'forced'}});
  if(!conversion.isValid||conversion.discardedTracks.some(entry=>entry.track.type==='video'))throw new Error('No se ha podido conservar la pista de vídeo.');
  await conversion.execute();
 }catch(error){await output.cancel().catch(()=>{});throw error;}finally{input.dispose();}
}
class ShareService{
 constructor(library,changed=()=>{}){this.library=library;this.changed=changed;this.jobs=new Map();}
 current(item){const text=item.transcriptionStatus==='done'?item.transcript||'':'';return item.shareState==='ready'&&Boolean(item.shareVideoPath)&&existsSync(item.shareVideoPath)&&item.shareTranscriptHash===digest(text)&&(!text.trim()||Boolean(item.shareTranscriptPath)&&existsSync(item.shareTranscriptPath));}
 prepare(id){
  if(this.jobs.has(id))return this.jobs.get(id).then(()=>this.prepare(id));
  const item=this.library.get(id);if(!item||item.kind!=='video'||item.source!=='Grabación')return Promise.reject(new Error('Grabación no válida.'));
  if(this.current(item))return Promise.resolve();
  const task=this.build(item).finally(()=>this.jobs.delete(id));this.jobs.set(id,task);return task;
 }
 async build(item){
  const lib=this.library,video=path.join(lib.media,item.id+'-ia.webm'),temporary=video+'.part',text=path.join(lib.media,item.id+'-transcripcion.txt');
  item.shareState='preparing';item.shareError='';this.changed();
  try{
   if(!existsSync(video)){await silentVideo(item.path,temporary);await replaceFile(temporary,video);}
   if(!lib.get(item.id)){await fs.rm(video,{force:true});return;}
   item.shareVideoPath=video;
   const originalText=item.transcriptionStatus==='done'?item.transcript||'':'',transcript=originalText.trim();
   if(transcript){await fs.writeFile(text+'.tmp',transcript+'\n','utf8');await replaceFile(text+'.tmp',text);item.shareTranscriptPath=text;}
   else{delete item.shareTranscriptPath;await fs.rm(text,{force:true});}
   item.shareTranscriptHash=digest(originalText);item.shareState='ready';
   const files=[item.path,...item.audioPaths||[],item.posterPath,video,item.shareTranscriptPath].filter(Boolean);
   item.storedSize=(await Promise.all([...new Set(files)].map(file=>fs.stat(file).then(info=>info.size).catch(()=>0)))).reduce((a,b)=>a+b,0);
  }catch(error){await fs.rm(temporary,{force:true}).catch(()=>{});item.shareState='error';item.shareError='No se ha podido preparar el vídeo sin audio. Vuelve a intentarlo.';throw error;}
  finally{await lib.save();this.changed();}
 }
 files(id){
  const item=this.library.get(id);if(!item||!this.current(item))return [];
  const needsText=Boolean(item.audioPaths?.length)||Boolean(item.audioMode&&item.audioMode!=='none');
  if(needsText&&!(item.transcriptionStatus==='done'&&(!item.transcript?.trim()||item.shareTranscriptPath&&item.shareTranscriptHash===digest(item.transcript))))return [];
  const files=[item.shareVideoPath,...(item.shareTranscriptPath?[item.shareTranscriptPath]:[])];
  return files.every(file=>path.dirname(file)===this.library.media&&existsSync(file))?files:[];
 }
}
module.exports={ShareService,silentVideo};
