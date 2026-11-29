import { fin, icon, escapeHTML as esc } from './icons.js';
import { applyState, t } from './locale.js';
const api=window.shark,$=s=>document.querySelector(s);
let state=await api.state(), values={...state.settings}, step=0, key='', clearKey=false, devices=[], error='', busy=false;
function option(value,label,selected){return `<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;}
function render(){
  const voice=[['auto','Detectar automáticamente'],['es','Español'],['en','Inglés'],['fr','Français'],['de','Deutsch'],['it','Italiano'],['pt','Português'],['ca','Català'],['ja','日本語'],['zh','中文']];
  const audio=[['none','Sin audio'],['microphone','Mi micrófono'],['system','Solo ordenador'],['both','Micrófono y ordenador']];
  const content=[
    `<span class="setup-eyebrow">Bienvenido a Shark</span><h1>Un espacio para tus ideas.</h1><p class="setup-intro">Vamos a dejarlo a tu manera.</p><label class="form-label" for="ui-language">Idioma de la interfaz</label><select id="ui-language" class="form-select">${option('es','Español',values.uiLanguage)}${option('en','English',values.uiLanguage)}</select><label class="form-label" for="voice-language">Idioma de tu voz</label><select id="voice-language" class="form-select">${voice.map(([v,l])=>option(v,l,values.voiceLanguage)).join('')}</select><label class="form-label" for="appearance">Aspecto</label><select id="appearance" class="form-select">${state.themes.map(theme=>option(theme.id,theme.name,values.appearance)).join('')}</select>`,
    `<span class="setup-eyebrow">GroqCloud</span><h1>Transcripción con Groq</h1><p class="setup-intro">Opcional. Puedes añadirla después.</p><label class="form-label" for="groq-key">API key de Groq</label><input class="form-input" type="password" id="groq-key" value="${esc(key)}" autocomplete="off" spellcheck="false" placeholder="${state.hasGroqKey?'Clave guardada. Déjalo vacío para conservarla.':'gsk_…'}"><div class="key-actions"><button id="verify-key" class="text-button" ${busy?'disabled':''}>${busy?'Comprobando…':'Comprobar clave'}</button>${state.hasGroqKey?'<button id="clear-key" class="text-button">Eliminar clave guardada</button>':''}</div><div class="groq-guide"><strong>Cómo obtener mi API key</strong><p>1. Abre GroqCloud e inicia sesión.</p><p>2. En API Keys, pulsa Create API Key.</p><p>3. Copia la clave y pégala aquí.</p><button id="groq-help" class="small-button">${icon('arrow')}GroqCloud · API Keys</button></div><label class="check-label"><input id="auto-transcribe" type="checkbox" ${values.autoTranscribe?'checked':''}>Enviar el audio a Groq al terminar</label><p class="setup-fine">Solo se envía el audio para transcribirlo. El vídeo permanece local.</p><p class="setup-fine">Se guarda cifrada con Windows.</p>`,
    `<span class="setup-eyebrow">Audio y arranque</span><h1>A tu manera.</h1><label class="form-label" for="audio-mode">Qué quieres grabar</label><select id="audio-mode" class="form-select">${audio.map(([v,l])=>option(v,l,values.audioMode)).join('')}</select><label class="form-label" for="microphone-device">Micrófono</label><select id="microphone-device" class="form-select">${option('','Micrófono predeterminado',values.microphoneId)}${values.microphoneId&&!devices.some(d=>d.deviceId===values.microphoneId)?option(values.microphoneId,'Micrófono guardado',values.microphoneId):''}${devices.map(d=>option(d.deviceId,d.label,values.microphoneId)).join('')}</select><button id="detect-mics" class="text-button">Detectar micrófonos</button><label class="check-label startup-check"><input id="start-windows" type="checkbox" ${values.startWithWindows?'checked':''}>Iniciar Shark con Windows</label><p class="setup-fine">Puedes cambiar todo esto desde Ajustes.</p>`
  ];
  $('#setup-steps').innerHTML=['Idioma y aspecto','Transcripciones','Audio y arranque'].map((label,index)=>`<div class="setup-step ${index===step?'active':''} ${index<step?'complete':''}" ${index===step?'aria-current="step"':''}><span>${index<step?'✓':index+1}</span>${label}</div>`).join('');
  $('#setup-content').innerHTML=content[step]+`<p id="setup-error" class="form-error" role="status">${esc(error)}</p>`;
  $('#setup-back').hidden=step===0;$('#setup-progress').textContent=`${step+1} / 3`;$('#setup-next').textContent=step===2?'Terminar configuración':'Continuar';$('#setup-next').disabled=busy;
  applyState({...state,settings:values,effectiveAppearance:values.appearance==='system'?matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light':values.appearance});
}
document.addEventListener('change',event=>{
  const ids={'ui-language':'uiLanguage','voice-language':'voiceLanguage','appearance':'appearance','audio-mode':'audioMode','microphone-device':'microphoneId'};
  if(ids[event.target.id])values[ids[event.target.id]]=event.target.value;
  if(event.target.id==='auto-transcribe')values.autoTranscribe=event.target.checked;
  if(event.target.id==='start-windows')values.startWithWindows=event.target.checked;
  if(['ui-language','appearance'].includes(event.target.id))render();
});
document.addEventListener('input',event=>{if(event.target.id==='groq-key'){key=event.target.value;clearKey=false;}});
document.addEventListener('click',async event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.id==='setup-close'){api.hide();return;}
  if(button.id==='groq-help'){api.openGroqHelp();return;}
  if(button.id==='setup-back'){step--;error='';render();return;}
  if(button.id==='clear-key'){key='';clearKey=true;state.hasGroqKey=false;render();return;}
  if(button.id==='verify-key'){busy=true;error='';render();try{await api.verifyGroq(key.trim());error=t('Clave válida');}catch(e){error=e.message;}busy=false;render();return;}
  if(button.id==='detect-mics'){
    try{const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});stream.getTracks().forEach(track=>track.stop());devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId!=='default');error='';}catch(e){error=e.message;}render();return;
  }
  if(button.id==='setup-next'){
    if(step<2){step++;error='';render();return;}
    busy=true;render();try{await api.completeSetup(values,clearKey?'':key.trim()||undefined);key='';}catch(e){busy=false;error=e.message;render();}
  }
});
$('#setup-mark').innerHTML=fin;$('#setup-close').innerHTML=icon('close');render();
