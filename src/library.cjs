const {replaceFile}=require('./files.cjs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');

const MAX_ITEMS = 250;
const MAX_TEXT = 1024 * 1024;
const DELETE_TTL = 8000;
const TYPES = new Set(['text', 'image', 'file', 'video']);
const { DEFAULT_SHORTCUTS } = require('./shortcuts.cjs');
const fingerprint = (kind, value) => createHash('sha256').update(kind).update(value).digest('hex');

class Library {
  constructor(root) {
    this.root = root;
    this.media = path.join(root, 'media');
    this.file = path.join(root, 'library.json');
    this.items = [];
    this.deleted = [];
    this.settings = { captureClipboard: true, microphone: true, frameRate: 30, setupComplete: false, uiLanguage: 'es', voiceLanguage: 'es', appearance: 'dark', customBackground:'', audioMode: 'microphone', microphoneId: '', autoTranscribe: true, startWithWindows: false,
      animations: true, accent: 'sand', uiScale: 1, launcherOpacity: 1, launcherScale:1, launcherAlwaysOnTop: true, shortcuts: { ...DEFAULT_SHORTCUTS }, soundEffects: true, soundVolume: .25, navigationSounds: true, recordingSounds: true, soundsWhileRecording: false, videoResolution: 'native', videoBitrate: 12000000, audioBitrate: 128000, hideControlsOnStart: false, showPreviewAfterRecord: true, showSizes: true, maxHistory: 250, captureDuringRecording: true, previewLines: 2, echoCancellation: true, noiseSuppression: true, microphoneGain: 1, systemGain: 1, groqModel: 'whisper-large-v3-turbo', transcriptionPrompt: '', updateRepository: '', autoCheckUpdates: true, autoDownloadUpdates: false, allowPrerelease: false };
    this.pending = Promise.resolve();
  }
  async load() {
    await fs.mkdir(this.media, { recursive: true });
    try {
      const data = JSON.parse(await fs.readFile(this.file, 'utf8'));
      this.items = Array.isArray(data.items) ? data.items.filter(i => TYPES.has(i.kind) && typeof i.id === 'string') : [];
      this.deleted = Array.isArray(data.deleted) ? data.deleted.filter(i => TYPES.has(i.kind) && typeof i.id === 'string' && Number.isFinite(i.deletedAt)) : [];
      Object.assign(this.settings, data.settings);
    } catch (error) {
      if (error.code !== 'ENOENT') throw new Error('No se ha podido leer el historial local.', { cause: error });
    }
    await this.purgeDeleted();
  }
  save() {
    const data = JSON.stringify({ version: 2, items: this.items, deleted: this.deleted, settings: this.settings });
    this.pending = this.pending.catch(() => {}).then(async () => {
      await fs.writeFile(this.file + '.tmp', data, 'utf8');
      await replaceFile(this.file + '.tmp', this.file);
    });
    return this.pending;
  }
  get(id) { return this.items.find(item => item.id === id); }
  async add(data) {
    if (!TYPES.has(data.kind)) throw new Error('Tipo de contenido no admitido.');
    if (data.kind === 'text' && (!data.text?.trim() || Buffer.byteLength(data.text) > MAX_TEXT)) return null;
    const existing = this.items.find(i => i.hash === data.hash);
    if (existing) {
      existing.updatedAt = Date.now();
      this.items = [existing, ...this.items.filter(i => i !== existing)];
      await this.save();
      return existing;
    }
    const item = { ...data, id: data.id || randomUUID(), pinned: false, createdAt: Date.now(), updatedAt: Date.now() };
    this.items.unshift(item);
    const unpinned = this.items.filter(i => !i.pinned && i.source !== 'Grabación');
    const expired = unpinned.slice(this.settings.maxHistory || MAX_ITEMS);
    this.items = this.items.filter(i => !expired.includes(i));
    await this.save();
    await Promise.all(expired.map(i => this.removeOwnedMedia(i)));
    return item;
  }
  async removeOwnedMedia(item) {
    const files = [...(item.owned && item.path ? [item.path] : []), ...(item.audioPaths || []), ...[item.posterPath,item.shareVideoPath,item.shareTranscriptPath].filter(Boolean)];
    await Promise.all(files.filter(file => path.dirname(file) === this.media && !this.items.some(i => i.path === file || i.audioPaths?.includes(file) || [i.posterPath,i.shareVideoPath,i.shareTranscriptPath].includes(file))).map(file => fs.rm(file, { force: true }).catch(() => {})));
  }
  async remove(id) {
    const item = this.get(id);
    if (!item) return;
    this.items = this.items.filter(i => i.id !== id);
    this.deleted.push({ ...item, deletedAt: Date.now() });
    await this.save();
    return item.id;
  }
  async undoDelete(id) {
    const item = this.deleted.find(i => i.id === id && Date.now() - i.deletedAt < DELETE_TTL);
    if (!item) return false;
    this.deleted = this.deleted.filter(i => i.id !== id);
    const { deletedAt: _deletedAt, ...restored } = item;
    this.items.unshift(restored);
    this.items.sort((a, b) => b.updatedAt - a.updatedAt);
    await this.save();
    return true;
  }
  async purgeDeleted(now = Date.now()) {
    const expired = this.deleted.filter(i => now - i.deletedAt >= DELETE_TTL);
    if (!expired.length) return;
    this.deleted = this.deleted.filter(i => !expired.includes(i));
    await this.save();
    await Promise.all(expired.map(i => this.removeOwnedMedia(i)));
  }
  async clear() {
    const removed = this.items.filter(i => !i.pinned && i.source !== 'Grabación');
    this.items = this.items.filter(i => i.pinned || i.source === 'Grabación');
    await this.save();
    await Promise.all(removed.map(i => this.removeOwnedMedia(i)));
  }
  snapshot() {
    return {
      settings: { ...this.settings },
      items: this.items.map(({ path: _path, hash: _hash, html: _html, audioPaths: _audioPaths, posterPath: _posterPath,shareVideoPath:_shareVideo,shareTranscriptPath:_shareText,shareTranscriptHash:_shareHash, ...item }) => ({
        shareReady:item.shareState==='ready'&&Boolean(_shareVideo)&&(!(_audioPaths?.length||item.audioMode&&item.audioMode!=='none')||item.transcriptionStatus==='done'&&(!item.transcript?.trim()||Boolean(_shareText)&&_shareHash===createHash('sha256').update(item.transcript).digest('hex'))),hasSharedTranscript:Boolean(_shareText),
        ...item, url: item.kind === 'image' || item.kind === 'video' ? `shark://media/${item.id}` : undefined
        , posterURL: _posterPath ? `shark://media/${item.id}?poster=1` : undefined
      }))
    };
  }
}
module.exports = { Library, fingerprint, MAX_ITEMS, DELETE_TTL };
