import { fin, icon, escapeHTML as esc } from './icons.js';
import { applyState, t } from './locale.js';
import {installFeedback} from './experience.js';
import {mountPlayer} from './player.js';
const api=window.shark,$=s=>document.querySelector(s);
let state=await api.state(),selected=new URLSearchParams(location.search).get('id'),renderedId=null,timer,undoId,disposePlayer;
const duration=seconds=>`${Math.floor((seconds||0)/60)}:${String(Math.floor((seconds||0)%60)).padStart(2,'0')}`;
const bytes=size=>size<1024?`${size||0} B`:size<1048576?`${(size/1024).toFixed(1)} KB`:`${(size/1048576).toFixed(1)} MB`;
function toast(message,id){clearTimeout(timer);undoId=id;$('#recording-toast').innerHTML=`<span>${esc(message)}</span>${id?'<button id="recording-undo">Deshacer</button>':''}`;$('#recording-toast').classList.add('visible');timer=setTimeout(()=>$('#recording-toast').classList.remove('visible'),id?7700:2500);}
async function action(fn,message){try{const result=await fn();if(message)toast(message);return result;}catch(e){toast(e.message);}}
function render(){
  applyState(state);const items=state.items.filter(i=>i.source==='Grabación');
  if(!items.some(i=>i.id===selected))selected=items[0]?.id;
  $('#recording-list').innerHTML=items.map(item=>`<article class="recording-list-row ${item.id===selected?'active':''}" data-id="${item.id}" draggable="${item.shareReady}"><button data-select="${item.id}" class="recording-select"><span class="recording-thumb">${item.posterURL?`<img src="${esc(item.posterURL)}" alt="" draggable="false">`:icon('play')}<span>${duration(item.duration)}</span></span><span class="recording-list-title">${esc(item.name)}</span><span class="recording-list-date">${new Intl.DateTimeFormat(state.settings.uiLanguage,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(item.createdAt)}${state.settings.showSizes?' · '+bytes(item.size):''}</span></button><div class="recording-quick"><button class="icon-button" data-copy="${item.id}" title="Copiar vídeo" aria-label="Copiar vídeo">${icon('copy')}</button><button class="icon-button danger" data-delete="${item.id}" title="Eliminar elemento" aria-label="Eliminar elemento">${icon('trash')}</button></div></article>`).join('');
  const item=state.items.find(i=>i.id===selected);
  if(!item){disposePlayer?.();disposePlayer=null;$('#recording-detail').innerHTML=`<div class="empty-state">${icon('video')}<h1>Todavía no hay grabaciones</h1><p>Abre Grabar desde la aleta y empieza cuando quieras.</p></div>`;renderedId=null;return;}
  if(renderedId!==item.id){
    disposePlayer?.();
    renderedId=item.id;
    $('#recording-detail').innerHTML=`<div class="recording-detail-heading"><h2 class="record-name">${esc(item.name)}</h2><button id="record-export" class="small-button" title="Guardar vídeo">${icon('download')}Guardar vídeo</button><button id="record-copy" class="small-button primary" title="Copiar vídeo">${icon('copy')}Copiar</button></div><div class="recording-columns"><section class="recording-video-column"><video id="recording-video" crossorigin="anonymous" src="${esc(item.url)}" ${item.posterURL?`poster="${esc(item.posterURL)}"`:''} controls preload="metadata"></video></section><section class="transcript-column"><header><h2>Transcripción</h2><div class="transcript-header-actions"><button id="transcript-copy" class="icon-button" title="Copiar transcripción" aria-label="Copiar transcripción">${icon('copy')}</button><button id="transcript-save" class="icon-button" title="Guardar transcripción" aria-label="Guardar transcripción">${icon('download')}</button></div></header><div id="transcription-status" role="status"></div><div id="transcript-text" class="transcript-text" draggable="true"></div><div id="transcription-actions"></div></section></div>`;
    api.prepareShare(item.id).catch(error=>toast(error.message));
    disposePlayer=mountPlayer($('#recording-video'),{duration:item.duration,width:item.width,height:item.height,frameRate:item.frameRate});
  }
  let share=$('#recording-share');if(!share){share=document.createElement('div');share.id='recording-share';share.className='recording-share';$('.recording-video-column').append(share);}
  $('#recording-video').draggable=Boolean(item.shareReady);$('#recording-video').dataset.share=item.id;
  const shareLabel=item.hasSharedTranscript?'Vídeo sin audio + transcripción':'Vídeo sin audio';
  share.innerHTML=item.shareReady?'<button class="share-drag-button" draggable="true" data-share="'+item.id+'">'+icon('upload')+'<span>Arrastrar al proveedor de IA<small>'+shareLabel+'</small></span>'+icon('grip')+'</button>':item.shareState==='error'?'<p>'+esc(item.shareError)+'</p><button id="prepare-share" class="small-button">Reintentar</button>':'<p>'+(item.shareState==='preparing'?'Preparando vídeo sin audio…':'Completa la transcripción con Groq para arrastrar vídeo y texto juntos.')+'</p>';
  $('#transcript-text').textContent=item.transcript||'';
  let sizeLabel=$('#recording-filesize');if(!sizeLabel){sizeLabel=document.createElement('div');sizeLabel.id='recording-filesize';sizeLabel.className='recording-size-label';$('.recording-video-column').append(sizeLabel);}sizeLabel.hidden=!state.settings.showSizes;sizeLabel.innerHTML=`<span class="recording-size-cell"><span>Vídeo</span><strong>${bytes(item.size)}</strong></span><span class="recording-size-cell"><span>Total en disco</span><strong>${bytes(item.storedSize||item.size)}</strong></span><span class="recording-audio-label">${icon(item.audioMode==='none'?'micOff':item.audioMode==='system'?'monitor':'mic')}${({none:t('Sin audio'),microphone:t('Mi micrófono'),system:t('Solo ordenador'),both:t('Micrófono y ordenador')})[item.audioMode]||''}</span>`;
  $('#transcript-copy').disabled=!item.transcript;$('#transcript-save').disabled=!item.transcript;
  const status=item.transcriptionStatus;
  $('#transcription-status').textContent=status==='transcribing'?`${t('Transcribiendo…')} ${item.transcriptionProgress||''}`:status==='pending'?t('Preparando transcripción…'):status==='silent'?t('Esta grabación no tiene audio.'):status==='error'?item.transcriptionError:status==='interrupted'?t('Transcripción interrumpida. Puedes reintentar.'):status==='done'?item.transcript?'':t('No se ha detectado voz.'):!state.hasGroqKey?t('Añade tu clave de Groq para transcribir.'):!item.transcript?t('La transcripción aparecerá aquí.'):'';
  if(status==='legacy')$('#transcription-status').textContent=t('Esta grabación anterior no conserva audio separado para transcribir.');
  $('#transcription-actions').innerHTML=['silent','legacy','done','transcribing','pending'].includes(status)?'':!state.hasGroqKey?`<button id="transcript-setup" class="small-button">${icon('settings')}Añadir API key</button>`:`<button id="transcript-retry" class="small-button">${icon('text')}${['error','interrupted'].includes(status)?'Reintentar':'Transcribir con Groq'}</button>`;
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.select){selected=button.dataset.select;render();return;}
  if(button.dataset.copy){await action(()=>api.copy(button.dataset.copy),t('Copiado'));return;}
  if(button.dataset.delete){const id=button.dataset.delete,result=await action(()=>api.remove(id));if(result)toast(t('Eliminado'),id);return;}
  switch(button.id){
    case 'prepare-share':await action(()=>api.prepareShare(selected));break;
    case 'recordings-close':await api.hide();break;
    case 'recordings-settings':case 'transcript-setup':await api.openSettings();break;
    case 'record-copy':await action(()=>api.copy(selected),t('Copiado'));break;
    case 'record-export':await action(()=>api.exportItem(selected));break;
    case 'transcript-copy':await action(()=>api.copyTranscript(selected),t('Copiado'));break;
    case 'transcript-save':await action(()=>api.exportTranscript(selected));break;
    case 'transcript-retry':await action(()=>api.transcribe(selected));break;
    case 'recording-undo':await action(()=>api.undoDelete(undoId),t('Restaurado'));break;
  }
});
document.addEventListener('dragstart',event=>{
 if(event.target.closest('#transcript-text')){event.dataTransfer.setData('text/plain',state.items.find(i=>i.id===selected)?.transcript||'');return;}
 const target=event.target.closest('[data-share],.recording-list-row');if(!target)return;event.preventDefault();const id=target.dataset.share||target.dataset.id,item=state.items.find(i=>i.id===id);if(item?.shareReady)api.drag(id);else toast('Espera a que estén listos el vídeo y la transcripción.');
});

document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!document.fullscreenElement)api.hide();});
api.onState(value=>{state=value;render();});api.onSelectRecording(id=>{selected=id;render();});
$('#recordings-mark').innerHTML=fin;$('#recordings-close').innerHTML=icon('close');$('#recordings-settings').innerHTML=icon('settings');render();
installFeedback(api);
