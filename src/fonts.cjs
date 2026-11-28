const {replaceFile}=require('./files.cjs');
const fs=require('node:fs/promises');
const path=require('node:path');
const{randomUUID,createHash}=require('node:crypto');
const EXTENSIONS=new Set(['.ttf','.otf','.woff','.woff2']);
const SIGNATURES=new Set(['00010000','74727565','74797031','4f54544f','774f4646','774f4632']);
class FontLibrary{
 constructor(root){this.root=path.join(root,'fonts');this.manifest=path.join(this.root,'fonts.json');this.items=[];}
 async load(){await fs.mkdir(this.root,{recursive:true});try{const saved=JSON.parse(await fs.readFile(this.manifest,'utf8'));this.items=Array.isArray(saved)?saved.filter(item=>/^[a-f\d-]{36}$/.test(item.id)&&item.family==='SharkFont_'+item.id.replaceAll('-','')&&EXTENSIONS.has(item.extension)&&typeof item.name==='string'):[];}catch(e){if(e.code!=='ENOENT')throw new Error('No se ha podido leer la biblioteca de fuentes.');}}
 async save(){await fs.writeFile(this.manifest+'.tmp',JSON.stringify(this.items));await replaceFile(this.manifest+'.tmp',this.manifest);}
 get(id){const item=this.items.find(item=>item.id===id);return item?{...item,path:path.join(this.root,item.id+item.extension)}:null;}
 async importFiles(files){const added=[],before=[...this.items];if(!Array.isArray(files)||files.length>20)throw new Error('Importa un máximo de 20 fuentes a la vez.');
  try{
  for(const file of files){const extension=path.extname(file).toLowerCase();if(!EXTENSIONS.has(extension))throw new Error('Usa fuentes TTF, OTF, WOFF o WOFF2.');const info=await fs.stat(file);if(!info.isFile()||info.size<12||info.size>20*1024*1024)throw new Error('Cada fuente debe ocupar menos de 20 MB.');const data=await fs.readFile(file);if(!SIGNATURES.has(data.subarray(0,4).toString('hex')))throw new Error('El archivo no contiene una fuente reconocible.');const hash=createHash('sha256').update(data).digest('hex');const previous=this.items.find(item=>item.hash===hash);if(previous){added.push(previous);continue;}const id=randomUUID(),item={id,family:'SharkFont_'+id.replaceAll('-',''),name:path.basename(file,extension).slice(0,100),extension,hash,size:data.length};await fs.writeFile(path.join(this.root,id+extension),data);this.items.push(item);added.push(item);}
  await this.save();return added.map(({hash,...item})=>item);
  }catch(error){const created=this.items.filter(item=>!before.some(previous=>previous.id===item.id));this.items=before;await Promise.all(created.map(item=>fs.rm(path.join(this.root,item.id+item.extension),{force:true})));throw error;}
 }
 async remove(id){const item=this.get(id);if(!item)return;this.items=this.items.filter(item=>item.id!==id);await this.save();await fs.rm(item.path,{force:true});}
 snapshot(){return this.items.map(({hash,...item})=>({...item,url:`shark://app/user-fonts/${item.id}`}));}
}
module.exports={FontLibrary};
