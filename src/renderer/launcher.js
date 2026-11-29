import { fin, icon,filledIcon } from './icons.js';
import { applyState } from './locale.js';
import {installFeedback} from './experience.js';
const api = window.shark, button = document.querySelector('#fin-button');
const actions = document.querySelector('#launcher-actions');
let expandedState=false,launcherScale=1,recordingState=false;
function sizeLauncher(){const root=document.querySelector('#launcher');root.style.width=(expandedState?316:recordingState?168:80)+'px';root.style.height=(expandedState?284:84)+'px';root.style.transform=`scale(${launcherScale})`;}
button.innerHTML = fin + '<span class="live-dot" hidden></span>';
const clock=document.createElement('button');clock.id='launcher-clock';clock.className='launcher-clock';clock.hidden=true;clock.title='Mostrar controles de grabación';clock.setAttribute('aria-label','Mostrar controles de grabación');document.querySelector('#launcher').append(clock);clock.addEventListener('click',()=>api.openRecorder());
actions.innerHTML = [['record', 'video', 'Grabar'], ['clipboard', 'clipboard', 'Portapapeles'], ['recordings', 'play', 'Grabaciones'], ['pinned', 'pin', 'Fijados'],['settings','settings','Configuración']].map(([id, symbol, name]) => `<button class="launcher-action ${id === 'record' ? 'record-action' : ''}" data-action="${id}" aria-label="${name}" aria-describedby="launcher-tooltip">${filledIcon(symbol)}</button>`).join('');
const tooltip=document.createElement('div');tooltip.id='launcher-tooltip';tooltip.className='launcher-tooltip';tooltip.setAttribute('role','tooltip');document.querySelector('#launcher').append(tooltip);
let tipFrame;
function showTip(action){cancelAnimationFrame(tipFrame);tooltip.classList.remove('visible');tooltip.textContent=action.getAttribute('aria-label');tooltip.style.top=(parseFloat(getComputedStyle(action).top)+22)+'px';tipFrame=requestAnimationFrame(()=>tooltip.classList.add('visible'));}
function hideTip(){cancelAnimationFrame(tipFrame);tooltip.classList.remove('visible');}
for(const action of actions.querySelectorAll('button')){action.addEventListener('pointerenter',()=>showTip(action));action.addEventListener('pointerleave',hideTip);action.addEventListener('focus',()=>showTip(action));action.addEventListener('blur',hideTip);}
function expanded(value) {
  hideTip();
  expandedState=value.expanded;launcherScale=value.scale||launcherScale;sizeLauncher();
  document.querySelector('#launcher').classList.toggle('expanded', value.expanded);
  document.querySelector('#launcher').classList.toggle('opens-left', value.left);
  button.setAttribute('aria-expanded', value.expanded);
  actions.inert = !value.expanded;
}
let dragging, suppressClick = false, moveQueue = Promise.resolve();
button.addEventListener('pointerdown', async event => {
  if (event.button !== 0) return;
  button.setPointerCapture(event.pointerId);
  const current = { sx: event.screenX, sy: event.screenY, moved: false };
  dragging = current;
  current.bounds = await api.launcherPosition();
});
button.addEventListener('pointermove', event => {
  if (!dragging?.bounds) return;
  const dx = event.screenX - dragging.sx, dy = event.screenY - dragging.sy;
  if (Math.hypot(dx, dy) < 4 && !dragging.moved) return;
  dragging.moved = true;
  const position = { x: dragging.bounds.x + dx, y: dragging.bounds.y + dy };
  moveQueue = moveQueue.then(() => api.launcherMove(position)).catch(showError);
});
button.addEventListener('pointerup', async () => {
  if (!dragging) return;
  suppressClick = dragging.moved;
  const moved = dragging.moved; dragging = null;
  if (moved) { await moveQueue; await api.launcherMove(await api.launcherPosition(), true); }
});
button.addEventListener('pointercancel', () => { dragging = null; suppressClick = true; });
button.addEventListener('click', async () => {
  if (suppressClick) { suppressClick = false; return; }
  try { expanded(await api.launcherToggle()); } catch (error) { showError(error); }
});
function showError(error) { const el = document.querySelector('#launcher-error'); el.hidden = false; el.textContent = error.message; }
actions.addEventListener('click', event => { const action = event.target.closest('[data-action]'); if (action) api.launcherAction(action.dataset.action).catch(showError); });
api.onLauncher(expanded);
let recordingInfo;
function showState(state){applyState(state);recordingInfo=state.recordingInfo;recordingState=state.recording;launcherScale=state.effectiveLauncherScale||1;sizeLauncher();clock.hidden=!state.recording;button.classList.toggle('is-recording',state.recording);button.querySelector('.live-dot').hidden=!state.recording;updateClock();}
function updateClock(){if(!recordingInfo)return;const seconds=Math.max(0,Math.floor(((recordingInfo.pausedAt||Date.now())-(recordingInfo.startedAt||Date.now())-recordingInfo.pausedDuration)/1000));clock.innerHTML=`<span class="clock-dot ${recordingInfo.stage==='paused'?'paused':''}"></span>${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
setInterval(updateClock,250);api.onState(showState);
api.state().then(showState);installFeedback(api,true);
document.addEventListener('keydown', async event => { if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') expanded(await api.launcherToggle()); });
