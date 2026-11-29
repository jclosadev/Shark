const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async({root,library,mainWindow,launcherWindow,getSettings,getRecordings,getOverlay,recorder,board,useDesktopCapture,run,waitFor,settle,mouse})=>{
 const {BrowserWindow,screen,desktopCapturer}=require('electron'),display=screen.getPrimaryDisplay();
 const backdrop=new BrowserWindow({...display.bounds,frame:false,show:false,backgroundColor:'#182027',skipTaskbar:true,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false}});
 const rec=code=>run(recorder,code),launch=code=>run(launcherWindow,code);
 try{
  await backdrop.loadURL('data:text/html,<html><body style="margin:0;background:%23182027;color:white;font:24px sans-serif"><p style="position:absolute;left:50%;top:10%;transform:translateX(-50%)">Shark · Prueba de pantalla</p></body></html>');
  mainWindow.hide();getSettings()?.hide();getRecordings()?.hide();backdrop.show();backdrop.moveTop();launcherWindow.show();launcherWindow.moveTop();
  await launch(`window.shark.launcherMove({x:${display.bounds.x+70},y:${display.bounds.y+90}})`);await settle();
  const captures=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:Math.round(display.size.width*display.scaleFactor),height:Math.round(display.size.height*display.scaleFactor)}}),source=captures.find(item=>item.display_id===String(display.id));assert.ok(source&&!source.thumbnail.isEmpty());
  const dimensions=source.thumbnail.getSize(),fin=launcherWindow.getBounds(),crop=source.thumbnail.crop({x:Math.round((fin.x-display.bounds.x)*dimensions.width/display.bounds.width),y:Math.round((fin.y-display.bounds.y)*dimensions.height/display.bounds.height),width:Math.round(fin.width*dimensions.width/display.bounds.width),height:Math.round(fin.height*dimensions.height/display.bounds.height)}),bitmap=crop.toBitmap();let visible=0;
  for(let i=0;i<bitmap.length;i+=4)if(bitmap[i]>230&&bitmap[i+1]>230&&bitmap[i+2]>230)visible++;assert.ok(visible>150,'Fin excluded from real desktop capture');await fs.writeFile(path.join(root,'shots','shark-visible-in-desktop.png'),crop.toPNG());
  useDesktopCapture(true);await rec(`window.shark.captureSettings({audioMode:'none',videoResolution:'720',frameRate:24})`);await rec(`window.shark.selectSource(${JSON.stringify(source.id)})`);recorder.show();recorder.moveTop();const count=library.items.filter(item=>item.source==='Grabación').length;
  await rec(`document.querySelector('#record-start').click()`);await waitFor(()=>getOverlay()&&rec(`document.querySelector('#record-start').textContent.includes('Terminar')`),'Real desktop recording failed');assert.equal(getOverlay().isContentProtected(),false);assert.equal((await rec('window.shark.state()')).displayCaptureContainsShark,true);
  await rec(`window.shark.annotationConfigure({tool:'rect',size:5,color:'#edc78d'})`);await settle();const overlay=getOverlay();mouse(overlay,'mouseDown',.2,.25);mouse(overlay,'mouseMove',.7,.65);mouse(overlay,'mouseUp',.7,.65);await waitFor(()=>board.state.shapes.length===1,'Desktop annotation missing');await rec('window.shark.hideRecording()');
  await settle();await fs.writeFile(path.join(root,'shots','shark-native-overlay.png'),(await overlay.webContents.capturePage()).toPNG());
  await waitFor(()=>rec(`(()=>{const v=document.querySelector('#capture-source');if(v.readyState<2)return false;const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const ctx=c.getContext('2d');ctx.drawImage(v,0,0);const pixels=ctx.getImageData(Math.round(c.width*.2)-4,Math.round(c.height*.4),9,1).data;return Array.from({length:9},(_,i)=>[...pixels.slice(i*4,i*4+3)]).some(p=>Math.abs(p[0]-237)<20&&Math.abs(p[1]-199)<20&&Math.abs(p[2]-141)<20);})()`),'Drawing absent from native display stream');
  await rec(`document.querySelector('#record-start').click()`);await waitFor(()=>library.items.filter(item=>item.source==='Grabación').length>count&&rec(`document.querySelector('#record-start').textContent.includes('Grabar')`),'Real desktop recording not saved');assert.equal(getOverlay(),null);
 }finally{
  if((await rec('window.shark.state()').catch(()=>({}))).recording){await rec(`document.querySelector('#record-start').click()`).catch(()=>{});await waitFor(async()=>!(await rec('window.shark.state()')).recording,'Desktop capture cleanup failed').catch(()=>{});}
  if(!backdrop.isDestroyed())backdrop.destroy();useDesktopCapture(false);
 }
};
