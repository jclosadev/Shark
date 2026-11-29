const { app, BrowserWindow, Tray, globalShortcut, clipboard, ClipboardItem, nativeImage,
  ipcMain, desktopCapturer, session, protocol, net, dialog, shell, screen, safeStorage, nativeTheme } = require('electron');
const fs = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const { Readable } = require('node:stream');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { Library, fingerprint } = require('./library.cjs');
const { AnnotationBoard,registerFonts } = require('./annotations.cjs');
const { FontLibrary } = require('./fonts.cjs');
const {ShareService}=require('./share.cjs');
const {videoDimensions}=require('./video-quality.cjs');
const {launcherAnchor,launcherLayout,panelLayout}=require('./launcher-layout.cjs');
const {TRAY_ACTIONS}=require('./tray-actions.cjs');
const {THEMES,paletteFor}=require('./themes.cjs');
const { preferences, isCredentialText } = require('./preferences.cjs');
const { KeyVault, GroqTranscriber } = require('./groq.cjs');
const { ShortcutManager } = require('./shortcuts.cjs');
const { UpdateService } = require('./updates.cjs');
const {ReleaseState}=require('./release-state.cjs');
const bundledNews=require('../assets/release-notes.json');
let releaseState,welcomeWindow;
const updateSource = require('../assets/update-source.json');
const board = new AnnotationBoard();

const smoke = !app.isPackaged && process.argv.includes('--smoke-test');
const root = path.join(__dirname, '..');
if (!app.isPackaged) app.setPath('userData', path.join(root, '.local', smoke ? `smoke-${process.pid}` : 'data'));
app.setName('Shark');
if(process.platform==='win32')app.setAppUserModelId('dev.shark.desktop');
protocol.registerSchemesAsPrivileged([{ scheme: 'shark', privileges: {
  standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true
} }]);
let library, mainWindow, launcherWindow, overlayWindow, recorderWindow, tray, quitting = false, pollTimer, clipboardBusy = false;
let smokeDesktopCapture=false;
let launcherClosing=false,launcherCloseTimer;
let launcherExpanded = false, launcherLeft = false, effectiveLauncherScale=1, trayMenuWindow;
let setupWindow, settingsWindow, recordingsWindow, vault, groq, shortcutManager, updateService, preparedAudioMode = 'none';
let controlsHidden = false;
let fontLibrary,shareService,screenshotSession;
let shortcutCaptureActive=false;
const transcriptionJobs = new Map();
let quitAfterRecording = false;
let lastClipboardHash = '', selectedSource = null, recording = null, shortcuts = {};
const windows = new Set();
let devStatusQueue=Promise.resolve();
const recordOps = new Set(['recording-settings','sources','video-dimensions','screenshot-start','screenshot-finish','screenshot-cancel', 'select-source', 'recording-prepare', 'recording-start', 'recording-chunk', 'recording-audio', 'recording-finish', 'recording-cancel', 'close-recorder']);
const mainOps = new Set(['prepare-share','copy', 'pin', 'remove', 'undo-delete', 'clear', 'import-files', 'drop-files', 'export-item', 'reveal', 'settings', 'transcribe', 'copy-transcript', 'export-transcript']);

