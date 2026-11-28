import { icon, escapeHTML as esc } from './icons.js';
import { paintAnnotations } from './drawing.js';
import { applyState, t } from './locale.js';
import {installFeedback} from './experience.js';
import {syncFonts} from './fonts.js';
const api = window.shark, $ = s => document.querySelector(s);
const video = $('#capture-source'), canvas = $('#record-canvas'), context = canvas.getContext('2d', { alpha: false });
let settings, mic = true, recorder, capture, micStream, canvasStream, id, chunks = Promise.resolve();
let busy = false, startedAt = 0, pausedAt = 0, pausedDuration = 0, writeError = null, timerInterval, paintInterval;
let audioMode='microphone', microphoneId='', audioContext, mixedAudio, audioRecorder, audioInterval, audioIndex=0, audioChunks=Promise.resolve(), audioStops=[];
let preferenceStamp='';
let importedFonts=[];
let annotations = { tool: 'pointer', color: '#edc78d', size: 3, shapes: [], draft: null };
const tools = [['pointer', 'Ratón · interactuar con la pantalla'], ['select','Seleccionar y mover'], ['pen', 'Lápiz libre'], ['arrow', 'Flecha'], ['line', 'Línea'], ['rect', 'Rectángulo · Shift para cuadrado'], ['ellipse', 'Círculo'], ['triangle', 'Triángulo'], ['text', 'Texto'], ['eraser', 'Borrar anotación']];
const colors = [['cream', '#edc78d', 'Arena'], ['red', '#ef897d', 'Coral'], ['blue', '#83b9e8', 'Azul'], ['green', '#a6c59b', 'Verde'], ['white', '#f1ede4', 'Blanco']];
function note(text, error = false) { $('#recorder-note').textContent = text; $('#recorder-note').classList.toggle('error', error); }
function renderTools() {
  $('#annotation-tools').innerHTML = tools.map(([name, label]) => `<button class="recorder-tool ${annotations.tool === name ? 'active' : ''}" data-tool="${name}" title="${label}" aria-label="${label}" aria-pressed="${annotations.tool === name}">${icon(name)}</button>`).join('') + '<span class="toolbar-divider"></span>' + colors.map(([name, hex, label]) => `<button class="color-swatch color-${name} ${annotations.color === hex ? 'active' : ''}" data-color="${hex}" title="${label}" aria-label="Color ${label}" aria-pressed="${annotations.color === hex}"></button>`).join('') + `<select id="stroke-size" class="stroke-select" title="Grosor" aria-label="Grosor">${[1,2,3,4,5,6,8,10,12,16].map(size => `<option value="${size}" ${annotations.size === size ? 'selected' : ''}>${size}</option>`).join('')}</select><span class="toolbar-divider"></span><button id="undo-annotation" class="recorder-tool" title="Deshacer · Ctrl Z" aria-label="Deshacer">${icon('undo')}</button><button id="clear-annotations" class="recorder-tool" title="Limpiar anotaciones" aria-label="Limpiar anotaciones">${icon('trash')}</button>`;
  const selected=annotations.shapes[annotations.selected];$('#text-tools').hidden=!(annotations.tool==='text'||selected?.type==='text');
  const fontOptions=[...['Manrope','Arial','Georgia','Verdana','Consolas','Times New Roman','Segoe UI'].map(name=>({family:name,name})),...importedFonts];
  $('#text-tools').innerHTML=`<span class="text-tools-label">Tipografía</span><select id="text-font" title="Tipografía" aria-label="Tipografía">${fontOptions.map(font=>`<option value="${esc(font.family)}" ${font.family===annotations.textFont?'selected':''}>${esc(font.name)}</option>`).join('')}</select><select id="text-size" title="Tamaño" aria-label="Tamaño">${[8,10,12,14,16,18,20,24,28,32,36,48,60,72,96,120,144].map(size=>`<option ${size===annotations.textSize?'selected':''}>${size}</option>`).join('')}</select><button id="text-bold" class="recorder-tool ${annotations.bold?'active':''}" title="Negrita" aria-label="Negrita" aria-pressed="${annotations.bold}">${icon('bold')}</button>`;
}
function update() {
  $('#recorder-close').innerHTML = icon(recorder?'minus':'close');$('#recorder-close').title=recorder?'Ocultar controles':'Cerrar';$('#recorder-close').setAttribute('aria-label',recorder?'Ocultar controles':'Cerrar');$('#screen').innerHTML = icon('monitor'); $('#recorder-grip').innerHTML = icon('grip');
  $('#microphone').innerHTML = icon(audioMode==='none'?'micOff':audioMode==='system'?'monitor':'mic'); $('#microphone').classList.toggle('active', audioMode!=='none'); $('#microphone').title=t(({none:'Sin audio',microphone:'Mi micrófono',system:'Solo ordenador',both:'Micrófono y ordenador'})[audioMode]);
  $('#record-options').innerHTML = recorder ? icon(pausedAt ? 'play' : 'pause') : icon('settings');
  $('#record-options').setAttribute('aria-label', recorder ? pausedAt ? 'Reanudar' : 'Pausar' : 'Opciones');
  $('#record-options').title = recorder ? pausedAt ? 'Reanudar' : 'Pausar' : 'Opciones';
  $('#record-start').innerHTML = recorder ? `${icon('stop')}Terminar` : `${icon('video')}Grabar`;
  $('#record-start').classList.toggle('is-recording', Boolean(recorder));
  for (const name of ['screen', 'microphone']) $('#' + name).disabled = busy || Boolean(recorder);
  $('#record-start').disabled = busy; $('#record-options').disabled = busy; $('#recorder-close').disabled = busy;
  $('#timer').hidden = !recorder; $('#annotation-tools').hidden = !recorder;
  if(!recorder)$('#text-tools').hidden=true;
  if (recorder) renderTools();
}
function closePopup() { $('#recorder-popup').hidden = true; $('#screen').setAttribute('aria-expanded', 'false'); }
function cleanup() {
  clearInterval(timerInterval); clearInterval(paintInterval);
  clearInterval(audioInterval);audioContext?.close().catch(()=>{});audioContext=null;mixedAudio=null;audioRecorder=null;
  [capture, micStream, canvasStream].forEach(stream => stream?.getTracks().forEach(track => track.stop()));
  video.srcObject = null; capture = micStream = canvasStream = recorder = null; id = null;
  busy = false; pausedAt = pausedDuration = 0; update();
}
function paint() { if (video.readyState < 2) return; context.drawImage(video, 0, 0, canvas.width, canvas.height); paintAnnotations(context, annotations, canvas.width, canvas.height); }
function startAudioSegment(){
  if(!mixedAudio?.getAudioTracks().length)return;
  const index=audioIndex++,segment=new MediaRecorder(mixedAudio,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:64000});audioRecorder=segment;
  audioStops.push(new Promise(resolve=>{segment.onstop=resolve;}));
  segment.ondataavailable=event=>{if(!event.data.size)return;const recordingId=id;audioChunks=audioChunks.then(async()=>{try{await api.recordingAudio(recordingId,index,await event.data.arrayBuffer());}catch(error){writeError=error;stop();}});};
  segment.onerror=()=>{writeError=new Error('No se ha podido guardar el audio.');stop();};segment.start(1000);
}
async function start() {
  if (busy || recorder || !settings) return;
  busy = true; update(); closePopup();
  try {
    note('Preparando…');
    if(await api.feedback('start'))await new Promise(resolve=>setTimeout(resolve,180));
    await api.recordingPrepare(audioMode);
    capture = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: settings.frameRate, max: settings.frameRate } }, audio: ['system','both'].includes(audioMode) });
    if(['system','both'].includes(audioMode)&&!capture.getAudioTracks().length)throw new Error('Windows no ha proporcionado audio del ordenador. Prueba otro modo de audio.');
    if (['microphone','both'].includes(audioMode)) {
      try { micStream = await navigator.mediaDevices.getUserMedia({ audio: { ...(microphoneId?{deviceId:{exact:microphoneId}}:{}),echoCancellation: settings.echoCancellation, noiseSuppression: settings.noiseSuppression }, video: false }); }
      catch { throw new Error('Activa el acceso al micrófono en Windows o desactívalo en la barra.'); }
    }
    video.srcObject = capture; await video.play(); await document.fonts.ready;
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    if (!canvas.width || !canvas.height) throw new Error('La pantalla no ha proporcionado una imagen.');
    id = await api.recordingStart(); annotations = await api.annotationState();
    paint(); canvasStream = canvas.captureStream(settings.frameRate);
    const audioSources=[capture,micStream].filter(source=>source?.getAudioTracks().length);
    if(audioSources.length){audioContext=new AudioContext();const destination=audioContext.createMediaStreamDestination();for(const source of audioSources){const node=audioContext.createMediaStreamSource(new MediaStream(source.getAudioTracks())),gain=audioContext.createGain();gain.gain.value=(source===micStream?settings.microphoneGain:settings.systemGain)*(audioSources.length>1?.65:1);node.connect(gain).connect(destination);}await audioContext.resume();mixedAudio=destination.stream;}
    const stream = new MediaStream([...canvasStream.getVideoTracks(), ...(mixedAudio?.getAudioTracks() || [])]);
    const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error('Este equipo no admite grabación WebM.');
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: settings.videoBitrate, audioBitsPerSecond: settings.audioBitrate });
    chunks = Promise.resolve(); writeError = null;
    recorder.ondataavailable = event => {
      if (!event.data.size) return;
      const recordingId = id;
      chunks = chunks.then(async () => {
        if (writeError) return;
        try { await api.recordingChunk(recordingId, await event.data.arrayBuffer()); }
        catch (error) { writeError = error; if (recorder?.state !== 'inactive') recorder?.stop(); }
      });
    };
    recorder.onstop = async () => {
      busy = true; update(); note('Guardando…');
      await api.recordingStatus('saving');
      const recordingId = id;
      try { clearInterval(audioInterval);if(audioRecorder?.state!=='inactive')audioRecorder?.stop();await Promise.all(audioStops);await audioChunks;await chunks; if (writeError) throw writeError;
        const poster=await new Promise(resolve=>{const thumbnail=document.createElement('canvas');thumbnail.width=640;thumbnail.height=Math.round(canvas.height*640/canvas.width);thumbnail.getContext('2d').drawImage(canvas,0,0,thumbnail.width,thumbnail.height);thumbnail.toBlob(resolve,'image/jpeg',.8);});
        await api.recordingFinish(recordingId,{duration:Math.max(0,((pausedAt||Date.now())-startedAt-pausedDuration)/1000),poster:poster?await poster.arrayBuffer():undefined});note('Guardado en Vídeos. Un clic para copiar.');if(settings.showPreviewAfterRecord)await api.openRecordings(recordingId); }
      catch (error) { await api.recordingCancel(recordingId).catch(() => {}); note('No se ha podido guardar: ' + error.message, true); }
      finally { cleanup(); }
    };
    recorder.onerror = () => { writeError = new Error('El codificador ha interrumpido la grabación.'); if (recorder?.state !== 'inactive') recorder?.stop(); };
    capture.getVideoTracks()[0].addEventListener('ended', stop, { once: true });
    audioIndex=0;audioChunks=Promise.resolve();audioStops=[];startAudioSegment();audioInterval=setInterval(()=>{if(audioRecorder?.state==='recording'){audioRecorder.stop();startAudioSegment();}},120000);
    recorder.start(1000); paintInterval = setInterval(paint, 1000 / settings.frameRate); startedAt = Date.now();
    timerInterval = setInterval(() => {
      const seconds = Math.floor(((pausedAt || Date.now()) - startedAt - pausedDuration) / 1000);
      $('#timer').innerHTML = `<span class="timer-dot"></span>${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    }, 250);
    $('#timer').innerHTML = '<span class="timer-dot"></span>00:00';
    await api.recordingStatus('recording');
    note(t(({none:'Sin audio',microphone:'Mi micrófono',system:'Solo ordenador',both:'Micrófono y ordenador'})[audioMode])+' · Esc → ratón · Ctrl Shift 0 → terminar');
    busy = false; update();if(settings.hideControlsOnStart)await api.hideRecording();
  } catch (error) { if (id) await api.recordingCancel(id).catch(() => {}); cleanup(); note(error.message || 'No se ha podido iniciar.', true); }
}
function stop() { if (!recorder || recorder.state === 'inactive' || busy) return; busy = true; update(); recorder.stop(); }
$('#record-start').addEventListener('click', () => recorder ? stop() : start());
$('#recorder-close').addEventListener('click', () => recorder?api.hideRecording():api.closeRecorder());
$('#microphone').addEventListener('click', () => showOptions());
$('#screen').addEventListener('click', async () => {
  try {
    if (!$('#recorder-popup').hidden) { closePopup(); return; }
    const sources = await api.sources();
    $('#recorder-popup').innerHTML = sources.map(s => `<button class="source-option" data-source="${esc(s.id)}">${icon('monitor')}${esc(s.name)}${s.selected ? icon('check', 'selected-check') : ''}</button>`).join('');
    $('#recorder-popup').hidden = false; $('#screen').setAttribute('aria-expanded', 'true');
  } catch (error) { note(error.message, true); }
});
$('#recorder-popup').addEventListener('click', async event => {
  const source = event.target.closest('[data-source]'); if (!source) return;
  try { await api.selectSource(source.dataset.source); closePopup(); note(source.textContent.trim() + ' · WebM'); } catch (error) { note(error.message, true); }
});
$('#record-options').addEventListener('click', async () => {
  if (recorder) {
    if (recorder.state === 'recording') { recorder.pause();if(audioRecorder?.state==='recording')audioRecorder.pause();pausedAt = Date.now();await api.recordingStatus('paused');api.feedback('pause');note('En pausa'); }
    else if (recorder.state === 'paused') { recorder.resume();if(audioRecorder?.state==='paused')audioRecorder.resume();pausedDuration += Date.now() - pausedAt; pausedAt = 0;await api.recordingStatus('resumed');api.feedback('resume');note('Grabando · Esc vuelve al ratón'); }
    update(); return;
  }
  showOptions();
});
async function showOptions(){if(!$('#recorder-popup').hidden){closePopup();return;}const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId!=='default');$('#recorder-popup').innerHTML=`<div class="recorder-popup-row"><label for="record-audio">Qué quieres grabar</label><select id="record-audio">${[['none','Sin audio'],['microphone','Mi micrófono'],['system','Solo ordenador'],['both','Micrófono y ordenador']].map(([mode,label])=>`<option value="${mode}" ${mode===audioMode?'selected':''}>${label}</option>`).join('')}</select></div><div class="recorder-popup-row"><label for="record-input">Micrófono</label><select id="record-input"><option value="">Micrófono predeterminado</option>${devices.map((d,i)=>`<option value="${esc(d.deviceId)}" ${d.deviceId===microphoneId?'selected':''}>${esc(d.label||'Micrófono '+(i+1))}</option>`).join('')}</select></div><div class="recorder-popup-row"><label for="record-fps">Movimiento</label><select id="record-fps"><option value="30" ${settings.frameRate===30?'selected':''}>30 fps</option><option value="60" ${settings.frameRate===60?'selected':''}>60 fps</option></select></div>`;$('#recorder-popup').hidden=false;}
$('#recorder-popup').addEventListener('change', event => { if (event.target.id === 'record-fps') settings.frameRate = Number(event.target.value);if(event.target.id==='record-audio'){audioMode=event.target.value;update();}if(event.target.id==='record-input')microphoneId=event.target.value; });
$('#annotation-tools').addEventListener('click', async event => {
  const button = event.target.closest('button'); if (!button) return;
  try {
    if (button.dataset.tool) annotations = await api.annotationConfigure({ tool: button.dataset.tool });
    if (button.dataset.color) annotations = await api.annotationConfigure({ color: button.dataset.color });
    if (button.id === 'undo-annotation') annotations = await api.annotationUndo();
    if (button.id === 'clear-annotations') annotations = await api.annotationClear();
    renderTools();
  } catch (error) { note(error.message, true); }
});
$('#annotation-tools').addEventListener('change', async event => { if (event.target.id === 'stroke-size') { try { annotations = await api.annotationConfigure({ size: Number(event.target.value) }); } catch (error) { note(error.message, true); } } });
$('#text-tools').addEventListener('change',async event=>{const value=event.target.id==='text-font'?{textFont:event.target.value}:{textSize:Number(event.target.value)};try{annotations=await api.annotationConfigure(value);renderTools();}catch(e){note(e.message,true);}});
$('#text-tools').addEventListener('click',async event=>{if(event.target.closest('#text-bold')){annotations=await api.annotationConfigure({bold:!annotations.bold});renderTools();}});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { if (recorder) api.annotationConfigure({ tool: 'pointer' }); else if (!$('#recorder-popup').hidden) closePopup(); else if (!busy) api.closeRecorder(); }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && recorder) { event.preventDefault(); api.annotationUndo(); }
});
api.onStop(stop); api.onStart(start);
api.onPause(()=>$('#record-options').click());installFeedback(api);
api.onAnnotations(value => { const changed = ['tool','color','size','textFont','textSize','bold','selected'].some(key=>value[key]!==annotations[key]); annotations = value; if (changed && recorder) renderTools(); });
function syncPreferences(value){applyState(value);const fontsChanged=JSON.stringify(importedFonts)!==JSON.stringify(value.fonts||[]);importedFonts=value.fonts||[];if(fontsChanged)syncFonts(importedFonts).then(()=>{if(recorder)renderTools();});const stamp=JSON.stringify(value.settings);if(stamp!==preferenceStamp&&!busy&&!recorder){preferenceStamp=stamp;settings={...value.settings};audioMode=settings.audioMode;microphoneId=settings.microphoneId;update();}}
api.onState(syncPreferences);
api.state().then(value => {syncPreferences(value);note('Pulsa Grabar para empezar');}).catch(error => note(error.message, true));
