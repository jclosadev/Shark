const fs = require('node:fs/promises');
const path = require('node:path');
class KeyVault {
  constructor(root, storage) { this.file = path.join(root, 'groq-key.bin'); this.storage = storage; this.key = ''; }
  async load() {
    try {
      const encrypted = await fs.readFile(this.file);
      const result = await this.storage.decryptStringAsync(encrypted);
      if (!result.isTemporarilyUnavailable) this.key = result.result || '';
    } catch (error) { if (error.code !== 'ENOENT') this.unavailable = true; }
  }
  async set(value) {
    const key = typeof value === 'string' ? value.trim() : '';
    if (!key) { await fs.rm(this.file, { force: true }); this.key = ''; return; }
    if (key.length < 20 || key.length > 512 || /\s/.test(key)) throw new Error('La clave de Groq no parece válida.');
    if (!await this.storage.isAsyncEncryptionAvailable()) throw new Error('Windows no ha podido proteger la clave. Inténtalo de nuevo.');
    const encrypted = await this.storage.encryptStringAsync(key);
    await fs.writeFile(this.file + '.tmp', encrypted); await fs.rename(this.file + '.tmp', this.file);
    this.key = key; this.unavailable = false;
  }
}
class GroqTranscriber {
  constructor({ key, request = fetch, endpoint = 'https://api.groq.com/openai/v1' }) { this.key = key; this.request = request; this.endpoint = endpoint; }
  async verify(value) {
    const response = await this.request(this.endpoint + '/models', { headers: { Authorization: `Bearer ${value}` }, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(response.status === 401 ? 'Groq no reconoce esta API key.' : `Groq no ha respondido correctamente (${response.status}).`);
    return true;
  }
  async transcribe(files, language, onProgress = () => {}, signal, options = {}) {
    const key = this.key(); if (!key) throw new Error('Añade tu API key de Groq en Ajustes.');
    const paragraphs = [];
    for (let i = 0; i < files.length; i++) {
      const data = await fs.readFile(files[i]);
      if (data.length > 24 * 1024 * 1024) throw new Error('Un fragmento de audio supera el límite de Groq.');
      let response;
      for (let attempt = 0; attempt < 2; attempt++) {
        const body = new FormData(); body.append('file', new Blob([data], { type: 'audio/webm' }), `audio-${i + 1}.webm`);
        body.append('model', options.model || 'whisper-large-v3-turbo'); body.append('response_format', 'json');
        if (options.prompt) body.append('prompt', options.prompt);
        if (language !== 'auto') body.append('language', language);
        response = await this.request(this.endpoint + '/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(120000)]) : AbortSignal.timeout(120000) });
        if (response.status !== 429 || attempt) break;
        const seconds = Math.min(30, Math.max(1, Number(response.headers.get('retry-after')) || 3));
        await new Promise((resolve, reject) => { const timer = setTimeout(resolve, seconds * 1000); signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('Transcripción cancelada.')); }, { once: true }); });
      }
      if (!response.ok) throw new Error(response.status === 401 ? 'API key de Groq no válida. Actualízala en Ajustes.' : response.status === 429 ? 'Has alcanzado el límite de Groq. Puedes reintentar más tarde.' : `No se ha podido transcribir con Groq (${response.status}).`);
      const result = await response.json();
      if (typeof result.text !== 'string') throw new Error('Groq ha devuelto una respuesta no válida.');
      if (result.text.trim()) paragraphs.push(result.text.trim());
      await onProgress(paragraphs.join('\n\n'), i + 1, files.length);
    }
    return paragraphs.join('\n\n');
  }
}
module.exports = { KeyVault, GroqTranscriber };