function checkedItem(id) {
  const item = typeof id === 'string' && library.get(id);
  if (!item) throw new Error('Este elemento ya no está en el historial.');
  return item;
}
function broadcast() {
  const value = snapshot();
  if(process.env.SHARK_DEV_MODE==='1'&&!app.isPackaged){const file=path.join(root,'.local','dev-status.json'),data=JSON.stringify({pid:process.pid,recording:Boolean(recording||screenshotSession)});devStatusQueue=devStatusQueue.catch(()=>{}).then(async()=>{await fs.writeFile(file+'.tmp',data);await fs.rename(file+'.tmp',file);});}
  for (const win of windows) if (!win.isDestroyed()) win.webContents.send('state-changed', value);
  return value;
}
function snapshot() { return { ...library.snapshot(),releaseNews:releaseState?.news(app.getVersion(),bundledNews.notes),palette:paletteFor(library.settings,library.settings.appearance==='system'?(nativeTheme.shouldUseDarkColors?'dark':'light'):library.settings.appearance),effectiveLauncherScale,displayCaptureContainsShark:!smoke||smokeDesktopCapture,trayActions:TRAY_ACTIONS,capturingScreenshot:Boolean(screenshotSession), fonts:fontLibrary?.snapshot()||[],themes:THEMES,hasGroqKey: Boolean(vault?.key), effectiveAppearance: library.settings.appearance === 'system' ? nativeTheme.shouldUseDarkColors ? 'dark' : 'light' : library.settings.appearance, shortcuts, recording: Boolean(recording), recordingInfo: recording ? { startedAt: recording.startedAt, pausedAt: recording.pausedAt, pausedDuration: recording.pausedDuration, stage: recording.stage, bytes: recording.bytes, hidden: controlsHidden } : null, updates: updateService?.state || {}, updateRepository: library.settings.updateRepository || updateSource.repository, development: !app.isPackaged, version: app.getVersion() }; }
function cue(name) {
  const settings=library.settings;if(smoke||!settings.soundEffects||recording&&!settings.soundsWhileRecording)return false;
  if(name==='click'&&!settings.navigationSounds||name!=='click'&&!settings.recordingSounds)return false;
  launcherWindow?.webContents.send('sound', { name, volume: settings.soundVolume });return true;
}
function applyNativePreferences(){if(launcherWindow&&!launcherWindow.isDestroyed()){launcherWindow.setOpacity(library.settings.launcherOpacity);launcherWindow.setAlwaysOnTop(library.settings.launcherAlwaysOnTop,'screen-saver');refreshLauncher();}updateService?.configure(library.settings,updateSource.repository);}
function finishShortcutCapture(){if(shortcutCaptureActive){shortcutCaptureActive=false;shortcuts=shortcutManager.install(library.settings.shortcuts,false);}}
async function savePreferences(value){
  const next=preferences(value);if(next.shortcuts)shortcuts=shortcutManager.install(next.shortcuts);
  if(next.startWithWindows!==undefined&&!smoke&&app.isPackaged)app.setLoginItemSettings({openAtLogin:next.startWithWindows,path:process.env.PORTABLE_EXECUTABLE_FILE||process.execPath,args:[]});
  Object.assign(library.settings,next);await library.save();applyNativePreferences();return broadcast();
}
async function openSettings(){
  if(settingsWindow&&!settingsWindow.isDestroyed()){showBesideLauncher(settingsWindow);return;}
  settingsWindow=new BrowserWindow({width:980,height:710,minWidth:820,minHeight:570,title:'Shark · Configuración',frame:false,show:false,backgroundColor:'#111110',webPreferences});
  protect(settingsWindow);settingsWindow.setContentProtection(false);settingsWindow.on('hide',finishShortcutCapture);settingsWindow.on('closed',()=>{finishShortcutCapture();settingsWindow=null;});await settingsWindow.loadURL('shark://app/settings.html');showBesideLauncher(settingsWindow);
}
async function openWelcome(){
 if(welcomeWindow&&!welcomeWindow.isDestroyed()){showBesideLauncher(welcomeWindow);return;}
 welcomeWindow=new BrowserWindow({width:640,height:660,minWidth:540,minHeight:550,frame:false,show:false,title:'Shark · Novedades',backgroundColor:'#171918',webPreferences});protect(welcomeWindow);welcomeWindow.on('closed',()=>{welcomeWindow=null;});await welcomeWindow.loadURL('shark://app/welcome.html');showBesideLauncher(welcomeWindow);
}
async function openTrayMenu(){
  if(!trayMenuWindow||trayMenuWindow.isDestroyed()){
    trayMenuWindow=new BrowserWindow({width:298,height:302,show:false,frame:false,transparent:true,resizable:false,hasShadow:false,alwaysOnTop:true,skipTaskbar:true,webPreferences});
    protect(trayMenuWindow);trayMenuWindow.setAlwaysOnTop(true,'pop-up-menu');
    trayMenuWindow.on('blur',()=>trayMenuWindow?.hide());trayMenuWindow.on('closed',()=>{trayMenuWindow=null;});
    await trayMenuWindow.loadURL('shark://app/tray-menu.html');
  }
  const point=screen.getCursorScreenPoint(),icon=tray?.getBounds(),anchor=icon?.width?{x:icon.x+icon.width/2,y:icon.y+icon.height/2}:point;
  const area=screen.getDisplayNearestPoint({x:Math.round(anchor.x),y:Math.round(anchor.y)}).workArea;
  const y=anchor.y>area.y+area.height/2?anchor.y-302:anchor.y+16;
  trayMenuWindow.setBounds(clampBounds(anchor.x-280,y,298,302));trayMenuWindow.show();trayMenuWindow.focus();trayMenuWindow.webContents.send('tray-menu-open');
}
function resizeLauncher(){if(launcherWindow&&!launcherWindow.isDestroyed())refreshLauncher();}
function hideRecording(){if(!recording)return;board.configure({tool:'pointer'});sendAnnotations();recorderWindow?.hide();controlsHidden=true;launcherWindow.showInactive();resizeLauncher();broadcast();}
function toggleRecordingControls(){if(!recorderWindow)return openRecorder(false);if(recording&&recorderWindow.isVisible())hideRecording();else{controlsHidden=false;showBesideLauncher(recorderWindow);broadcast();}}
async function openSetup() {
  if (setupWindow && !setupWindow.isDestroyed()) { showBesideLauncher(setupWindow); return; }
  setupWindow = new BrowserWindow({ width: 790, height: 680, minWidth: 740, minHeight: 600, title: 'Shark · Configuración', frame: false, show: false, backgroundColor: '#151514', webPreferences });
  protect(setupWindow); setupWindow.setContentProtection(false); setupWindow.on('closed', () => { setupWindow = null; });
  await setupWindow.loadURL('shark://app/setup.html'); showBesideLauncher(setupWindow);
}
async function openRecordings(id) {
  if (recordingsWindow && !recordingsWindow.isDestroyed()) { showBesideLauncher(recordingsWindow); if (id) recordingsWindow.webContents.send('select-recording', id); return; }
  recordingsWindow = new BrowserWindow({ width: 940, height: 590, minWidth: 800, minHeight: 480, title: 'Shark · Grabaciones', frame: false, show: false, backgroundColor: '#151514', webPreferences });
  protect(recordingsWindow); recordingsWindow.setContentProtection(false); recordingsWindow.on('closed', () => { recordingsWindow = null; });
  await recordingsWindow.loadURL('shark://app/recordings.html' + (id ? '?id=' + encodeURIComponent(id) : '')); showBesideLauncher(recordingsWindow);
}
async function transcribeRecording(id) {
  const item = library.get(id); if (!item || transcriptionJobs.has(id)) return;
  if (!item.audioPaths?.length) { item.transcriptionStatus = item.audioMode ? 'silent' : 'legacy'; await library.save(); broadcast(); return; }
  if (!vault.key) { item.transcriptionStatus = 'key-required'; await library.save(); broadcast(); return; }
  const controller = new AbortController(); transcriptionJobs.set(id, controller);
  item.transcriptionStatus = 'transcribing'; item.transcriptionError = ''; await library.save(); broadcast();
  try {
    const text = await groq.transcribe(item.audioPaths, library.settings.voiceLanguage, async (partial, done, total) => {
      if (!library.get(id)) { controller.abort(); return; }
      item.transcript = partial; item.transcriptionProgress = `${done}/${total}`; await library.save(); broadcast();
    }, controller.signal, {model:library.settings.groqModel,prompt:library.settings.transcriptionPrompt});
    if (library.get(id)) { item.transcript = text; item.transcriptionStatus = 'done'; }
  } catch (error) { if (library.get(id)) { item.transcriptionStatus = 'error'; item.transcriptionError = error.message; } }
  finally { transcriptionJobs.delete(id); await library.save(); broadcast();if(library.get(id))shareService.prepare(id).catch(console.error); }
}
function protect(win) {
  win.setIcon(path.join(root,'assets','icon.ico'));win.setContentProtection(false);
  windows.add(win);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.on('closed', () => windows.delete(win));
  if (smoke) {
    win.webContents.on('console-message', details => {
      if (details.level === 'error') console.error('RENDERER:', details.message);
    });
    win.webContents.on('render-process-gone', (_event, details) => console.error('RENDERER GONE:', details.reason));
  }
}
const webPreferences = { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true,
  nodeIntegration: false, sandbox: true, backgroundThrottling: false,autoplayPolicy:'no-user-gesture-required' };
