const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
let child,timer,restarting=false,quitting=false,pending=false;
function launch(){child=spawn(require('electron'),['.'],{cwd:root,env:{...process.env,SHARK_DEV_MODE:'1'},stdio:'inherit',windowsHide:true});child.on('exit',code=>{if(quitting)return;if(restarting){restarting=false;launch();}else process.exit(code||0);});}
async function restartWhenIdle(){if(!child||child.killed||restarting)return;let active=false;try{const status=JSON.parse(await fs.promises.readFile(path.join(root,'.local','dev-status.json'),'utf8'));active=status.pid===child.pid&&status.recording;}catch(error){if(error.code!=='ENOENT')active=true;}if(active){if(!pending)console.log('Shark dev: reinicio pendiente hasta terminar la grabación.');pending=true;timer=setTimeout(restartWhenIdle,800);return;}pending=false;restarting=true;child.kill();}
fs.watch(path.join(root,'src'),{recursive:true},(_event,name)=>{if(!name||name.startsWith('renderer')||!name.endsWith('.cjs'))return;clearTimeout(timer);timer=setTimeout(restartWhenIdle,200);});
process.on('SIGINT',()=>{quitting=true;child?.kill();process.exit();});
console.log('Shark dev: recarga al guardar. Las recargas y reinicios esperan a que termine una grabación activa.');
launch();
