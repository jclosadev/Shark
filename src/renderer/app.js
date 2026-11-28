import { icon, filledIcon, fin, escapeHTML as esc } from './icons.js';
import { applyState } from './locale.js';
import {installFeedback} from './experience.js';
import {mountPlayer} from './player.js';
const api = window.shark, $ = s => document.querySelector(s);
let state = { items: [], settings: {} }, page = 'clipboard', query = '', filter = 'all';
let toastTimer, undoId = null, previewId = null, lastDrag = 0,disposePreview;
const names = { clipboard: 'Portapapeles', recordings: 'Grabaciones', pinned: 'Fijados', settings: 'Ajustes' };
const bytes = size => size < 1024 ? `${size || 0} B` : size < 1048576 ? `${Math.round(size / 1024)} KB` : `${(size / 1048576).toFixed(1)} MB`;
const age = time => { const minutes = Math.floor((Date.now() - time) / 60000); return minutes < 1 ? 'Ahora' : minutes < 60 ? `${minutes} min` : minutes < 1440 ? `${Math.floor(minutes / 60)} h` : new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(time); };
function toast(message, error = false, deletedId = null) {
  clearTimeout(toastTimer); undoId = deletedId;
  $('#toast').className = 'toast visible' + (error ? ' error' : '');
  $('#toast').innerHTML = `<span>${esc(message)}</span>${deletedId ? '<button id="undo-delete">Deshacer</button>' : ''}`;
  toastTimer = setTimeout(() => { $('#toast').classList.remove('visible'); undoId = null; }, deletedId ? 7700 : error ? 6000 : 1800);
}
async function attempt(fn, message) {
  try { const result = await fn(); if (message) toast(message); return result; }
  catch (error) { toast(error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); }
}
function category(item){if(item.kind!=='text')return item.kind;try{const url=new URL(item.text.trim());return ['http:','https:'].includes(url.protocol)?'link':'text';}catch{return 'text';}}
function selectedItems() {
  return state.items.filter(i => (page !== 'clipboard' || i.source !== 'Grabación') && (page !== 'recordings' || i.source === 'Grabación') && (page !== 'pinned' || i.pinned) && (filter === 'all' || category(i) === filter) && (!query.trim() || `${i.name} ${i.text || ''}`.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es'))));
}
function render() {
  const focused = document.activeElement?.id === 'search', caret = focused ? $('#search').selectionStart : 0;
  $('#panel-caption').textContent = names[page];
  $('#navigation').innerHTML = [['all','clipboard','Todo'],['text','text','Texto'],['link','link','Enlaces'],['image','image','Fotos'],['video','video','Vídeos'],['file','file','Archivos']].map(([id,symbol,label])=>`<button data-category="${id}" class="clipboard-category ${filter===id?'active':''}" aria-pressed="${filter===id}">${filledIcon(symbol)}<span>${label}</span></button>`).join('');
  $('#pinned-page').innerHTML=filledIcon('pin')+'Fijados';$('#pinned-page').classList.toggle('active',page==='pinned');$('#recordings-page').innerHTML=filledIcon('play')+'Grabaciones';$('#settings-nav').innerHTML=filledIcon('settings')+'Configuración';
  $('#capture-toggle').innerHTML = `<span class="status-dot ${state.settings.captureClipboard ? '' : 'paused'}"></span>${state.settings.captureClipboard ? 'Capturando' : 'En pausa'}`;
  $('#capture-toggle').title = state.settings.captureClipboard ? 'Pausar captura del portapapeles' : 'Reanudar captura del portapapeles';
  $('#storage-status').textContent = state.settings.showSizes?bytes(state.items.reduce((total,item)=>total+(item.storedSize||item.size||0),0))+' · Local':'Solo en tu equipo';
  if (page === 'settings') { renderSettings(); return; }
  $('#main').innerHTML = `<div id="items" class="clip-list"></div><div class="gesture-hint">Un clic copia <span>·</span> Mantén y arrastra para pegar</div>`;
  renderItems();
  if (focused) { $('#search').focus(); $('#search').setSelectionRange(caret, caret); }
}
function itemHTML(item) {
  const title = item.kind === 'text' ? item.text.split(/\r?\n/)[0] : item.name;
  const body = item.kind === 'text' ? item.text.split(/\r?\n/).slice(1).join(' ').trim() : `${item.kind === 'image' && item.width ? item.width + ' × ' + item.height + ' · ' : ''}${bytes(item.size)}${item.source === 'Grabación' ? ' · Grabación' : ''}`;
  const kind=category(item),date=new Intl.DateTimeFormat(state.settings.uiLanguage||'es',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}).format(item.updatedAt);
  let visual=item.kind==='image'?`<img src="${esc(item.url)}" alt="${esc(item.name)}" draggable="false" loading="lazy">`:item.kind==='video'?`<video data-src="${esc(item.url)}" ${item.posterURL?`poster="${esc(item.posterURL)}"`:''} muted playsinline preload="none" draggable="false"></video><span class="clip-video-badge">${filledIcon('play')}</span>`:`<span class="clip-title">${esc(title.slice(0,120))}</span><span class="clip-snippet">${esc(body.slice(0,240))}</span>`;
  return `<article class="clip-row ${item.pinned?'is-pinned':''} kind-${item.kind}" data-id="${item.id}" draggable="true"><button class="clip-copy" data-copy="${item.id}" title="Clic para copiar · arrastra para pegar" aria-label="Copiar ${esc(title)}"><span class="clip-visual">${visual}</span><span class="clip-metadata">${filledIcon(kind)}<span class="clip-date">${date}</span>${state.settings.showSizes?`<span class="clip-weight">${bytes(item.size||0)}</span>`:''}${item.pinned?'<span class="clip-pin-label">Fijado</span>':''}</span></button><div class="quick-actions"><button class="icon-button danger" data-action="delete" title="Eliminar · puedes deshacer" aria-label="Eliminar elemento">${icon('trash')}</button><button class="icon-button ${item.pinned?'is-active':''}" data-action="pin" title="${item.pinned?'Desfijar':'Fijar'}" aria-label="${item.pinned?'Desfijar':'Fijar'}">${icon('pin')}</button><button class="icon-button" data-action="preview" title="Ver" aria-label="Ver elemento">${icon('eye')}</button></div></article>`;
}
let mediaObserver;
function renderItems() {
  const items = selectedItems();
  $('#list-count').textContent = `${items.length} ${items.length===1?'elemento':'elementos'}`;
  if (items.length) $('#items').innerHTML = items.map(itemHTML).join('');
  else {
    const filtered = Boolean(query || filter !== 'all');
    const text = filtered ? ['Sin coincidencias', 'Prueba con otra búsqueda.'] : page === 'recordings' ? ['Tu próxima idea, en vídeo.', 'Pulsa Grabar desde la aleta.'] : page === 'pinned' ? ['Tus imprescindibles.', 'Fija una copia para tenerla aquí.'] : ['Copia. Ya está aquí.', 'Texto, imágenes y archivos, a mano.'];
    $('#items').innerHTML = `<div class="empty-state"><span class="empty-symbol">${icon(filtered ? 'search' : page === 'recordings' ? 'video' : page === 'pinned' ? 'pin' : 'clipboard')}</span><h1>${text[0]}</h1><p>${text[1]}</p>${!filtered && page === 'clipboard' ? '<kbd>Ctrl C</kbd>' : ''}</div>`;
  }
  $('#items').querySelectorAll('img').forEach(img => img.addEventListener('error', () => { img.parentElement.innerHTML = icon('image'); }, { once: true }));
  mediaObserver?.disconnect();mediaObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){const video=entry.target;video.src=video.dataset.src;video.load();mediaObserver.unobserve(video);}}, {root:$('#items'),rootMargin:'100px'});
  $('#items').querySelectorAll('video').forEach(video=>{mediaObserver.observe(video);const copy=video.closest('.clip-copy');copy.addEventListener('mouseenter',()=>video.play().catch(()=>{}));copy.addEventListener('mouseleave',()=>video.pause());});
}
function renderSettings() {
  const toggle = (key, label) => `<button class="switch" role="switch" data-setting="${key}" aria-checked="${Boolean(state.settings[key])}" aria-label="${label}"></button>`;
  $('#main').innerHTML = `<div class="mini-settings"><h1>A tu manera.</h1><button id="open-preferences" class="small-button primary">Preferencias y Groq ${icon('arrow')}</button><div class="setting-row"><span>Guardar lo que copias<small>Texto, imágenes y archivos.</small></span>${toggle('captureClipboard','Guardar lo que copias')}</div><div class="setting-row"><span>Enviar el audio a Groq al terminar<small>${state.hasGroqKey?'API key guardada':'Añadir API key'}</small></span>${toggle('autoTranscribe','Enviar el audio a Groq al terminar')}</div><div class="setting-row"><label for="frame-rate">Movimiento</label><select id="frame-rate"><option value="30" ${state.settings.frameRate===30?'selected':''}>30 fps</option><option value="60" ${state.settings.frameRate===60?'selected':''}>60 fps</option></select></div><div class="shortcut-line"><span>Mostrar aleta</span><kbd>Ctrl Shift Espacio</kbd></div><div class="shortcut-line"><span>Grabar / detener</span><kbd>Ctrl Shift 9 / 0</kbd></div><p class="settings-note">Hasta 250 copias. Fijados y vídeos se conservan. El historial se guarda en este equipo sin cifrar.</p><button id="clear-history" class="text-button">Vaciar copias sin fijar</button><span class="version">Shark ${esc(state.version||'0.3.0')}</span></div>`;
}
function closePreview() { disposePreview?.();disposePreview=null;$('#overlay-root').innerHTML = ''; $('.panel-shell').inert = false; previewId = null; }
function preview(id) {
  const item = state.items.find(i => i.id === id); if (!item) return;
  previewId = id;
  const content = item.kind === 'text' ? `<pre>${esc(item.text)}</pre>` : item.kind === 'image' ? `<img src="${esc(item.url)}" alt="${esc(item.name)}">` : item.kind === 'video' ? `<video crossorigin="anonymous" src="${esc(item.url)}" controls preload="metadata"></video>` : `<p class="file-detail">${icon('file')}${esc(item.name)}<br>${bytes(item.size)}</p>`;
  $('#overlay-root').innerHTML = `<div class="overlay"><section class="preview-dialog" role="dialog" aria-modal="true" aria-label="Vista previa"><header><span>${esc(item.name)}</span><button id="close-preview" class="icon-button" aria-label="Cerrar vista previa">${icon('close')}</button></header><div class="preview-content">${content}</div><footer><button id="preview-export" class="small-button">${icon('download')}Guardar</button><button id="preview-copy" class="small-button primary">${icon('copy')}Copiar</button></footer></section></div>`;
  $('.panel-shell').inert = true; $('#close-preview').focus();
  if(item.kind==='video')disposePreview=mountPlayer($('.preview-content video'),{duration:item.duration});
}
document.addEventListener('click', async event => {
  const button = event.target.closest('button');
    if(button?.dataset.category){page='clipboard';filter=button.dataset.category;render();return;}
    if (button?.dataset.page) { if(button.dataset.page==='recordings'){api.openRecordings();return;}page = button.dataset.page; query = ''; filter = 'all'; render(); return; }
  if (button?.dataset.copy) { if (performance.now() - lastDrag > 300) await attempt(() => api.copy(button.dataset.copy), 'Copiado'); return; }
  if (button?.dataset.action) {
    const id = button.closest('[data-id]').dataset.id, action = button.dataset.action;
    if (action === 'preview') preview(id);
    if (action === 'pin') await attempt(() => api.pin(id));
    if (action === 'delete') { const result = await attempt(() => api.remove(id)); if (result) toast('Eliminado', false, id); }
    return;
  }
  if (button?.dataset.setting) { const key = button.dataset.setting; await attempt(() => api.settings({ [key]: !state.settings[key] })); return; }
  if (event.target.matches('.overlay')) { closePreview(); return; }
  switch (button?.id) {
    case 'hide': await api.hide(); break;
    case 'settings-nav':await api.openSettings();break;
    case 'open-preferences': await api.openSettings(); break;
    case 'add-files': await attempt(() => api.importFiles()); break;
    case 'capture-toggle': await attempt(() => api.settings({ captureClipboard: !state.settings.captureClipboard })); break;
    case 'clear-history': await attempt(() => api.clear()); break;
    case 'undo-delete': { const id = undoId; const restored = await attempt(() => api.undoDelete(id)); toast(restored ? 'Restaurado' : 'Ya no se puede deshacer'); break; }
    case 'close-preview': closePreview(); break;
    case 'preview-copy': await attempt(() => api.copy(previewId), 'Copiado'); break;
    case 'preview-export': await attempt(() => api.exportItem(previewId)); break;
  }
});
document.addEventListener('input', event => { if (event.target.id === 'search') { query = event.target.value; renderItems(); } });
document.addEventListener('change', event => { if (event.target.id === 'type-filter') { filter = event.target.value; renderItems(); } if (event.target.id === 'frame-rate') attempt(() => api.settings({ frameRate: Number(event.target.value) })); });
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); if (page === 'settings') { page = 'clipboard'; render(); } $('#search')?.focus(); }
  if (event.key === 'Escape') { if (previewId) closePreview(); else if (query) { query = ''; $('#search').value = ''; renderItems(); } else api.hide(); }
  if (event.key === 'Tab' && previewId) {
    const controls = [...$('.preview-dialog').querySelectorAll('button,video')];
    if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
    if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
  }
});
document.addEventListener('dragstart', event => {
  const row = event.target.closest('.clip-row'); if (!row) return;
  const item = state.items.find(i => i.id === row.dataset.id); lastDrag = performance.now();
  if (item.kind === 'text') { event.dataTransfer.setData('text/plain', item.text); event.dataTransfer.effectAllowed = 'copy'; }
  else { event.preventDefault(); api.drag(item.id); }
});
document.addEventListener('dragover', event => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
document.addEventListener('drop', event => { event.preventDefault(); if (event.dataTransfer.files.length) attempt(() => api.dropFiles([...event.dataTransfer.files]), 'Añadido'); });
$('#panel-mark').innerHTML = fin; $('#hide').innerHTML = icon('close'); $('#add-files').innerHTML = icon('plus');
api.onState(value => { state = value; applyState(state); render(); });
api.onNavigate(value => { if (!names[value]) return; page = value; query = '';filter='all';$('#search').value='';closePreview();render(); });
attempt(async () => { state = await api.state(); applyState(state); render(); });
installFeedback(api);
