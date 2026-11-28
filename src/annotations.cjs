const TOOLS = new Set(['pointer', 'select', 'pen', 'arrow', 'line', 'rect', 'ellipse', 'triangle', 'text', 'eraser']);
const FONTS = new Set(['Manrope', 'Arial', 'Georgia', 'Verdana', 'Consolas', 'Times New Roman', 'Segoe UI']);
function registerFonts(fonts){for(const name of FONTS)if(name.startsWith('SharkFont_'))FONTS.delete(name);for(const font of fonts)if(/^SharkFont_[a-f\d]{32}$/.test(font.family))FONTS.add(font.family);}
const SHAPES = new Set(['pen', 'arrow', 'line', 'rect', 'ellipse', 'triangle', 'text']);
const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
function validateShape(value) {
  if (!value || !SHAPES.has(value.type) || !/^#[a-f\d]{6}$/i.test(value.color) ||
      !Number.isFinite(value.weight) || value.weight < .0001 || value.weight > .05 || !point(value.a) || !point(value.b)) {
    throw new Error('Anotación no válida.');
  }
  const shape = { type: value.type, color: value.color, weight: value.weight, a: { ...value.a }, b: { ...value.b } };
  shape.viewportWidth = Number.isFinite(value.viewportWidth) && value.viewportWidth >= 32 && value.viewportWidth <= 30000 ? value.viewportWidth : 1920;
  if (value.type === 'pen') {
    if (!Array.isArray(value.points) || value.points.length > 4000 || !value.points.length || !value.points.every(point)) throw new Error('Trazo no válido.');
    shape.points = value.points.map(p => ({ ...p }));
  }
  if (value.type === 'text') {
    if (typeof value.text !== 'string' || !value.text.trim() || value.text.length > 500) throw new Error('Texto no válido.');
    shape.text = value.text;
    shape.textSize = Number.isFinite(value.textSize) && value.textSize >= 8 && value.textSize <= 144 ? value.textSize : 24;
    shape.textFont = FONTS.has(value.textFont) ? value.textFont : 'Manrope';
    shape.bold = value.bold === true;
  }
  return shape;
}
class AnnotationBoard {
  constructor() { this.reset(); }
  reset() { this.state = { tool: 'pointer', color: '#edc78d', size: 3, textSize: 24, textFont: 'Manrope', bold: false, selected: null, shapes: [], draft: null }; this.history = []; this.moving = null; }
  configure(value) {
    if (value.tool !== undefined) { if (!TOOLS.has(value.tool)) throw new Error('Herramienta no válida.'); this.state.tool = value.tool; this.state.draft = null; }
    if (value.color !== undefined) { if (!/^#[a-f\d]{6}$/i.test(value.color)) throw new Error('Color no válido.'); this.state.color = value.color; }
    if (value.size !== undefined) { if (!Number.isInteger(value.size) || value.size < 1 || value.size > 16) throw new Error('Grosor no válido.'); this.state.size = value.size; }
    if (value.textSize !== undefined) { if (!Number.isFinite(value.textSize) || value.textSize < 8 || value.textSize > 144) throw new Error('Tamaño de texto no válido.'); this.state.textSize = value.textSize; }
    if (value.textFont !== undefined) { if (!FONTS.has(value.textFont)) throw new Error('Tipografía no válida.'); this.state.textFont = value.textFont; }
    if (value.bold !== undefined) { if (typeof value.bold !== 'boolean') throw new Error('Formato no válido.'); this.state.bold = value.bold; }
    const selected = this.state.shapes[this.state.selected];
    if (selected && ['color', 'size', 'textSize', 'textFont', 'bold'].some(key => value[key] !== undefined)) {
      this.remember();
      this.state.shapes[this.state.selected] = { ...selected,
        ...(value.color !== undefined ? { color: value.color } : {}),
        ...(value.size !== undefined ? { weight: value.size / selected.viewportWidth } : {}),
        ...(selected.type === 'text' ? { textSize: this.state.textSize, textFont: this.state.textFont, bold: this.state.bold } : {}) };
    }
  }
  remember() { this.history.push(this.state.shapes.slice()); if (this.history.length > 30) this.history.shift(); }
  draft(value) { this.state.draft = value ? validateShape(value) : null; }
  commit(value) {
    if (this.state.shapes.length >= 250) throw new Error('Hay 250 anotaciones. Borra alguna para continuar.');
    const shape = validateShape(value); this.remember(); this.state.shapes.push(shape); this.state.draft = null; this.state.selected = null;
  }
  undo() { if (this.history.length) this.state.shapes = this.history.pop(); this.state.draft = null; this.state.selected = null; this.moving = null; }
  clear() { if (this.state.shapes.length) { this.remember(); this.state.shapes = []; } this.state.draft = null; this.state.selected = null; }
  erase(index) { if (Number.isInteger(index) && index >= 0 && index < this.state.shapes.length) { this.remember(); this.state.shapes.splice(index, 1); this.state.selected = null; } }
  select(index) {
    this.state.selected = Number.isInteger(index) && this.state.shapes[index] ? index : null;
    const item = this.state.shapes[this.state.selected];
    if (item) Object.assign(this.state, { color: item.color, size: Math.max(1, Math.min(16, Math.round(item.weight * item.viewportWidth))), ...(item.type === 'text' ? { textSize: item.textSize, textFont: item.textFont, bold: item.bold } : {}) });
  }
  move(value) {
    if (!value || !Number.isInteger(value.index) || !this.state.shapes[value.index]) throw new Error('Selección no válida.');
    if (value.phase === 'start') { this.select(value.index); this.remember(); this.moving = { index: value.index, shape: this.state.shapes[value.index] }; return; }
    if (!this.moving || this.moving.index !== value.index) return;
    if (value.phase === 'cancel') { this.state.shapes[value.index] = this.moving.shape; this.history.pop(); this.moving = null; return; }
    if (!Number.isFinite(value.dx) || !Number.isFinite(value.dy)) throw new Error('Movimiento no válido.');
    const original = this.moving.shape, points = [original.a, original.b, ...(original.points || [])];
    const dx = Math.max(-Math.min(...points.map(p => p.x)), Math.min(value.dx, 1 - Math.max(...points.map(p => p.x))));
    const dy = Math.max(-Math.min(...points.map(p => p.y)), Math.min(value.dy, 1 - Math.max(...points.map(p => p.y))));
    const moved = p => ({ x: p.x + dx, y: p.y + dy });
    this.state.shapes[value.index] = { ...original, a: moved(original.a), b: moved(original.b), ...(original.points ? { points: original.points.map(moved) } : {}) };
    if (value.phase === 'end') this.moving = null;
  }
}
module.exports = { AnnotationBoard, validateShape, FONTS, registerFonts };
