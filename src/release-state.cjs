const fs=require('node:fs/promises'),path=require('node:path');
const {replaceFile}=require('./files.cjs');
class ReleaseState{
 constructor(root){this.file=path.join(root,'release-state.json');this.value={seenVersion:'',pending:null};}
 async load(){try{this.value=JSON.parse(await fs.readFile(this.file,'utf8'));}catch(error){if(error.code!=='ENOENT'&&!(error instanceof SyntaxError))throw error;}return this.value;}
 async save(){await fs.writeFile(this.file+'.tmp',JSON.stringify(this.value));await replaceFile(this.file+'.tmp',this.file);}
 async prepare(info){this.value.pending={version:info.nextVersion,notes:info.releaseNotes||''};await this.save();}
 news(version,fallback){return {version,notes:this.value.pending?.version===version&&this.value.pending.notes||fallback};}
 shouldShow(version,setupComplete){return Boolean(setupComplete&&this.value.seenVersion!==version);}
 async seen(version){this.value={seenVersion:version,pending:null};await this.save();}
}
module.exports={ReleaseState};