async function mediaResponse(request, item) {
  try {
    const info = await fs.stat(item.path), total = info.size;
    const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp', '.webm': 'video/webm', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.mkv': 'video/x-matroska', '.avi': 'video/x-msvideo' };
    const headers = { 'Content-Type': types[path.extname(item.path).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': 'shark://app' };
    const range = request.headers.get('range');
    let start = 0, end = total - 1, status = 200;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || !match[1] && !match[2]) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${total}` } });
      if (!match[1]) start = Math.max(0, total - Number(match[2]));
      else { start = Number(match[1]); if (match[2]) end = Math.min(Number(match[2]), total - 1); }
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= total) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${total}` } });
      status = 206; headers['Content-Range'] = `bytes ${start}-${end}/${total}`;
    }
    headers['Content-Length'] = String(Math.max(0, end - start + 1));
    return new Response(request.method === 'HEAD' || !total ? null : Readable.toWeb(createReadStream(item.path, { start, end })), { status, headers });
  } catch { return new Response('Archivo no disponible', { status: 404 }); }
}

async function createMain() {
  mainWindow = new BrowserWindow({ width: 660, height: 650, minWidth: 560, minHeight: 430, maxWidth: 940,
    title: 'Shark', frame: false, show: false, backgroundColor: '#0c0c0d',
    alwaysOnTop: true, skipTaskbar: true,
    icon: path.join(root, 'assets', 'icon.png'),
    autoHideMenuBar: true, webPreferences });
  protect(mainWindow);
  if(smoke)mainWindow.setAlwaysOnTop(true,'screen-saver');
  mainWindow.setContentProtection(false);
  mainWindow.on('close', event => { if (!quitting) { event.preventDefault(); mainWindow.hide(); } });
  await mainWindow.loadURL('shark://app/index.html');
}
function toggleMain() {
  if (launcherWindow.isVisible() && launcherExpanded && !launcherClosing) { expandLauncher(false); mainWindow.hide(); }
  else { launcherWindow.show(); expandLauncher(true); launcherWindow.focus(); }
}
function clampBounds(x, y, width, height) {
  const area = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) }).workArea;
  return { x: Math.round(Math.max(area.x, Math.min(x, area.x + area.width - width))),
    y: Math.round(Math.max(area.y, Math.min(y, area.y + area.height - height))), width, height };
}
function showBesideLauncher(win){
 if(win!==recorderWindow&&recorderWindow&&!recorderWindow.isDestroyed()&&recorderWindow.isVisible()&&!screenshotSession){if(recording)hideRecording();else recorderWindow.hide();}
 if(launcherWindow&&!launcherWindow.isDestroyed()){
  const anchor=launcherAnchor(launcherWindow.getBounds(),launcherExpanded,launcherLeft,effectiveLauncherScale);
  const area=screen.getDisplayNearestPoint({x:Math.round(anchor.x+40*effectiveLauncherScale),y:Math.round(anchor.y+40*effectiveLauncherScale)}).workArea;
  const bounds=panelLayout(anchor,area,{...win.getBounds(),scale:effectiveLauncherScale,recording:Boolean(recording)});
  const [minWidth,minHeight]=win.getMinimumSize();if(bounds.width<minWidth||bounds.height<minHeight)win.setMinimumSize(Math.min(minWidth,bounds.width),Math.min(minHeight,bounds.height));
  win.setBounds(bounds);expandLauncher(false);
 }
 win.show();win.focus();
}
function refreshLauncher(expanded=launcherExpanded&&!launcherClosing){
 clearTimeout(launcherCloseTimer);launcherClosing=false;
 const anchor=launcherAnchor(launcherWindow.getBounds(),launcherExpanded,launcherLeft,effectiveLauncherScale);
 const area=screen.getDisplayNearestPoint({x:Math.round(anchor.x),y:Math.round(anchor.y)}).workArea;
 const layout=launcherLayout(anchor,area,{scale:library.settings.launcherScale,expanded,recording:Boolean(recording)});
 launcherExpanded=expanded;launcherLeft=layout.left;effectiveLauncherScale=layout.scale;launcherWindow.setBounds(layout.bounds);
 launcherWindow.webContents.send('launcher-changed',{expanded,left:launcherLeft,scale:effectiveLauncherScale});
}
function expandLauncher(expanded){
 if(expanded){if(!launcherExpanded||launcherClosing)refreshLauncher(true);return;}
 if(!launcherExpanded||launcherClosing)return;
 if(!library.settings.animations){refreshLauncher(false);return;}
 launcherClosing=true;launcherWindow.webContents.send('launcher-changed',{expanded:true,closing:true,left:launcherLeft,scale:effectiveLauncherScale});
 launcherCloseTimer=setTimeout(()=>{if(launcherWindow&&!launcherWindow.isDestroyed())refreshLauncher(false);},180);
}
async function createLauncher() {
  const area = screen.getPrimaryDisplay().workArea;
  const pos = library.settings.launcherPosition;
  const bounds = clampBounds(pos?.x ?? area.x + 24, pos?.y ?? area.y + Math.round(area.height / 2) - 42, 80, 84);
  launcherWindow = new BrowserWindow({ ...bounds, title: 'Shark · Aleta', frame: false, transparent: true,
    show: false, resizable: false, hasShadow: false, alwaysOnTop: true, skipTaskbar: true, webPreferences });
  protect(launcherWindow);
  launcherWindow.setAlwaysOnTop(true, 'screen-saver');
  launcherWindow.setContentProtection(false);
  launcherWindow.on('close', event => { if (!quitting) { event.preventDefault(); launcherWindow.hide(); mainWindow.hide(); } });
  await launcherWindow.loadURL('shark://app/launcher.html');
  launcherWindow.showInactive();
  applyNativePreferences();
}
async function showPanel(page = 'clipboard') {
  if (page === 'recordings') { expandLauncher(false); await openRecordings(); return; }
  if (page === 'settings') { expandLauncher(false); await openSettings(); return; }
  mainWindow.webContents.send('navigate', page);
  showBesideLauncher(mainWindow);
}
function sendAnnotations() {
  for (const win of [overlayWindow, recorderWindow]) if (win && !win.isDestroyed()) win.webContents.send('annotations-changed', board.state);
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    const pointer = board.state.tool === 'pointer';
    overlayWindow.setIgnoreMouseEvents(pointer, { forward: true });
    if (!pointer && !overlayWindow.isFocused()) { overlayWindow.focus(); recorderWindow?.moveTop(); launcherWindow?.moveTop(); }
  }
  return board.state;
}
async function createOverlay() {
  board.reset();
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
  const source = sources.find(s => s.id === selectedSource) || sources[0];
  const display = screen.getAllDisplays().find(d => String(d.id) === source?.display_id) || screen.getPrimaryDisplay();
  const bounds = smoke&&!smokeDesktopCapture ? mainWindow.getBounds() : display.bounds;
  overlayWindow = new BrowserWindow({ ...bounds, title: 'Shark · Anotaciones', frame: false, transparent: true,
    show: false, resizable: false, hasShadow: false, alwaysOnTop: true, skipTaskbar: true, webPreferences });
  protect(overlayWindow);
  overlayWindow.setAlwaysOnTop(true, 'floating');
  overlayWindow.setContentProtection(false);
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });
  await overlayWindow.loadURL('shark://app/overlay.html');
  overlayWindow.showInactive();
  recorderWindow?.moveTop(); launcherWindow?.moveTop();
}
function closeOverlay() { overlayWindow?.destroy(); overlayWindow = null; board.reset(); }
async function openRecorder(autoStart = false) {
  if (recorderWindow && !recorderWindow.isDestroyed()) {
    showBesideLauncher(recorderWindow);
    controlsHidden=false;broadcast();
    return;
  }
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const area = display.workArea;
  if (!selectedSource) {
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    selectedSource = (sources.find(source => source.display_id === String(display.id)) || sources[0])?.id;
  }
  recorderWindow = new BrowserWindow({ width: 790, height: 370, x: Math.round(area.x + (area.width - 790) / 2),
    y: Math.round(area.y + area.height - 390), title: 'Shark · Grabación', frame: false,
    transparent: true, hasShadow: false, resizable: false, alwaysOnTop: true, skipTaskbar: true,
    show: false, webPreferences });
  protect(recorderWindow);
  recorderWindow.setAlwaysOnTop(true, 'screen-saver');
  recorderWindow.setContentProtection(false);
  recorderWindow.on('close', event => {
    if (recording && !quitting) { event.preventDefault(); hideRecording(); }
  });
  recorderWindow.on('closed', () => { recorderWindow = null; selectedSource = null;screenshotSession=null; closeOverlay(); });
  await recorderWindow.loadURL('shark://app/recorder.html');
  showBesideLauncher(recorderWindow);
}

