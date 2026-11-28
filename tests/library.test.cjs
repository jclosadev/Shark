const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Library, fingerprint, MAX_ITEMS, DELETE_TTL } = require('../src/library.cjs');
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shark-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const library = new Library(root);
  await library.load();
  return library;
}
const text = value => ({ kind: 'text', text: value, name: value, hash: fingerprint('text', value) });
test('recupera historial y ajustes tras reiniciar, sin duplicar copias', async t => {
  const library = await fixture(t);
  const first = await library.add(text('Diseño de Shark'));
  first.pinned = true;
  library.settings.captureClipboard = false;
  await library.add(text('Diseño de Shark'));
  const next = new Library(library.root);
  await next.load();
  assert.equal(next.items.length, 1);
  assert.equal(next.items[0].id, first.id);
  assert.equal(next.items[0].pinned, true);
  assert.equal(next.settings.captureClipboard, false);
});
test('limita el historial y conserva elementos fijados', async t => {
  const library = await fixture(t);
  const pinned = await library.add(text('Conservar'));
  pinned.pinned = true;
  const recording = await library.add({ kind: 'video', hash: 'recording', source: 'Grabación' });
  for (let i = 0; i < MAX_ITEMS + 3; i++) await library.add(text('Nota ' + i));
  assert.equal(library.items.length, MAX_ITEMS + 2);
  assert.ok(library.get(pinned.id));
  assert.ok(library.get(recording.id));
  assert.ok(!library.items.find(i => i.text === 'Nota 0'));
});
test('vaciar borra medios propios, preserva fijados y nunca borra originales importados', async t => {
  const library = await fixture(t);
  const original = path.join(library.root, 'original.mp4');
  const own = path.join(library.media, 'recording.webm');
  const recording = path.join(library.media, 'saved-recording.webm');
  await fs.writeFile(original, 'original');
  await fs.writeFile(own, 'recording');
  await fs.writeFile(recording, 'keep-recording');
  await library.add({ kind: 'video', hash: 'original', path: original, owned: false });
  await library.add({ kind: 'video', hash: 'owned', path: own, owned: true });
  const saved = await library.add({ kind: 'video', hash: 'saved', path: recording, owned: true, source: 'Grabación' });
  const pinned = await library.add(text('Fijado'));
  pinned.pinned = true;
  await library.clear();
  assert.equal(await fs.readFile(original, 'utf8'), 'original');
  await assert.rejects(fs.access(own), { code: 'ENOENT' });
  assert.deepEqual(library.items.map(i => i.id), [pinned.id, saved.id]);
  assert.equal(await fs.readFile(recording, 'utf8'), 'keep-recording');
});
test('no expone rutas internas ni HTML del portapapeles al renderer', async t => {
  const library = await fixture(t);
  await library.add({ ...text('Seguro'), path: 'C:\\secret.txt', html: '<script>bad()</script>' });
  const item = library.snapshot().items[0];
  assert.equal(item.path, undefined);
  assert.equal(item.html, undefined);
  assert.equal(item.hash, undefined);
});
test('rechaza contenido vacío y texto excesivo', async t => {
  const library = await fixture(t);
  assert.equal(await library.add(text('   ')), null);
  assert.equal(await library.add(text('a'.repeat(1024 * 1024 + 1))), null);
  await assert.rejects(library.add({ kind: 'executable' }), /no admitido/);
  assert.equal(library.items.length, 0);
});
test('borrar un vídeo es inmediato y deshacer sobrevive a un reinicio', async t => {
  const library = await fixture(t);
  const file = path.join(library.media, 'undo.webm'); await fs.writeFile(file, 'keep');
  const item = await library.add({ kind: 'video', name: 'Vídeo', hash: 'undo', path: file, owned: true, source: 'Grabación' });
  await library.remove(item.id); assert.equal(library.items.length, 0); assert.equal(await fs.readFile(file, 'utf8'), 'keep');
  const next = new Library(library.root); await next.load();
  assert.equal(await next.undoDelete(item.id), true); assert.equal(next.items[0].id, item.id);
  await next.purgeDeleted(Date.now() + DELETE_TTL + 1); assert.equal(await fs.readFile(file, 'utf8'), 'keep');
});
test('la eliminación definitiva espera al plazo de deshacer y conserva archivos importados', async t => {
  const library = await fixture(t);
  const own = path.join(library.media, 'delete.webm'), imported = path.join(library.root, 'original.webm');
  await fs.writeFile(own, 'delete'); await fs.writeFile(imported, 'original');
  const item = await library.add({ kind: 'video', hash: 'delete', path: own, owned: true });
  const original = await library.add({ kind: 'video', hash: 'original', path: imported, owned: false });
  await library.remove(item.id); await library.remove(original.id);
  await library.purgeDeleted(); assert.equal(await fs.readFile(own, 'utf8'), 'delete');
  await library.purgeDeleted(Date.now() + DELETE_TTL + 1);
  await assert.rejects(fs.access(own), { code: 'ENOENT' }); assert.equal(await fs.readFile(imported, 'utf8'), 'original'); assert.equal(await library.undoDelete(item.id), false);
});
