const { contextBridge, ipcRenderer, webUtils } = require('electron');
const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);
contextBridge.exposeInMainWorld('shark', {
  state: () => invoke('state'),
  copy: id => invoke('copy', id),
  pin: id => invoke('pin', id),
  remove: id => invoke('remove', id),
  undoDelete: id => invoke('undo-delete', id),
  clear: () => invoke('clear'),
  importFiles: () => invoke('import-files'),
  dropFiles: files => invoke('drop-files', Array.from(files, file => webUtils.getPathForFile(file))),
  exportItem: id => invoke('export-item', id),
  prepareShare:id=>invoke('prepare-share',id),
  reveal: id => invoke('reveal', id),
  settings: value => invoke('settings', value),
  hide: () => invoke('hide'),
  minimize: () => invoke('minimize'),
  openRecorder: () => invoke('open-recorder'),
  openRecordings: id => invoke('open-recordings', id),
  openSetup: () => invoke('open-setup'),
  openSettings:()=>invoke('open-settings'),
  trayAction:action=>invoke('tray-action',action),
  onTrayMenuOpen:callback=>ipcRenderer.on('tray-menu-open',callback),
  importFonts:()=>invoke('import-fonts'),
  removeFont:id=>invoke('remove-font',id),
  shortcutCapture:active=>invoke('shortcut-capture',active),
  hideRecording:()=>invoke('hide-recording'),
  toggleControls:()=>invoke('toggle-controls'),
  recordingStatus:phase=>invoke('recording-status',phase),
  saveCredentials:key=>invoke('save-credentials',key),
  storageInfo:()=>invoke('storage-info'),
  openDataFolder:()=>invoke('open-data-folder'),
  dismissNews:show=>invoke('dismiss-news',show),
  checkUpdates:()=>invoke('check-updates'),
  downloadUpdate:()=>invoke('download-update'),
  installUpdate:()=>invoke('install-update'),
  feedback:name=>invoke('feedback',name),
  onSound:callback=>{const handler=(_event,value)=>callback(value);ipcRenderer.on('sound',handler);return()=>ipcRenderer.removeListener('sound',handler);},
  onPause:callback=>{const handler=()=>callback();ipcRenderer.on('toggle-pause',handler);return()=>ipcRenderer.removeListener('toggle-pause',handler);},
  openGroqHelp: () => invoke('open-groq-help'),
  completeSetup: (value, key) => invoke('setup-complete', value, key),
  verifyGroq: key => invoke('verify-groq', key),
  transcribe: id => invoke('transcribe', id),
  copyTranscript: id => invoke('copy-transcript', id),
  exportTranscript: id => invoke('export-transcript', id),
  launcherToggle: () => invoke('launcher-toggle'),
  launcherAction: action => invoke('launcher-action', action),
  launcherPosition: () => invoke('launcher-position'),
  launcherMove: (position, persist = false) => invoke('launcher-move', position, persist),
  annotationState: () => invoke('annotation-state'),
  annotationConfigure: value => invoke('annotation-configure', value),
  annotationDraft: value => invoke('annotation-draft', value),
  annotationCommit: value => invoke('annotation-commit', value),
  annotationUndo: () => invoke('annotation-undo'),
  annotationClear: () => invoke('annotation-clear'),
  annotationErase: index => invoke('annotation-erase', index),
  annotationSelect: index => invoke('annotation-select', index),
  annotationMove: value => invoke('annotation-move', value),
  onAnnotations: callback => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('annotations-changed', handler);
    return () => ipcRenderer.removeListener('annotations-changed', handler);
  },
  onLauncher: callback => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('launcher-changed', handler);
    return () => ipcRenderer.removeListener('launcher-changed', handler);
  },
  onNavigate: callback => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('navigate', handler);
    return () => ipcRenderer.removeListener('navigate', handler);
  },
  onStart: callback => {
    const handler = () => callback();
    ipcRenderer.on('start-recording', handler);
    return () => ipcRenderer.removeListener('start-recording', handler);
  },
  closeRecorder: () => invoke('close-recorder'),
  sources: () => invoke('sources'),
  selectSource: id => invoke('select-source', id),
  recordingStart: () => invoke('recording-start'),
  videoDimensions:(width,height,resolution)=>invoke('video-dimensions',width,height,resolution),
  captureSettings:value=>invoke('recording-settings',value),
  screenshotStart:()=>invoke('screenshot-start'),
  screenshotFinish:(id,data)=>invoke('screenshot-finish',id,data),
  screenshotCancel:()=>invoke('screenshot-cancel'),
  recordingPrepare: mode => invoke('recording-prepare', mode),
  recordingChunk: (id, chunk) => invoke('recording-chunk', id, chunk),
  recordingAudio: (id, index, chunk) => invoke('recording-audio', id, index, chunk),
  recordingFinish: (id, metadata) => invoke('recording-finish', id, metadata),
  recordingCancel: id => invoke('recording-cancel', id),
  drag: id => ipcRenderer.send('drag', id),
  onSelectRecording: callback => {
    const handler = (_event, value) => callback(value); ipcRenderer.on('select-recording', handler);
    return () => ipcRenderer.removeListener('select-recording', handler);
  },
  onState: callback => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('state-changed', handler);
    return () => ipcRenderer.removeListener('state-changed', handler);
  },
  onStop: callback => {
    const handler = () => callback();
    ipcRenderer.on('stop-recording', handler);
    return () => ipcRenderer.removeListener('stop-recording', handler);
  }
});