function fileClipboard(mode, files) {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File',
      app.isPackaged ? path.join(process.resourcesPath, 'app.asar.unpacked', 'src', 'clipboard-files.ps1') : path.join(__dirname, 'clipboard-files.ps1'), '-Mode', mode], { windowsHide: true });
    let output = '', error = '';
    const timeout = setTimeout(() => { child.kill(); reject(new Error('Windows no ha respondido al copiar el archivo.')); }, 8000);
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { error += data; });
    child.on('error', err => { clearTimeout(timeout); reject(err); });
    child.on('close', code => {
      clearTimeout(timeout);
      if (code) reject(new Error(error || 'No se ha podido acceder al portapapeles de archivos.'));
      else { try { resolve(mode === 'read' ? JSON.parse(output.replace(/^\uFEFF/, '') || '[]') : undefined); }
        catch { reject(new Error('Windows ha devuelto una lista de archivos no válida.')); } }
    });
    child.stdin.end(mode === 'write' ? JSON.stringify(files) : '');
  });
}
async function importPaths(paths) {
  if (!Array.isArray(paths) || paths.length > 100) throw new Error('Añade un máximo de 100 archivos a la vez.');
  for (const file of paths) {
    if (typeof file !== 'string' || !path.isAbsolute(file)) continue;
    const info = await fs.stat(file).catch(() => null);
    if (!info?.isFile()) continue;
    const ext = path.extname(file).toLowerCase();
    const kind = ['.mp4', '.webm', '.mov', '.mkv', '.avi'].includes(ext) ? 'video'
      : ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'].includes(ext) ? 'image' : 'file';
    await library.add({ kind, name: path.basename(file), path: file, size: info.size,
      hash: fingerprint('file', file + ':' + info.size + ':' + info.mtimeMs), owned: false, source: 'Archivo' });
  }
  broadcast();
}
async function pollClipboard() {
  if (!library.settings.captureClipboard || clipboardBusy || setupWindow?.isVisible() || settingsWindow?.isVisible() || recording&&!library.settings.captureDuringRecording) return;
  clipboardBusy = true;
  try {
    const entries = await clipboard.read();
    if (!entries.length) return;
    const entry = entries[0];
    const types = entry.types;
    // Password managers and Windows can explicitly exclude a clip from history.
    if (types.some(t => /ExcludeClipboardContentFromMonitorProcessing|password|concealed/i.test(t))) return;
    const historyFlag = types.find(t => t.includes('CanIncludeInClipboardHistory'));
    if (historyFlag) {
      const blob = await entry.getType(historyFlag);
      if (blob instanceof Blob && new Uint8Array(await blob.arrayBuffer())[0] === 0) return;
    }
    const fileType = types.find(t => /FileNameW|CF_HDROP|FileDrop|text\/uri-list/.test(t));
    if (fileType && process.platform === 'win32') {
      const data = await entry.getType(fileType);
      const hash = fingerprint('filedrop', Buffer.from(await data.arrayBuffer()));
      if (hash === lastClipboardHash) return;
      const files = await fileClipboard('read');
      if (files.length) { await importPaths(files); lastClipboardHash = hash; return; }
    }
    if (types.includes('image/png')) {
      const png = Buffer.from(await (await entry.getType('image/png')).arrayBuffer());
      if (png.length > 25 * 1024 * 1024) return;
      const hash = fingerprint('image', png);
      if (hash === lastClipboardHash) return;
      lastClipboardHash = hash;
      if (!library.items.some(i => i.hash === hash)) {
        const id = randomUUID();
        const imagePath = path.join(library.media, id + '.png');
        await fs.writeFile(imagePath, png);
        const size = nativeImage.createFromBuffer(png).getSize();
        await library.add({ id, kind: 'image', hash, path: imagePath, owned: true, size: png.length,
          width: size.width, height: size.height, name: 'Imagen copiada', source: 'Portapapeles' });
      }
    } else if (types.includes('text/plain')) {
      const text = await (await entry.getType('text/plain')).text();
      if (isCredentialText(text, vault?.key)) return;
      const hash = fingerprint('text', text);
      if (!text.trim() || hash === lastClipboardHash) return;
      lastClipboardHash = hash;
      const html = types.includes('text/html') ? await (await entry.getType('text/html')).text() : undefined;
      await library.add({ kind: 'text', text, html, hash, name: text.split(/\r?\n/)[0].slice(0, 90), source: 'Portapapeles', size: Buffer.byteLength(text) });
    } else return;
    broadcast();
  } catch (error) { console.warn('Clipboard:', error.message); }
  finally { clipboardBusy = false; }
}

