const AUDIO_MODES = new Set(['none', 'microphone', 'system', 'both']);
const VOICE_LANGUAGES = new Set(['auto', 'es', 'en', 'fr', 'de', 'it', 'pt', 'ca', 'ja', 'zh']);
const { validateShortcuts } = require('./shortcuts.cjs');
const {THEMES}=require('./themes.cjs');
function preferences(value) {
  if (!value || typeof value !== 'object') throw new Error('Ajustes no válidos.');
  const next = {};
  for (const key of ['captureClipboard', 'autoTranscribe', 'startWithWindows', 'animations', 'launcherAlwaysOnTop', 'soundEffects', 'navigationSounds', 'recordingSounds', 'soundsWhileRecording', 'hideControlsOnStart', 'showPreviewAfterRecord', 'showSizes', 'captureDuringRecording', 'echoCancellation', 'noiseSuppression', 'autoCheckUpdates', 'autoDownloadUpdates', 'allowPrerelease']) if (typeof value[key] === 'boolean') next[key] = value[key];
  if (value.uiLanguage !== undefined) { if (!['es', 'en'].includes(value.uiLanguage)) throw new Error('Idioma de interfaz no válido.'); next.uiLanguage = value.uiLanguage; }
  if (value.voiceLanguage !== undefined) { if (!VOICE_LANGUAGES.has(value.voiceLanguage)) throw new Error('Idioma de voz no válido.'); next.voiceLanguage = value.voiceLanguage; }
  if (value.appearance !== undefined) { if (!THEMES.some(theme=>theme.id===value.appearance)) throw new Error('Aspecto no válido.'); next.appearance = value.appearance; }
  if(value.customBackground!==undefined){if(typeof value.customBackground!=='string'||value.customBackground&&!/^#[a-f\d]{6}$/i.test(value.customBackground))throw new Error('Color de fondo no válido.');next.customBackground=value.customBackground.toLowerCase();}
  if (value.audioMode !== undefined) { if (!AUDIO_MODES.has(value.audioMode)) throw new Error('Modo de audio no válido.'); next.audioMode = value.audioMode; }
  if (value.microphoneId !== undefined) { if (typeof value.microphoneId !== 'string' || value.microphoneId.length > 512) throw new Error('Micrófono no válido.'); next.microphoneId = value.microphoneId; }
  if (value.frameRate !== undefined) { if (![24, 30, 60].includes(value.frameRate)) throw new Error('Frecuencia no válida.'); next.frameRate = value.frameRate; }
  const enums = { videoResolution: ['native','720','1080','1440','2160'], accent: ['sand','blue','white'], groqModel: ['whisper-large-v3-turbo','whisper-large-v3'], videoBitrate: [4000000,8000000,12000000,20000000], audioBitrate: [64000,128000,192000], maxHistory: [50,100,250,500,1000], previewLines: [1,2,3,4], launcherScale: [1,1.25,1.5,1.75,2], uiScale: [.9,1,1.1,1.2] };
  for (const [key, options] of Object.entries(enums)) if (value[key] !== undefined) { if (!options.includes(value[key])) throw new Error('Valor no válido: ' + key); next[key] = value[key]; }
  for (const [key, minimum, maximum] of [['launcherOpacity',.4,1],['soundVolume',0,1],['microphoneGain',0,1.5],['systemGain',0,1.5]]) if (value[key] !== undefined) { if (!Number.isFinite(value[key]) || value[key] < minimum || value[key] > maximum) throw new Error('Valor no válido: ' + key); next[key] = value[key]; }
  if (value.transcriptionPrompt !== undefined) { if (typeof value.transcriptionPrompt !== 'string' || value.transcriptionPrompt.length > 800) throw new Error('El contexto admite hasta 800 caracteres.'); next.transcriptionPrompt = value.transcriptionPrompt; }
  if (value.updateRepository !== undefined) { const repository = String(value.updateRepository).trim().replace(/^https:\/\/github\.com\//,'').replace(/\/$/,'').replace(/\.git$/,''); if (repository && !/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Escribe el repositorio como propietario/nombre.'); next.updateRepository = repository; }
  if (value.shortcuts !== undefined) next.shortcuts = validateShortcuts(value.shortcuts);
  return next;
}
const isCredentialText = (text, key = '') => /\bgsk_[A-Za-z0-9_-]{16,}\b/.test(text) || Boolean(key && text.includes(key));
module.exports = { preferences, isCredentialText };
