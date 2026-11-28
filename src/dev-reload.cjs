const fs=require('node:fs');
function watchRenderer(directory,isRecording,reload){
  let timer,pending=false,closed=false;
  const watcher=fs.watch(directory,{recursive:true},()=>{clearTimeout(timer);timer=setTimeout(()=>{if(closed)return;if(isRecording()){pending=true;return;}reload();},180);});
  const interval=setInterval(()=>{if(!closed&&pending&&!isRecording()){pending=false;reload();}},300);interval.unref();
  return()=>{closed=true;clearTimeout(timer);clearInterval(interval);watcher.close();};
}
module.exports={watchRenderer};
