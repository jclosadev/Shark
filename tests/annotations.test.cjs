const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AnnotationBoard, validateShape } = require('../src/annotations.cjs');
const shape = (type = 'rect') => ({ type, color: '#ef897d', weight: .003, viewportWidth: 1920, a: { x: .1, y: .2 }, b: { x: .8, y: .7 } });
test('valida coordenadas normalizadas y rechaza entradas arbitrarias', () => {
  assert.deepEqual(validateShape(shape()), shape());
  for (const invalid of [{ ...shape(), color: 'url(evil)' }, { ...shape(), a: { x: Infinity, y: 0 } }, { ...shape(), b: { x: 2, y: 1 } }, { ...shape(), weight: NaN }, { ...shape(), type: 'script' }]) assert.throws(() => validateShape(invalid));
  assert.throws(() => validateShape({ ...shape('pen'), points: Array(4001).fill({ x: .1, y: .2 }) }));
  assert.throws(() => validateShape({ ...shape('text'), text: 'a'.repeat(501) }));
});
test('mover una figura conserva su geometría, se limita al lienzo y se deshace en un paso',()=>{
  const board=new AnnotationBoard();board.commit(shape());board.move({index:0,phase:'start'});board.move({index:0,phase:'update',dx:.1,dy:.1});board.move({index:0,phase:'end',dx:.9,dy:.9});
  const moved=board.state.shapes[0];assert.ok(Math.abs(moved.b.x-1)<1e-8);assert.ok(Math.abs((moved.b.x-moved.a.x)-.7)<1e-8);board.undo();assert.deepEqual(board.state.shapes[0],shape());
});
test('la fuente, el tamaño y la negrita son independientes del grosor y editables después',()=>{
  const board=new AnnotationBoard();board.commit({...shape('text'),text:'Título',textSize:14,textFont:'Georgia',bold:true});board.select(0);board.configure({size:8});assert.equal(board.state.shapes[0].textSize,14);board.configure({textSize:36,textFont:'Arial',bold:false});assert.equal(board.state.shapes[0].textSize,36);assert.equal(board.state.shapes[0].textFont,'Arial');assert.equal(board.state.shapes[0].bold,false);assert.throws(()=>board.configure({textFont:'url(script)'}));
});
test('deshacer restaura tanto trazos borrados como un lienzo limpiado', () => {
  const board = new AnnotationBoard(); board.commit(shape()); board.commit(shape('ellipse'));
  board.erase(0); assert.equal(board.state.shapes.length, 1);
  board.undo(); assert.equal(board.state.shapes.length, 2);
  board.clear(); assert.equal(board.state.shapes.length, 0);
  board.undo(); assert.equal(board.state.shapes.length, 2);
  board.undo(); assert.equal(board.state.shapes.length, 1);
});
test('la configuración rechaza herramientas inválidas y reset vacía la sesión', () => {
  const board = new AnnotationBoard(); board.configure({ tool: 'pen', color: '#f1ede4', size: 5 });
  board.commit({ ...shape('pen'), points: [{ x: .1, y: .2 }, { x: .2, y: .3 }] });
  assert.throws(() => board.configure({ tool: '__proto__' }));
  board.reset(); assert.equal(board.state.tool, 'pointer'); assert.equal(board.state.shapes.length, 0); assert.equal(board.history.length, 0);
});
