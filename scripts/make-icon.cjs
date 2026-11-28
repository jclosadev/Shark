// Render the project's vector mark into Windows PNG/ICO assets.
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
app.setPath('userData', path.join(__dirname, '..', '.local', 'icon-renderer'));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 256, height: 256, show: false, frame: false,
    transparent: true, webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true, offscreen: true } });
  const svg = await fs.readFile(path.join(__dirname, '..', 'assets', 'fin.svg'), 'utf8');
  const mark = svg.replace('<svg ', '<svg style="position:absolute;left:43px;top:48px;width:164px;height:146px;color:#f4f4f5" ');
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<html><head><style>*{box-sizing:border-box}html,body{margin:0;width:256px;height:256px;background:transparent}div{position:relative;width:256px;height:256px;background:#131315;border-radius:55px}</style></head><body><div>${mark}</div></body></html>`));
  await new Promise(resolve => setTimeout(resolve, 250));
  const png = (await win.webContents.capturePage()).resize({ width: 256, height: 256 }).toPNG();
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(1, 4); // one image, 256px is encoded as zero
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);
  await fs.writeFile(path.join(__dirname, '..', 'assets', 'icon.png'), png);
  await fs.writeFile(path.join(__dirname, '..', 'assets', 'icon.ico'), Buffer.concat([header, png]));
  console.log('Windows icons generated.');
  app.exit(0);
}).catch(error => { console.error(error); app.exit(1); });
