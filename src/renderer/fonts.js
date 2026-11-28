const loaded=new Map(),pending=new Map();
export async function syncFonts(fonts=[]){
 const wanted=new Set(fonts.map(font=>font.family));
 for(const[family,face]of loaded)if(!wanted.has(family)){document.fonts.delete(face);loaded.delete(family);}
 await Promise.all(fonts.map(font=>{if(loaded.has(font.family))return;if(pending.has(font.family))return pending.get(font.family);const task=(async()=>{try{const face=await new FontFace(font.family,`url("${font.url}")`).load();document.fonts.add(face);loaded.set(font.family,face);}catch{console.warn('No se ha podido cargar una fuente importada.');}finally{pending.delete(font.family);}})();pending.set(font.family,task);return task;}));
}
