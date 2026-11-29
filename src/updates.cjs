function releaseNotes(value){
 const notes=Array.isArray(value)?value.map(entry=>entry.note||'').join('\n\n'):String(value||'');
 return notes.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<\/(?:p|li|h[1-6]|div)>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g,entity=>({'&nbsp;':' ','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"})[entity]).trim().slice(0,24000);
}
class UpdateService {
 constructor({packaged,portable,factory,changed,version,busy,beforeInstall=async()=>{},pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){Object.assign(this,{packaged,portable,factory,changed,version,busy,beforeInstall,pause});this.state={status:packaged?'unconfigured':'development',version};this.updater=null;this.repository='';}
 emit(value){this.state={...this.state,...value};this.changed?.(this.state);}
 configure(settings,fallback=''){
  const repository=settings.updateRepository||fallback;if(!this.packaged)return;
  if(!repository){this.emit({status:'unconfigured',message:'Configura el repositorio de GitHub para buscar versiones.'});return;}
  if(this.portable){this.emit({status:'portable',repository,message:'Instala la edición Setup para actualizar desde la aplicación.'});return;}
  if(!this.updater||this.repository!==repository){
   this.updater?.removeAllListeners();this.repository=repository;const [owner,repo]=repository.split('/');this.updater=this.factory({provider:'github',owner,repo});this.updater.autoInstallOnAppQuit=false;
   const info=value=>({nextVersion:value.version,releaseNotes:releaseNotes(value.releaseNotes),releaseDate:value.releaseDate||''});
   this.updater.on('checking-for-update',()=>this.emit({status:'checking',nextVersion:null,releaseNotes:'',percent:0,message:'Buscando actualizaciones…'}));
   this.updater.on('update-available',value=>this.emit({status:'available',...info(value),message:'Hay una nueva versión disponible.'}));
   this.updater.on('update-not-available',()=>this.emit({status:'current',nextVersion:null,releaseNotes:'',message:'Ya tienes la última versión.'}));
   this.updater.on('download-progress',progress=>this.emit({status:'downloading',percent:Math.max(0,Math.min(100,Number(progress.percent)||0)),transferred:progress.transferred||0,total:progress.total||0,bytesPerSecond:progress.bytesPerSecond||0,message:'Descargando actualización…'}));
   this.updater.on('update-downloaded',value=>this.emit({status:'downloaded',...info(value),releaseNotes:releaseNotes(value.releaseNotes)||this.state.releaseNotes,percent:100,message:'Todo listo para actualizar Shark.'}));
   this.updater.on('error',error=>this.emit({status:'error',message:'No se ha podido actualizar. Comprueba tu conexión y vuelve a intentarlo.',detail:error.code||''}));
   this.emit({status:'idle',repository,message:'Listo para buscar actualizaciones.'});
  }
  this.updater.autoDownload=Boolean(settings.autoDownloadUpdates);this.updater.allowPrerelease=Boolean(settings.allowPrerelease);
 }
 async check(){if(!this.updater){this.changed?.(this.state);return this.state;}if(['checking','downloading','installing'].includes(this.state.status))return this.state;if(this.busy())throw new Error('Espera a que termine la grabación antes de actualizar.');await this.updater.checkForUpdates();return this.state;}
 async download(){if(!this.updater)throw new Error(this.state.message||'No hay origen de actualizaciones.');if(this.busy())throw new Error('Termina la grabación antes de descargar la actualización.');if(['downloading','downloaded','installing'].includes(this.state.status))return;if(!this.state.nextVersion)throw new Error('Busca primero una actualización.');this.emit({status:'downloading',percent:0,message:'Preparando descarga…'});try{await this.updater.downloadUpdate();}catch(error){this.emit({status:'error',message:'La descarga se ha interrumpido. Vuelve a intentarlo.'});throw error;}}
 install(){if(this.busy())throw new Error('Termina la grabación y las transcripciones antes de reiniciar.');if(this.state.status!=='downloaded')throw new Error('Primero descarga la actualización.');this.emit({status:'installing',message:'Actualizando Shark. Volverá a abrirse en unos instantes.'});return this.finishInstall();}
 async finishInstall(){try{await this.beforeInstall(this.state);await this.pause(950);if(this.busy())throw new Error('Termina la grabación y las transcripciones antes de reiniciar.');this.updater.quitAndInstall(true,true);}catch(error){this.emit({status:'downloaded',message:error.message});throw error;}}
}
module.exports={UpdateService,releaseNotes};
