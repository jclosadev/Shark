import { paintAnnotations, hitShape } from './drawing.js';
import { applyState } from './locale.js';
const api = window.shark, canvas = document.querySelector('#drawing-canvas'), ctx = canvas.getContext('2d');
const input = document.querySelector('#drawing-text');
let state = await api.annotationState(), drawing = null, textPoint = null, lastSent = 0, config = null, moving = null, moveQueue = Promise.resolve();
function redraw() {
  const ratio = devicePixelRatio;
  if (canvas.width !== Math.round(innerWidth * ratio) || canvas.height !== Math.round(innerHeight * ratio)) { canvas.width = Math.round(innerWidth * ratio); canvas.height = Math.round(innerHeight * ratio); }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  paintAnnotations(ctx, { ...state, draft: drawing || state.draft }, canvas.width, canvas.height);
  const selected=state.shapes[state.selected];
  if(selected){const pts=[selected.a,selected.b,...(selected.points||[])],ratio=devicePixelRatio;ctx.save();ctx.strokeStyle='#ffffff';ctx.lineWidth=ratio;ctx.setLineDash([5*ratio,4*ratio]);const x=Math.min(...pts.map(p=>p.x))*canvas.width,y=Math.min(...pts.map(p=>p.y))*canvas.height;ctx.strokeRect(x-6*ratio,y-6*ratio,Math.max(20*ratio,(Math.max(...pts.map(p=>p.x))-Math.min(...pts.map(p=>p.x)))*canvas.width)+12*ratio,Math.max(20*ratio,(Math.max(...pts.map(p=>p.y))-Math.min(...pts.map(p=>p.y)))*canvas.height)+12*ratio);ctx.restore();}
  canvas.style.cursor = state.tool === 'select' ? moving ? 'grabbing' : 'grab' : state.tool === 'text' ? 'text' : state.tool === 'eraser' ? 'cell' : 'crosshair';
  document.querySelector('#drawing-hint').hidden = state.tool === 'pointer';
}
const point = event => ({ x: Math.max(0, Math.min(1, event.clientX / innerWidth)), y: Math.max(0, Math.min(1, event.clientY / innerHeight)) });
function endPoint(event) {
  const p = point(event);
  if (!drawing || !(drawing.type === 'ellipse' || drawing.type === 'rect' && event.shiftKey)) return p;
  const dx = (p.x - drawing.a.x) * innerWidth, dy = (p.y - drawing.a.y) * innerHeight;
  const length = Math.min(Math.max(Math.abs(dx), Math.abs(dy)), (dx < 0 ? drawing.a.x : 1 - drawing.a.x) * innerWidth, (dy < 0 ? drawing.a.y : 1 - drawing.a.y) * innerHeight);
  return { x: drawing.a.x + Math.sign(dx || 1) * length / innerWidth, y: drawing.a.y + Math.sign(dy || 1) * length / innerHeight };
}
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || state.tool === 'pointer') return;
  event.preventDefault();
  const p = point(event);
  if (state.tool === 'select') {
    const index=state.shapes.findLastIndex(shape=>hitShape(shape,p,innerWidth,innerHeight));
    if(index<0){api.annotationSelect(null);return;}
    canvas.setPointerCapture(event.pointerId);moving={index,start:p};
    moveQueue=api.annotationMove({index,phase:'start'}).catch(report);return;
  }
  if (state.tool === 'eraser') {
    const index = state.shapes.findLastIndex(shape => hitShape(shape, p, innerWidth, innerHeight));
    if (index >= 0) api.annotationErase(index).catch(report);
    return;
  }
  if (state.tool === 'text') {
    textPoint = p; config = { color: state.color, size: state.size, textSize: state.textSize, textFont: state.textFont, bold: state.bold };
    input.hidden = false; input.value = ''; input.style.left = Math.max(0,Math.min(event.clientX, innerWidth - 260)) + 'px'; input.style.top = Math.min(event.clientY, innerHeight - 55) + 'px'; input.style.color = state.color; input.style.fontFamily=state.textFont;input.style.fontSize=state.textSize+'px';input.style.fontWeight=state.bold?'700':'400';input.focus(); return;
  }
  canvas.setPointerCapture(event.pointerId);
  drawing = { type: state.tool, color: state.color, weight: state.size / innerWidth, viewportWidth: innerWidth, a: p, b: p, ...(state.tool === 'pen' ? { points: [p] } : {}) };
  redraw();
});
canvas.addEventListener('pointermove', event => {
  if(moving){if(performance.now()-lastSent>24){lastSent=performance.now();const p=point(event),value={index:moving.index,phase:'update',dx:p.x-moving.start.x,dy:p.y-moving.start.y};moveQueue=moveQueue.then(()=>api.annotationMove(value)).catch(report);}return;}
  if (!drawing) return;
  const p = endPoint(event); drawing.b = p;
  if (drawing.type === 'pen' && drawing.points.length < 4000) drawing.points.push(p);
  redraw();
  if (performance.now() - lastSent > 33) { lastSent = performance.now(); api.annotationDraft(drawing).catch(report); }
});
canvas.addEventListener('pointerup', async event => {
  if(moving){const p=point(event),value={index:moving.index,phase:'end',dx:p.x-moving.start.x,dy:p.y-moving.start.y};moving=null;await moveQueue;try{state=await api.annotationMove(value);redraw();}catch(e){report(e);}return;}
  if (!drawing) return;
  drawing.b = endPoint(event); const finished = drawing; drawing = null;
  try { state = await api.annotationCommit(finished); redraw(); } catch (error) { report(error); }
});
canvas.addEventListener('pointercancel', () => { if(moving){api.annotationMove({index:moving.index,phase:'cancel'}).catch(report);moving=null;}drawing = null; api.annotationDraft(null).catch(report); redraw(); });
async function finishText() {
  if (input.hidden) return;
  const text = input.value.trim(); input.hidden = true;
  if (text) {
    try { state = await api.annotationCommit({ type: 'text', color: config.color, weight: config.size / innerWidth, viewportWidth:innerWidth,textSize:config.textSize,textFont:config.textFont,bold:config.bold,a: textPoint, b: textPoint, text }); redraw(); }
    catch (error) { report(error); }
  }
}
input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); finishText(); } });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { input.hidden = true; drawing = null; api.annotationConfigure({ tool: 'pointer' }).catch(report); }
  if (event.key === 'Delete' && input.hidden && state.selected!==null) api.annotationErase(state.selected).catch(report);
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && input.hidden) { event.preventDefault(); api.annotationUndo().catch(report); }
});
function report(error) { const hint = document.querySelector('#drawing-hint'); hint.textContent = error.message; hint.hidden = false; }
api.onAnnotations(value => { state = value; if (value.tool !== 'text' && !input.hidden) finishText(); if (value.tool === 'pointer') drawing = null; redraw(); });
api.state().then(applyState);api.onState(applyState);
addEventListener('resize', redraw);
await document.fonts.ready;
redraw();
