import {fin,icon,filledIcon,escapeHTML as esc} from './icons.js';
import {applyState,t} from './locale.js';
import {installFeedback} from './experience.js';
const api=window.shark,$=s=>document.querySelector(s);
let extraThemesOpen=false;
let state=await api.state(),section='general',query='',scope='all',capturing=null,devices=[],storage=null,saveQueue=Promise.resolve();
const options=(...pairs)=>pairs;
const sections=[
 {id:'general',title:'General',symbol:'settings',description:'El comportamiento de Shark en tu equipo.',fields:[
 ['uiLanguage','Idioma de la interfaz','Los textos de la aplicación.','select',options(['es','Español'],['en','English'])],
 ['startWithWindows','Iniciar con Windows','Abre la aleta al entrar en tu sesión.','bool'],
 ['launcherAlwaysOnTop','Mantener la aleta encima','Acceso a Shark sobre las demás aplicaciones.','bool'],
 ['firstRun','Asistente inicial','Vuelve a configurar idiomas, audio y Groq.','action','setup']
 ]},
 {id:'appearance',title:'Apariencia',symbol:'brush',description:'Un espacio pequeño, a tu manera.',fields:[
 ['appearance','Tema de la aplicación','Fondos, textos y acentos coordinados. Se guarda automáticamente.','themes'],
 ['customBackground','Fondo personalizado','Los textos y superficies se adaptan para conservar el contraste.','background'],
 ['accent','Color de acento','El color de botones, foco y selección.','select',options(['sand','Según el tema'],['blue','Azul'],['white','Blanco'])],
 ['uiScale','Escala de interfaz','Tamaño de los paneles y sus controles.','select',options([.9,'90 %'],[1,'100 %'],[1.1,'110 %'],[1.2,'120 %'])],
 ['launcherScale','Tamaño de la aleta','Amplía la aleta y sus opciones sin cambiar el tamaño de los paneles.','select',options([1,'100 %'],[1.25,'125 %'],[1.5,'150 %'],[1.75,'175 %'],[2,'200 %'])],
 ['animations','Animaciones','Despliegue de la aleta y transiciones.','bool'],
 ['launcherOpacity','Opacidad de la aleta','Mantén el escritorio visible detrás.','range',[.4,1,.05]],
 ['customFonts','Fuentes de texto','Las fuentes importadas solo se usan dentro de Shark.','fonts']
 ]},
 {id:'shortcuts',title:'Atajos',symbol:'keyboard',description:'Pulsa un atajo y escribe tu combinación. Supr lo desactiva.',fields:[
 ...[['library','Mostrar la aleta'],['recorder','Abrir grabador'],['stop','Terminar grabación'],['controls','Mostrar u ocultar controles'],['pause','Pausar o reanudar'],['clipboard','Abrir Portapapeles'],['recordings','Abrir Grabaciones'],['settings','Abrir Configuración']].map(([key,label])=>[key,label,'Atajo global, también fuera de Shark.','shortcut']),
 ['resetShortcuts','Restablecer atajos','Recupera las combinaciones originales.','action','reset-shortcuts']
 ]},
 {id:'recording',title:'Grabación',symbol:'video',description:'Calidad, controles y resultado de la captura.',fields:[
 ['frameRate','Fotogramas por segundo','Más fotogramas requieren más recursos.','select',options([24,'24 fps'],[30,'30 fps'],[60,'60 fps'])],
 ['videoResolution','Resolución de vídeo','Reduce el tamaño sin ampliar la imagen original.','select',options(['native','Original'],['720','720p'],['1080','1080p'],['1440','1440p'],['2160','4K'])],
 ['videoBitrate','Calidad de vídeo','Objetivo de bitrate para el formato WebM.','select',options([4000000,'4 Mbps'],[8000000,'8 Mbps'],[12000000,'12 Mbps'],[20000000,'20 Mbps'])],
 ['hideControlsOnStart','Ocultar controles al empezar','La aleta mantiene el contador y permite recuperarlos.','bool'],
 ['showPreviewAfterRecord','Abrir la previsualización al terminar','Muestra el vídeo y su transcripción.','bool']
 ]},
 {id:'audio',title:'Audio',symbol:'mic',description:'Elige qué se escucha y cómo se mezcla.',fields:[
 ['audioMode','Fuente de audio','Se puede cambiar también desde el grabador.','select',options(['none','Sin audio'],['microphone','Mi micrófono'],['system','Solo ordenador'],['both','Micrófono y ordenador'])],
 ['microphoneId','Micrófono','Detecta los dispositivos para ver sus nombres.','device'],
 ['audioBitrate','Calidad de audio','Bitrate de la pista incluida en el vídeo.','select',options([64000,'64 kbps'],[128000,'128 kbps'],[192000,'192 kbps'])],
 ['echoCancellation','Cancelación de eco','Reduce el sonido de los altavoces en el micrófono.','bool'],
 ['noiseSuppression','Reducción de ruido','Procesamiento del micrófono para voz.','bool'],
 ['microphoneGain','Volumen del micrófono','Ganancia de la voz en la mezcla.','range',[0,1.5,.05]],
 ['systemGain','Volumen del ordenador','Ganancia del audio del sistema.','range',[0,1.5,.05]]
 ]},
 {id:'transcription',title:'Transcripciones',symbol:'text',description:'Solo el audio se envía a Groq. El vídeo permanece local.',fields:[
 ['apiKey','API key de Groq','Se guarda cifrada con Windows y no se muestra después.','credential'],
 ['autoTranscribe','Transcribir al terminar','Envía automáticamente el audio de nuevas grabaciones.','bool'],
 ['voiceLanguage','Idioma de voz','Indica el idioma que hablas o usa detección automática.','select',options(['auto','Detectar automáticamente'],['es','Español'],['en','English'],['fr','Français'],['de','Deutsch'],['it','Italiano'],['pt','Português'],['ca','Català'],['ja','日本語'],['zh','中文'])],
 ['groqModel','Modelo de transcripción','Turbo prioriza la velocidad; Large v3 prioriza precisión.','select',options(['whisper-large-v3-turbo','Whisper Large v3 Turbo'],['whisper-large-v3','Whisper Large v3'])],
 ['transcriptionPrompt','Contexto y vocabulario','Nombres, términos o indicaciones para Groq. Hasta 800 caracteres.','textarea']
 ]},
 {id:'sounds',title:'Sonidos',symbol:'speaker',description:'Señales cortas y discretas para las acciones.',fields:[
 ['soundEffects','Efectos de sonido','Activa o silencia todos los efectos.','bool'],
 ['soundVolume','Volumen de efectos','Volumen independiente del audio grabado.','range',[0,1,.05]],
 ['navigationSounds','Sonidos de opciones','Respuesta al pulsar controles de la aplicación.','bool'],
 ['recordingSounds','Sonidos de grabación','Inicio, pausa, reanudación y guardado.','bool'],
 ['soundsWhileRecording','Sonidos durante la captura','Pueden entrar en el vídeo si grabas el audio del ordenador.','bool'],
 ['testSound','Probar sonido','Escucha la señal de guardado.','action','test-sound']
 ]},
 {id:'clipboard',title:'Portapapeles',symbol:'clipboard',description:'Captura, historial y presentación de las copias.',fields:[
 ['captureClipboard','Captura del portapapeles','Guarda texto, links, imágenes y archivos copiados.','bool'],
 ['captureDuringRecording','Capturar copias mientras grabas','Mantiene el historial activo durante la grabación.','bool'],
 ['maxHistory','Límite del historial','Las más antiguas se retiran al entrar una nueva. Fijados y vídeos se conservan.','select',options([50,'50 elementos'],[100,'100 elementos'],[250,'250 elementos'],[500,'500 elementos'],[1000,'1000 elementos'])],
 ['showSizes','Mostrar tamaños','Espacio ocupado por cada copia y grabación.','bool'],
 ['previewLines','Líneas de previsualización','Cantidad de texto visible en cada copia.','select',options([1,'1 línea'],[2,'2 líneas'],[3,'3 líneas'],[4,'4 líneas'])]
 ]},
 {id:'storage',title:'Almacenamiento',symbol:'folder',description:'Los archivos y el historial se guardan en este equipo.',fields:[
 ['diskUsage','Espacio de Shark','Incluye vídeo, audio, miniaturas e historial.','storage'],
 ['dataFolder','Abrir carpeta de datos','El historial está sin cifrar; la clave de Groq, cifrada aparte.','action','open-data'],
 ['clearHistory','Vaciar copias sin fijar','Conserva las grabaciones, los fijados y los archivos originales.','action','clear-history']
 ]},
 {id:'updates',title:'Actualizaciones',symbol:'update',description:'Tu versión, las novedades y el progreso, en un solo lugar.',fields:[
 ['updateStatus','Tu versión de Shark','Busca novedades y actualiza desde aquí.','updates'],
 ['updateRepository','Repositorio de GitHub','Origen de las Releases: propietario/nombre.','input'],
 ['autoCheckUpdates','Buscar al iniciar','Comprueba nuevas versiones al abrir Shark instalado.','bool'],
 ['autoDownloadUpdates','Descargar automáticamente','La instalación y el reinicio siguen siendo manuales.','bool'],
 ['allowPrerelease','Incluir versiones preliminares','Activa versiones de prueba publicadas en GitHub.','bool']
 ]}
];
const normalize=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const matches=(entry,field)=>!query||normalize([entry.title,...field.slice(0,3),...(field[3]==='themes'?state.themes.map(theme=>theme.name):[]),t(entry.title),...field.slice(1,3).map(t)].join(' ')).includes(normalize(query));
function bytes(value){return value<1024?`${value} B`:value<1048576?`${(value/1024).toFixed(1)} KB`:`${(value/1048576).toFixed(1)} MB`;}
function themeCards(themes){return themes.map(theme=>`<button class="theme-choice" data-theme-choice="${theme.id}" role="radio" aria-checked="${state.settings.appearance===theme.id}" tabindex="${state.settings.appearance===theme.id||theme.id==='dark'&&!extraThemesOpen&&!state.themes.some(entry=>entry.primary&&entry.id===state.settings.appearance)?0:-1}"><span class="theme-sample" aria-hidden="true"><i></i><span><b></b><b></b></span><em></em></span><span class="theme-name">${esc(theme.name)}<span class="theme-selected" aria-hidden="true">✓</span></span></button>`).join('');}
function control(field){const[key,label,,type,data]=field,value=state.settings[key];
 if(type==='themes')return `<div class="theme-picker" role="radiogroup" aria-label="Tema de la aplicación">${themeCards(state.themes.filter(theme=>theme.primary))}<details class="theme-extras" ${extraThemesOpen?'open':''}><summary>Más temas</summary><div class="theme-grid">${themeCards(state.themes.filter(theme=>!theme.primary))}</div></details></div>`;
 if(type==='background')return `<div class="custom-background"><label class="background-color"><input type="color" data-field="customBackground" value="${esc(value||state.palette.bg)}" aria-label="Color de fondo personalizado"><span>${value?'Personalizado':'Elegir color'}</span></label>${value?'<code>'+esc(value.toUpperCase())+'</code><button class="text-button" data-action="reset-background">Restablecer</button>':''}</div>`;
 if(type==='fonts')return `<div class="font-library"><button data-action="import-fonts" class="small-button">${icon('plus')}Importar fuentes</button><span>TTF · OTF · WOFF · WOFF2</span>${state.fonts.length?state.fonts.map(font=>`<div class="font-library-row"><span>${esc(font.name)}</span><button class="icon-button danger" data-font-remove="${font.id}" aria-label="Eliminar fuente ${esc(font.name)}">${icon('trash')}</button></div>`).join(''):'<p>No hay fuentes importadas.</p>'}</div>`;
 if(type==='bool')return `<button class="switch" data-setting="${key}" role="switch" aria-label="${esc(label)}" aria-checked="${Boolean(value)}"></button>`;
 if(type==='select')return `<select class="settings-control" data-field="${key}" aria-label="${esc(label)}">${data.map(([v,l])=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
 if(type==='range')return `<div class="settings-range"><input data-field="${key}" type="range" min="${data[0]}" max="${data[1]}" step="${data[2]}" value="${value}" aria-label="${esc(label)}"><output>${Math.round(value*100)} %</output></div>`;
 if(type==='shortcut'){const accelerator=state.settings.shortcuts?.[key]||'';return `<button class="shortcut-capture ${capturing===key?'capturing':''}" data-shortcut="${key}" aria-label="${esc(label)}">${capturing===key?'Pulsa una combinación…':esc(accelerator.replaceAll('Control','Ctrl').replaceAll('+',' + ')||'Desactivado')}</button>`;}
 if(type==='action')return `<button class="small-button" data-action="${data}">${icon('arrow')}${data==='test-sound'?'Probar':data==='reset-shortcuts'?'Restablecer':'Abrir'}</button>`;
 if(type==='input')return `<input class="settings-control settings-text-input" data-field="${key}" value="${esc(value||state.updateRepository||'')}" placeholder="propietario/nombre" aria-label="${esc(label)}">`;
 if(type==='textarea')return `<textarea data-field="${key}" class="settings-textarea" maxlength="800" aria-label="${esc(label)}">${esc(value||'')}</textarea>`;
 if(type==='device')return `<div class="settings-device"><select data-field="microphoneId" aria-label="Micrófono"><option value="">Micrófono predeterminado</option>${value&&!devices.some(d=>d.deviceId===value)?`<option selected value="${esc(value)}">Micrófono guardado</option>`:''}${devices.map(d=>`<option value="${esc(d.deviceId)}" ${value===d.deviceId?'selected':''}>${esc(d.label)}</option>`).join('')}</select><button class="text-button" data-action="detect-devices">Detectar micrófonos</button></div>`;
 if(type==='credential')return `<div class="settings-credential"><input id="settings-key" type="password" autocomplete="off" placeholder="${state.hasGroqKey?'API key guardada':'gsk_…'}" aria-label="API key de Groq"><div><button data-action="save-key" class="small-button">Guardar</button><button data-action="verify-key" class="small-button">Comprobar clave</button><button data-action="remove-key" class="text-button">Eliminar</button><button data-action="groq-help" class="text-button">Obtener clave</button></div></div>`;
 if(type==='storage')return `<div class="storage-meter"><strong>${storage?bytes(storage.mediaBytes+storage.historyBytes):'…'}</strong><span>${storage?`${storage.count} elementos · medios ${bytes(storage.mediaBytes)}`:''}</span><button data-action="refresh-storage" class="text-button">Actualizar</button></div>`;
 if(type==='updates'){
  const u=state.updates,loading=['checking','downloading','installing'].includes(u.status),ready=u.status==='downloaded',available=u.status==='available'||u.status==='error'&&u.nextVersion;
  return `<div class="update-state"><div class="update-summary"><span class="update-brand ${loading?'is-active':''}">${fin}</span><div><strong>${u.nextVersion?'Shark '+esc(u.nextVersion):'Shark '+esc(state.version)}</strong><p>${esc(u.message||'Las actualizaciones están disponibles en la edición instalada.')}</p><span class="update-current-version">Versión instalada · ${esc(state.version)}</span></div>${ready?'<span class="update-ready">Lista</span>':''}</div>${u.status==='downloading'?'<div class="update-progress" role="progressbar" aria-label="Descargando actualización" aria-valuemin="0" aria-valuemax="100"><div class="update-progress-track"><span id="update-progress-fill"></span></div><div class="update-progress-caption"><strong id="update-percent"></strong><span id="update-transfer"></span></div></div>':''}${u.status==='checking'?'<div class="update-indeterminate" aria-label="Buscando actualizaciones"></div>':''}${u.releaseNotes?'<section class="update-notes"><h3>Novedades de esta versión</h3><div>'+esc(u.releaseNotes)+'</div></section>':''}<div class="update-buttons"><button data-action="check-updates" class="small-button" ${loading?'disabled':''}>${icon('update')}Buscar actualizaciones</button>${available?'<button data-action="download-update" class="small-button primary">'+icon('download')+'Descargar '+esc(u.nextVersion)+'</button>':''}${ready?'<button data-action="install-update" class="small-button primary">'+icon('update')+'Actualizar y reiniciar</button>':''}</div><small>${state.development?'La actualización automática está disponible en Shark instalado.':'La actualización conserva tu portapapeles y tus preferencias.'}</small></div>`;
 }
 return '';
}
function render(){
 const focused=document.activeElement?.dataset.field,focusedTheme=document.activeElement?.dataset.themeChoice,selection=focused?document.activeElement.selectionStart:null;
 applyState(state);$('#settings-heading').textContent=query&&scope==='all'?'Resultados de búsqueda':sections.find(s=>s.id===section).title;
 $('#settings-intro').textContent=query?'Encuentra cualquier opción de Shark.':sections.find(s=>s.id===section).description;$('.search-scope').hidden=!query;
 $('#settings-eyebrow').textContent=query?`“${query}”`:'Preferencias';$('#scope-all').setAttribute('aria-pressed',scope==='all');$('#scope-section').setAttribute('aria-pressed',scope==='section');
 $('#settings-nav-list').innerHTML=sections.map(entry=>{const count=entry.fields.filter(field=>matches(entry,field)).length;return `<button class="settings-nav-item ${entry.id===section?'active':''}" data-section="${entry.id}" ${query&&!count?'hidden':''}>${filledIcon(entry.symbol)}<span>${entry.title}</span>${query?`<small>${count}</small>`:''}</button>`;}).join('');
 const selected=query&&scope==='all'?sections:sections.filter(s=>s.id===section);let count=0;
 $('#settings-content').innerHTML=selected.map(entry=>{const fields=entry.fields.filter(field=>matches(entry,field));count+=fields.length;if(!fields.length)return '';return `<section class="settings-section-block" data-settings-section="${entry.id}">${query&&scope==='all'?`<h2>${filledIcon(entry.symbol)}${entry.title}</h2>`:''}<div class="settings-card">${fields.map(field=>`<div class="settings-field ${['textarea','credential','updates','fonts','themes','background'].includes(field[3])?'wide-control':''}" data-field-row="${field[0]}"><div class="settings-field-copy"><label>${field[1]}</label><p>${field[2]}</p></div>${control(field)}</div>`).join('')}</div></section>`;}).join('')||'<div class="settings-no-results">No hay opciones que coincidan con la búsqueda.</div>';
 document.querySelectorAll('[data-theme-choice]').forEach(button=>{const palette=state.themes.find(theme=>theme.id===button.dataset.themeChoice).palette;for(const key of ['bg','surface','accent','ink'])button.style.setProperty('--preview-'+key,palette[key]);});
 $('.theme-extras')?.addEventListener('toggle',event=>{extraThemesOpen=event.target.open;});
 if(focusedTheme)document.querySelector('[data-theme-choice="'+focusedTheme+'"]')?.focus({preventScroll:true});
 updateProgress();document.querySelector('#update-install-screen')?.remove();if(state.updates.status==='installing'){const screen=document.createElement('div');screen.id='update-install-screen';screen.innerHTML=fin+'<h1>Actualizando Shark</h1><p>Todo estará listo en unos instantes.</p><div class="update-indeterminate"></div><span>Shark volverá a abrirse automáticamente.</span>';document.body.append(screen);}
 $('#settings-version').textContent=`Shark ${state.version} · ${state.development?'Desarrollo':'Windows'}`;
 if(focused){const el=document.querySelector(`[data-field="${focused}"]`);if(el){el.focus();try{el.setSelectionRange(selection,selection);}catch{}}}
}
function updateProgress(){const u=state.updates,progress=document.querySelector('.update-progress');if(!progress)return;const percent=Math.max(0,Math.min(100,u.percent||0));document.querySelector('.update-summary p').textContent=u.message||'';progress.setAttribute('aria-valuenow',percent.toFixed(1));$('#update-progress-fill').style.width=percent+'%';$('#update-percent').textContent=Math.floor(percent)+' %';$('#update-transfer').textContent=u.total?bytes(u.transferred||0)+' / '+bytes(u.total)+(u.bytesPerSecond?' · '+bytes(u.bytesPerSecond)+'/s':''):'';}
function status(message,error=false){$('#settings-status').textContent=message;$('#settings-status').classList.toggle('error',error);}
async function save(value){status('Guardando…');saveQueue=saveQueue.catch(()=>{}).then(async()=>{try{state=await api.settings(value);status('Cambios guardados');}catch(error){status(error.message,true);render();}});return saveQueue;}
document.addEventListener('input',event=>{if(event.target.id==='settings-search'){query=event.target.value;render();}if(event.target.type==='range')event.target.nextElementSibling.textContent=Math.round(event.target.value*100)+' %';});
document.addEventListener('change',event=>{const key=event.target.dataset.field;if(!key)return;const value=['range'].includes(event.target.type)||['frameRate','videoBitrate','audioBitrate','maxHistory','previewLines','uiScale','launcherScale'].includes(key)?Number(event.target.value):event.target.value;save({[key]:value});});
document.addEventListener('click',async event=>{const button=event.target.closest('button');if(!button)return;
 if(button.dataset.themeChoice){await save({appearance:button.dataset.themeChoice,customBackground:''});return;}
 if(button.dataset.fontRemove){try{await api.removeFont(button.dataset.fontRemove);status('Fuente eliminada');}catch(error){status(error.message,true);}return;}
 if(button.dataset.section){section=button.dataset.section;if(query)scope='section';capturing=null;render();if(section==='storage'&&!storage){storage=await api.storageInfo();render();}return;}
 if(button.dataset.setting){save({[button.dataset.setting]:!state.settings[button.dataset.setting]});return;}
 if(button.dataset.shortcut){await api.shortcutCapture(true);capturing=button.dataset.shortcut;render();return;}
 if(button.id==='settings-close'||button.id==='settings-back'){api.hide();return;}
 if(button.id==='scope-all'||button.id==='scope-section'){scope=button.id==='scope-all'?'all':'section';render();return;}
 const action=button.dataset.action;if(!action)return;
 try{
  if(action==='reset-background')await save({customBackground:''});
  if(action==='setup')await api.openSetup();
  if(action==='import-fonts')await api.importFonts();
  if(action==='detect-devices'){const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});stream.getTracks().forEach(track=>track.stop());devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId!=='default');render();}
  if(action==='test-sound')await api.feedback('saved');
  if(action==='open-data')await api.openDataFolder();
  if(action==='refresh-storage'){storage=await api.storageInfo();render();}
  if(action==='clear-history')await api.clear();
  if(action==='save-key'){await api.saveCredentials($('#settings-key').value);status('Clave guardada con cifrado de Windows');}
  if(action==='remove-key'){await api.saveCredentials('');status('Clave eliminada');}
  if(action==='verify-key'){await api.verifyGroq($('#settings-key').value.trim());status('Clave válida');}
  if(action==='groq-help')await api.openGroqHelp();
  if(action==='check-updates')await api.checkUpdates();
  if(action==='download-update')await api.downloadUpdate();
  if(action==='install-update')await api.installUpdate();
  if(action==='reset-shortcuts')await save({shortcuts:{library:'Control+Shift+Space',recorder:'Control+Shift+9',stop:'Control+Shift+0',controls:'Control+Alt+Shift+H',pause:'Control+Alt+Shift+P',clipboard:'Control+Alt+Shift+V',recordings:'Control+Alt+Shift+L',settings:'Control+Alt+Shift+Comma'}});
 }catch(error){status(error.message,true);}
});
document.addEventListener('keydown',event=>{
 if(event.target.matches('[data-theme-choice]')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)){event.preventDefault();const buttons=[...document.querySelectorAll('[data-theme-choice]')].filter(button=>button.getClientRects().length),index=buttons.indexOf(event.target),offset=event.key==='ArrowDown'?3:event.key==='ArrowUp'?-3:event.key==='ArrowLeft'?-1:1,next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+offset+buttons.length)%buttons.length;buttons[next].focus();buttons[next].click();return;}
 if(!capturing){if(event.key==='Escape'){if(query){query='';$('#settings-search').value='';render();}else api.hide();}return;}
 event.preventDefault();if(event.key==='Escape'){capturing=null;api.shortcutCapture(false);render();return;}
 if(['Control','Shift','Alt','Meta'].includes(event.key))return;
 const action=capturing;capturing=null;let accelerator='';
 if(!['Backspace','Delete'].includes(event.key)){const modifiers=[event.ctrlKey?'Control':null,event.altKey?'Alt':null,event.shiftKey?'Shift':null,event.metaKey?'Super':null].filter(Boolean);const key=event.code==='Space'?'Space':event.code==='Comma'?'Comma':event.code==='Period'?'Period':event.key.length===1?event.key.toUpperCase():event.key.replace('Arrow','');accelerator=[...modifiers,key].join('+');}
 save({shortcuts:{...state.settings.shortcuts,[action]:accelerator}}).finally(()=>api.shortcutCapture(false));render();
});
window.addEventListener('blur',()=>{if(capturing){capturing=null;api.shortcutCapture(false);render();}});
$('#settings-back').innerHTML=`${icon('arrow')}Volver a la aplicación`;$('#settings-close').innerHTML=icon('close');$('#settings-search-label').insertAdjacentHTML('afterbegin',icon('search'));
api.onState(value=>{const progressOnly=value.updates.status==='downloading'&&state.updates.status==='downloading'&&document.querySelector('.update-progress')&&JSON.stringify(value.settings)===JSON.stringify(state.settings);state=value;if(progressOnly)updateProgress();else render();});installFeedback(api);render();