function register(channel, handler) {
  ipcMain.handle(channel, async (event, ...args) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!windows.has(win) || event.senderFrame !== event.sender.mainFrame) throw new Error('Origen no autorizado.');
    if (recordOps.has(channel) && win !== recorderWindow) throw new Error('Operación exclusiva del grabador.');
    if (mainOps.has(channel) && win !== mainWindow && win !== recordingsWindow && win !== settingsWindow) throw new Error('Operación exclusiva de la biblioteca.');
    if (['setup-complete', 'verify-groq','save-credentials'].includes(channel) && win !== setupWindow && win !== settingsWindow) throw new Error('Operación exclusiva de configuración.');
    if (channel.startsWith('launcher-') && win !== launcherWindow) throw new Error('Operación exclusiva de la aleta.');
    if (channel.startsWith('annotation-') && win !== overlayWindow && win !== recorderWindow) throw new Error('Operación exclusiva de anotaciones.');
    return handler(event, ...args);
  });
}
function registerIPC() {
  register('tray-action',async(event,action)=>{
    if(event.sender!==trayMenuWindow?.webContents||!TRAY_ACTIONS.some(entry=>entry.id===action))throw new Error('Acción de bandeja no válida.');
    trayMenuWindow.hide();
    if(action==='show'){launcherWindow.show();expandLauncher(true);launcherWindow.focus();}
    if(action==='clipboard')await showPanel('clipboard');
    if(action==='record')await openRecorder(false);
    if(action==='settings')await openSettings();
    if(action==='quit')app.quit();
  });
  register('state', snapshot);
  register('hide', event => BrowserWindow.fromWebContents(event.sender).hide());
  register('minimize', event => BrowserWindow.fromWebContents(event.sender).minimize());
  register('open-recorder', () => openRecorder(false));
  register('open-recordings', (_event, id) => openRecordings(typeof id === 'string' ? id : undefined));
  register('open-setup', () => openSetup());
  register('open-settings',()=>openSettings());
  register('import-fonts',async(event)=>{if(event.sender!==settingsWindow?.webContents)throw new Error('Operación exclusiva de configuración.');const result=await dialog.showOpenDialog(settingsWindow,{title:'Importar fuentes a Shark',properties:['openFile','multiSelections'],filters:[{name:'Fuentes',extensions:['ttf','otf','woff','woff2']}]});if(!result.canceled){await fontLibrary.importFiles(result.filePaths);registerFonts(fontLibrary.snapshot());return broadcast();}});
  register('remove-font',async(event,id)=>{if(event.sender!==settingsWindow?.webContents)throw new Error('Operación exclusiva de configuración.');if(recording||screenshotSession)throw new Error('Termina la captura antes de retirar una fuente.');await fontLibrary.remove(id);registerFonts(fontLibrary.snapshot());return broadcast();});
  register('shortcut-capture',(event,active)=>{if(event.sender!==settingsWindow?.webContents)throw new Error('Operación exclusiva de configuración.');if(active){shortcutCaptureActive=true;if(!smoke)globalShortcut.unregisterAll();}else finishShortcutCapture();});
  register('feedback',(_event,name)=>{if(['click','start','stop','pause','resume','saved'].includes(name))return cue(name);return false;});
  register('hide-recording',()=>hideRecording());
  register('toggle-controls',()=>toggleRecordingControls());
  register('recording-status',(event,phase)=>{
    if(event.sender!==recorderWindow?.webContents||!recording)return;
    const now=Date.now();
    if(phase==='recording'){recording.startedAt=now;recording.stage='recording';}
    if(phase==='paused'&&!recording.pausedAt){recording.pausedAt=now;recording.stage='paused';}
    if(phase==='resumed'&&recording.pausedAt){recording.pausedDuration+=now-recording.pausedAt;recording.pausedAt=0;recording.stage='recording';}
    if(phase==='saving')recording.stage='saving';
    return broadcast();
  });
  register('save-credentials',async(_event,key)=>{await vault.set(key);return broadcast();});
  register('storage-info',async()=>{const entries=await fs.readdir(library.media,{withFileTypes:true});const sizes=await Promise.all(entries.filter(e=>e.isFile()).map(async e=>{const info=await fs.stat(path.join(library.media,e.name)).catch(()=>null);return info?.size||0;}));const json=await fs.stat(library.file).catch(()=>null);return {mediaBytes:sizes.reduce((a,b)=>a+b,0),historyBytes:json?.size||0,count:library.items.length};});
  register('open-data-folder',()=>shell.openPath(library.root));
  register('dismiss-news',async(event,show)=>{if(event.sender!==welcomeWindow?.webContents)throw new Error('Ventana no válida.');await releaseState.seen(app.getVersion());welcomeWindow.close();if(show)toggleMain();return true;});
  register('check-updates',()=>updateService.check());register('download-update',()=>updateService.download());register('install-update',()=>updateService.install());
  register('open-groq-help', () => shell.openExternal('https://console.groq.com/keys'));
  register('verify-groq', (_event, key) => { if (typeof key !== 'string' || key.length > 512 || /\s/.test(key)) throw new Error('Clave no válida.'); return groq.verify(key); });
  register('setup-complete', async (_event, value, key) => {
    const next = preferences(value);
    if (key !== undefined && key !== null) await vault.set(key);
    await savePreferences(next);library.settings.setupComplete=true;await library.save();await releaseState.seen(app.getVersion());broadcast();const completedWindow=setupWindow;setTimeout(()=>{if(completedWindow&&!completedWindow.isDestroyed())completedWindow.close();},75);launcherWindow?.showInactive();return true;
  });
  register('transcribe', (_event, id) => { checkedItem(id); transcribeRecording(id).catch(console.error); return true; });
  register('copy-transcript', async (_event, id) => { const item = checkedItem(id); if (!item.transcript) throw new Error('Todavía no hay transcripción.'); await clipboard.writeText(item.transcript); return true; });
  register('export-transcript', async (_event, id) => { const item = checkedItem(id); const result = await dialog.showSaveDialog(recordingsWindow || mainWindow, { title: 'Guardar transcripción', defaultPath: 'transcripcion.txt' }); if (!result.canceled) await fs.writeFile(result.filePath, item.transcript || '', 'utf8'); });
  register('launcher-toggle', () => { expandLauncher(!(launcherExpanded&&!launcherClosing)); return { expanded: launcherExpanded, closing:launcherClosing, left: launcherLeft,scale:effectiveLauncherScale }; });
  register('launcher-position', () => launcherWindow.getBounds());
  register('launcher-move', async (_event, position, persist) => {
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
    const bounds = launcherWindow.getBounds();
    launcherWindow.setBounds(clampBounds(position.x, position.y, bounds.width, bounds.height));
    if (persist) { const current = launcherWindow.getBounds(); library.settings.launcherPosition = { ...launcherAnchor(current,launcherExpanded,launcherLeft,effectiveLauncherScale) }; await library.save(); }
  });
  register('launcher-action', async (_event, action) => {
    if (!['record', 'clipboard', 'recordings', 'pinned', 'settings'].includes(action)) throw new Error('Acción no válida.');
    expandLauncher(false);
    if (action === 'record') { mainWindow.hide(); await openRecorder(false); }
    else await showPanel(action);
  });
  register('annotation-state', () => board.state);
  register('annotation-configure', (_event, value) => { if (!(recording||screenshotSession)) return board.state; board.configure(value); return sendAnnotations(); });
  register('annotation-draft', (event, value) => { if (event.sender !== overlayWindow?.webContents || !(recording||screenshotSession)) return; board.draft(value); sendAnnotations(); });
  register('annotation-commit', (event, value) => { if (event.sender !== overlayWindow?.webContents || !(recording||screenshotSession)) return; board.commit(value); return sendAnnotations(); });
  register('annotation-undo', () => { board.undo(); return sendAnnotations(); });
  register('annotation-clear', () => { board.clear(); return sendAnnotations(); });
  register('annotation-erase', (event, index) => { if (event.sender !== overlayWindow?.webContents) return; board.erase(index); return sendAnnotations(); });
  register('annotation-select', (_event, index) => { board.select(index); return sendAnnotations(); });
  register('annotation-move', (event, value) => { if (event.sender !== overlayWindow?.webContents || !(recording||screenshotSession)) return; board.move(value); return sendAnnotations(); });
  register('close-recorder', () => { if (!recording) recorderWindow?.close(); });
  register('settings', async (_event, value) => {
    if (!value || typeof value !== 'object') throw new Error('Ajustes no válidos.');
    return savePreferences(value);
  });
  register('copy', async (_event, id) => {
    const item = checkedItem(id);
    if (item.kind === 'text') {
      const data = { 'text/plain': item.text };
      if (item.html) data['text/html'] = item.html;
      await clipboard.write([new ClipboardItem(data)]);
      lastClipboardHash = item.hash;
    } else if (item.kind === 'image') {
      const image = nativeImage.createFromPath(item.path);
      if (image.isEmpty()) throw new Error('La imagen original ya no está disponible.');
      await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(image.toPNG())], { type: 'image/png' }) })]);
      lastClipboardHash = fingerprint('image', image.toPNG());
    } else {
      await fs.access(item.path);
      if (process.platform !== 'win32') throw new Error('La copia de archivos está disponible en Windows.');
      await fileClipboard('write', [item.path]);
    }
    return true;
  });
  register('pin', async (_event, id) => { const item = checkedItem(id); item.pinned = !item.pinned; await library.save(); return broadcast(); });
  register('remove', async (_event, id) => {
    checkedItem(id);
    transcriptionJobs.get(id)?.abort();
    await library.remove(id);
    return broadcast();
  });
  register('undo-delete', async (_event, id) => { const restored = await library.undoDelete(id); broadcast(); return restored; });
  register('clear', async () => {
    const result = await dialog.showMessageBox(mainWindow, { type: 'question', title: 'Vaciar historial',
      message: '¿Vaciar el historial del portapapeles?', detail: 'Los elementos fijados y las grabaciones se conservarán. Los archivos originales añadidos desde tu equipo también se conservarán.',
      buttons: ['Cancelar', 'Vaciar historial'], defaultId: 0, cancelId: 0 });
    if (result.response === 1) await library.clear();
    return broadcast();
  });
  register('import-files', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { title: 'Añadir a Shark', properties: ['openFile', 'multiSelections'] });
    if (!result.canceled) await importPaths(result.filePaths);
  });
  register('drop-files', (_event, paths) => importPaths(paths));
  register('reveal', (_event, id) => { const item = checkedItem(id); if (item.path) shell.showItemInFolder(item.path); });
  register('prepare-share',async(_event,id)=>{await shareService.prepare(id);return broadcast();});
  register('export-item', async (_event, id) => {
    const item = checkedItem(id);
    const defaultPath = item.kind === 'text' ? 'nota.txt' : path.basename(item.path);
    const result = await dialog.showSaveDialog(mainWindow, { title: 'Guardar una copia', defaultPath });
    if (!result.canceled && result.filePath) {
      if (item.kind === 'text') await fs.writeFile(result.filePath, item.text, 'utf8');
      else if (path.resolve(result.filePath) !== path.resolve(item.path)) await fs.copyFile(item.path, result.filePath);
    }
    return !result.canceled;
  });
  ipcMain.on('drag', (event, id) => {
    if (![mainWindow.webContents, recordingsWindow?.webContents].includes(event.sender) || event.senderFrame !== event.sender.mainFrame) return;
    const item = library.get(id);
    if (!item?.path) return;
    if(item.source==='Grabación'){
      const files=shareService.files(id);if(!files.length)return;
      const icon=nativeImage.createFromPath(item.posterPath||path.join(root,'assets','icon.png')).resize({width:96});
      event.sender.startDrag({file:files[0],files,icon});return;
    }
    fs.access(item.path).then(() => {
      let icon = item.kind === 'image' ? nativeImage.createFromPath(item.path).resize({ width: 96 }) : nativeImage.createFromPath(path.join(root, 'assets', 'icon.png')).resize({ width: 48 });
      if (icon.isEmpty()) icon = tray.getImage?.() || nativeImage.createEmpty();
      event.sender.startDrag({ file: item.path, icon });
    }).catch(() => {});
  });
  register('sources', async () => {
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    selectedSource ||= sources[0]?.id;
    return sources.map((source, i) => ({ id: source.id, name: `Pantalla ${i + 1}`, selected: source.id === selectedSource }));
  });
  register('select-source', async (_event, id) => {
    if (recording||screenshotSession) throw new Error('Termina la captura antes de cambiar de pantalla.');
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    if (!sources.some(s => s.id === id)) throw new Error('Esta pantalla ya no está disponible.');
    selectedSource = id;
  });
  register('recording-prepare', (_event, mode) => { if (!['none', 'microphone', 'system', 'both'].includes(mode) || recording||screenshotSession) throw new Error('Termina la captura activa antes de empezar otra.'); preparedAudioMode = mode; });
  register('recording-settings',(_event,value)=>{if(recording||screenshotSession)throw new Error('Termina la captura antes de cambiar su calidad.');const allowed=new Set(['frameRate','videoResolution','videoBitrate','audioMode','microphoneId']);return savePreferences(Object.fromEntries(Object.entries(value||{}).filter(([key])=>allowed.has(key))));});
  register('video-dimensions',(_event,width,height,resolution)=>{if(!['native','720','1080','1440','2160'].includes(resolution)||width>32768||height>32768)throw new Error('Resolución no válida.');return videoDimensions(width,height,resolution);});
  register('screenshot-start',async event=>{
    if(recording||screenshotSession)throw new Error('Ya hay una captura activa.');
    screenshotSession={id:randomUUID(),owner:event.sender.id};
    try{await createOverlay();broadcast();return screenshotSession.id;}catch(error){screenshotSession=null;closeOverlay();throw error;}
  });
  register('screenshot-cancel',()=>{if(!screenshotSession)return;screenshotSession=null;closeOverlay();broadcast();});
  register('screenshot-finish',async(event,id,data)=>{
    if(!screenshotSession||screenshotSession.id!==id||screenshotSession.owner!==event.sender.id||!(data instanceof ArrayBuffer)||data.byteLength>100*1024*1024)throw new Error('Captura no válida.');
    const bytes=Buffer.from(data);if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw new Error('Imagen no válida.');
    const image=nativeImage.createFromBuffer(bytes);if(image.isEmpty())throw new Error('Imagen no válida.');
    const file=path.join(library.media,id+'.png'),size=image.getSize();await fs.writeFile(file,bytes);
    await library.add({id,kind:'image',owned:true,path:file,size:bytes.length,width:size.width,height:size.height,source:'Captura',name:'Captura · '+new Intl.DateTimeFormat('es',{dateStyle:'short',timeStyle:'short'}).format(new Date()),hash:fingerprint('screenshot',id)});
    screenshotSession=null;closeOverlay();
    let copied=false;try{const png=image.toPNG();await clipboard.write([new ClipboardItem({'image/png':new Blob([new Uint8Array(png)],{type:'image/png'})})]);lastClipboardHash=fingerprint('image',png);copied=true;}catch(error){console.warn('Screenshot clipboard:',error.message);}
    broadcast();cue('saved');await showPanel('clipboard');return {id,copied};
  });
  register('recording-start', async event => {
    if (recording||screenshotSession) throw new Error('Ya hay una captura activa.');
    const id = randomUUID();
    const file = path.join(library.media, id + '.webm.part');
    await fs.writeFile(file, Buffer.alloc(0));
    controlsHidden=false;recording = { id, path: file, owner: event.sender.id, bytes: 0, audio: new Map(), audioMode: preparedAudioMode,startedAt:0,pausedAt:0,pausedDuration:0,stage:'preparing' };
    resizeLauncher();
    try { await createOverlay(); } catch (error) { recording = null; await fs.rm(file, { force: true }); closeOverlay(); throw error; }
    broadcast();
    return id;
  });
  register('recording-chunk', async (event, id, chunk) => {
    if (!recording || recording.id !== id || recording.owner !== event.sender.id) throw new Error('Grabación no válida.');
    if (!(chunk instanceof ArrayBuffer) || chunk.byteLength > 64 * 1024 * 1024) throw new Error('Fragmento de vídeo no válido.');
    await fs.appendFile(recording.path, Buffer.from(chunk));
    recording.bytes += chunk.byteLength;
  });
  register('recording-audio', async (event, id, index, chunk) => {
    if (!recording || recording.id !== id || recording.owner !== event.sender.id || !Number.isInteger(index) || index < 0 || index > 10000 || !(chunk instanceof ArrayBuffer) || chunk.byteLength > 4 * 1024 * 1024) throw new Error('Fragmento de audio no válido.');
    let audio = recording.audio.get(index);
    if (!audio) { audio = path.join(library.media, `${id}-audio-${index}.webm.part`); recording.audio.set(index, audio); await fs.writeFile(audio, Buffer.alloc(0)); }
    await fs.appendFile(audio, Buffer.from(chunk));
  });
  register('recording-finish', async (_event, id, metadata = {}) => {
    if (!recording || recording.id !== id) throw new Error('Grabación no válida.');
    if (!recording.bytes) throw new Error('La grabación está vacía.');
    const current = recording;
    const target = current.path.replace(/\.part$/, '');
    await fs.rename(current.path, target);
    const audioPaths = [];
    for (const audio of current.audio.values()) { const file = audio.replace(/\.part$/, ''); await fs.rename(audio, file); audioPaths.push(file); }
    let posterPath;
    if (metadata.poster instanceof ArrayBuffer && metadata.poster.byteLength <= 1024 * 1024) { posterPath = path.join(library.media, id + '-poster.jpg'); await fs.writeFile(posterPath, Buffer.from(metadata.poster)); }
    let storedSize=current.bytes;for(const file of [...audioPaths,...(posterPath?[posterPath]:[])])storedSize+=(await fs.stat(file)).size;
    await library.add({ id, kind: 'video', path: target, owned: true, size: current.bytes,storedSize,
      width:Number.isInteger(metadata.width)&&metadata.width<=32768?metadata.width:undefined,height:Number.isInteger(metadata.height)&&metadata.height<=32768?metadata.height:undefined,frameRate:[24,30,60].includes(metadata.frameRate)?metadata.frameRate:undefined,videoBitrate:[4000000,8000000,12000000,20000000].includes(metadata.videoBitrate)?metadata.videoBitrate:undefined,
      audioPaths, posterPath, audioMode: current.audioMode, duration: Number.isFinite(metadata.duration) ? metadata.duration : 0, transcriptionStatus: audioPaths.length ? !vault.key ? 'key-required' : library.settings.autoTranscribe ? 'pending' : 'ready' : 'silent', transcript: '',
      hash: fingerprint('recording', id), source: 'Grabación', name: 'Grabación · ' + new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' }).format(new Date()) });
    recording = null;
    controlsHidden=false;resizeLauncher();cue('saved');
    closeOverlay();
    broadcast();
    shareService.prepare(id).catch(console.error);
    if (audioPaths.length && vault.key && library.settings.autoTranscribe) transcribeRecording(id).catch(console.error);
    if (quitAfterRecording) { quitting = true; app.quit(); }
    return id;
  });
  register('recording-cancel', async (_event, id) => {
    if (recording?.id !== id) return;
    const file = recording.path;
    const audio = [...recording.audio.values()];
    recording = null;
    controlsHidden=false;resizeLauncher();
    closeOverlay();
    await fs.rm(file, { force: true });
    await Promise.all(audio.map(file => fs.rm(file, { force: true })));
    broadcast();
    if (quitAfterRecording) { quitting = true; app.quit(); }
  });
}

app.on('window-all-closed', () => {});
app.on('before-quit', event => {
  if (recording && !quitting) { event.preventDefault(); quitAfterRecording = true; recorderWindow?.webContents.send('stop-recording'); return; }
  quitting = true;
  clearInterval(pollTimer);
});
app.on('will-quit', () => globalShortcut.unregisterAll());
if (!smoke && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { launcherWindow?.show(); launcherWindow?.focus(); });
  app.whenReady().then(async () => {
    library = new Library(app.getPath('userData'));
    await library.load();
    releaseState=new ReleaseState(app.getPath('userData'));await releaseState.load();
    shareService=new ShareService(library,()=>{if(launcherWindow)broadcast();});
    fontLibrary=new FontLibrary(app.getPath('userData'));await fontLibrary.load();registerFonts(fontLibrary.snapshot());
    vault = new KeyVault(app.getPath('userData'), safeStorage); await vault.load();
    groq = new GroqTranscriber({ key: () => vault.key });
    for (const item of library.items) if (['pending', 'transcribing'].includes(item.transcriptionStatus)) item.transcriptionStatus = 'interrupted';
    nativeTheme.on('updated', broadcast);
    protocol.handle('shark', request => {
      const url = new URL(request.url);
      if (url.hostname === 'app') {
        const allowed = new Set(['index.html', 'launcher.html', 'overlay.html', 'recorder.html', 'setup.html', 'settings.html','settings.js','recordings.html', 'setup.js', 'recordings.js', 'locale.js', 'fonts.js','player.js','experience.js','styles.css', 'app.js', 'launcher.js', 'overlay.js', 'drawing.js', 'recorder.js', 'icons.js','tray-menu.html','tray-menu.js','welcome.html','welcome.js']);
        const file = url.pathname.slice(1);
        if(file.startsWith('user-fonts/')){const font=fontLibrary.get(file.slice('user-fonts/'.length));return font?net.fetch(pathToFileURL(font.path).href):new Response('Not found',{status:404});}
        if (file === 'fonts/Manrope.ttf') return net.fetch(pathToFileURL(path.join(root, 'assets', 'fonts', 'Manrope.ttf')).href);
        if (!allowed.has(file)) return new Response('Not found', { status: 404 });
        return net.fetch(pathToFileURL(path.join(__dirname, 'renderer', file)).href);
      }
      if (url.hostname === 'media') {
        const item = library.get(url.pathname.slice(1));
        if (item?.path && ['image', 'video'].includes(item.kind)) return mediaResponse(request, url.searchParams.has('poster') && item.posterPath ? { path: item.posterPath } : item);
      }
      return new Response('Not found', { status: 404 });
    });
    const allowPermission=(webContents,permission)=>Boolean(webContents)&&(
      (webContents===recorderWindow?.webContents&&['media','display-capture'].includes(permission))||
      ([setupWindow?.webContents,settingsWindow?.webContents].includes(webContents)&&permission==='media')||
      ([mainWindow?.webContents,recordingsWindow?.webContents].includes(webContents)&&permission==='fullscreen'));
    session.defaultSession.setPermissionCheckHandler(allowPermission);
    session.defaultSession.setPermissionRequestHandler((webContents,permission,callback)=>callback(allowPermission(webContents,permission)));
    session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
      try {
        if (request.frame !== recorderWindow?.webContents.mainFrame) return callback({});
        // The automated test records only Shark's own rendered content.
        if (smoke&&!smokeDesktopCapture) return callback({ video: mainWindow.webContents.mainFrame });
        const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
        const source = sources.find(s => s.id === selectedSource) || sources[0];
        callback(source ? { video: source, ...(request.audioRequested && ['system', 'both'].includes(preparedAudioMode) ? { audio: 'loopback' } : {}) } : {});
      } catch { callback({}); }
    });
    registerIPC();
    shortcutManager=new ShortcutManager(globalShortcut,{library:toggleMain,recorder:()=>openRecorder(false).catch(console.error),stop:()=>recorderWindow?.webContents.send('stop-recording'),controls:toggleRecordingControls,pause:()=>recorderWindow?.webContents.send('toggle-pause'),clipboard:()=>showPanel(),recordings:()=>openRecordings(),settings:()=>openSettings()},smoke);
    shortcuts=shortcutManager.install(library.settings.shortcuts,false);
    updateService=new UpdateService({packaged:app.isPackaged,portable:Boolean(process.env.PORTABLE_EXECUTABLE_FILE),factory:options=>new(require('electron-updater').NsisUpdater)(options),changed:()=>{if(launcherWindow)broadcast();},version:app.getVersion(),beforeInstall:async info=>{await releaseState.prepare(info);await openSettings();},busy:()=>Boolean(recording)||Boolean(screenshotSession)||transcriptionJobs.size>0||shareService.jobs.size>0});
    updateService.configure(library.settings,updateSource.repository);
    if (!smoke) {
      tray = new Tray(path.join(root,'assets','icon.ico'));
      tray.setToolTip('Shark');
      tray.on('right-click',()=>openTrayMenu().catch(console.error));
      tray.on('click', toggleMain);
    }
    await createMain();
    await createLauncher();
    if (!library.settings.setupComplete) await openSetup();
    else if(!smoke&&app.isPackaged&&releaseState.shouldShow(app.getVersion(),true))await openWelcome();
    if(process.env.SHARK_DEV_MODE==='1'&&!smoke&&!app.isPackaged){const stopWatch=require('./dev-reload.cjs').watchRenderer(path.join(__dirname,'renderer'),()=>Boolean(recording||screenshotSession),()=>{for(const win of windows)if(!win.isDestroyed())win.webContents.reloadIgnoringCache();});app.on('will-quit',stopWatch);}
    if(!smoke&&app.isPackaged&&library.settings.autoCheckUpdates)setTimeout(()=>updateService.check().catch(()=>{}),6000);
    if (smoke) await require('../scripts/smoke.cjs')({ app, mainWindow, launcherWindow, library,fontLibrary,shareService,updateService,releaseState,openWelcome,getWelcome:()=>welcomeWindow,useDesktopCapture:value=>{if(recording||screenshotSession)throw new Error('Termina la captura activa.');smokeDesktopCapture=value;broadcast();},openTrayMenu,getTrayMenu:()=>trayMenuWindow, openRecorder, showPanel, openSetup,openSettings,getSettings:()=>settingsWindow, getSetup: () => setupWindow, getRecordings: () => recordingsWindow, getRecorder: () => recorderWindow, getOverlay: () => overlayWindow, board, broadcast, root });
    else pollTimer = setInterval(() => { if (library.settings.setupComplete) pollClipboard(); library.purgeDeleted().catch(console.error); }, 900);
  }).catch(error => { console.error(error); quitting = true; app.exit(1); });
}
