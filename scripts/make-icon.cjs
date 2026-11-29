// Render the project's vector mark into Windows PNG/ICO assets.
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
app.setPath('userData', path.join(__dirname, '..', '.local', 'icon-renderer'));
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 256, height: 256, show: false, frame: false,
    transparent: true, webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true, offscreen: true } });
  const svg = await fs.readFile(path.join(__dirname, '..', 'assets', 'fin.svg'), 'utf8');
  const mark = svg.replace('viewBox="0 0 64 64"','viewBox="8 3 51 55"').replace('<svg ', '<svg style="display:block;width:256px;height:256px;color:#fff" ');
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<html><head><style>*{box-sizing:border-box}html,body{margin:0;width:256px;height:256px;background:transparent}</style></head><body>${mark}</body></html>`));
  await new Promise(resolve => setTimeout(resolve, 250));
  const rendered=(await win.webContents.capturePage()).resize({width:256,height:256});
  const sizes=[256,128,64,48,32,24,20,16],images=sizes.map(size=>rendered.resize({width:size,height:size,quality:'best'}).toPNG());
  const header=Buffer.alloc(6+16*sizes.length);header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4);let offset=header.length;
  sizes.forEach((size,index)=>{const at=6+16*index;header[at]=header[at+1]=size===256?0:size;header.writeUInt16LE(1,at+4);header.writeUInt16LE(32,at+6);header.writeUInt32LE(images[index].length,at+8);header.writeUInt32LE(offset,at+12);offset+=images[index].length;});
  const png=images[0];
  await fs.writeFile(path.join(__dirname, '..', 'assets', 'icon.png'), png);
  await fs.writeFile(path.join(__dirname, '..', 'assets', 'icon.ico'), Buffer.concat([header,...images]));
  console.log('Windows icons generated.');
  app.exit(0);
}).catch(error => { console.error(error); app.exit(1); });
