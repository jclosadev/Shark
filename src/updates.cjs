class UpdateService {
  constructor({ packaged, portable, factory, changed, version, busy }) { Object.assign(this, { packaged, portable, factory, changed, version, busy }); this.state = { status: packaged ? 'unconfigured' : 'development', version }; this.updater = null; this.repository = ''; }
  emit(value) { this.state = { ...this.state, ...value }; this.changed?.(this.state); }
  configure(settings, fallback = '') {
    const repository = settings.updateRepository || fallback;
    if (!this.packaged) return;
    if (!repository) { this.emit({ status: 'unconfigured', message: 'Configura el repositorio de GitHub para buscar versiones.' }); return; }
    if (this.portable) { this.emit({ status: 'portable', repository, message: 'Instala la edición Setup para actualizar desde la aplicación.' }); return; }
    if (!this.updater || this.repository !== repository) {
      this.updater?.removeAllListeners(); this.repository = repository;
      const [owner, repo] = repository.split('/'); this.updater = this.factory({ provider: 'github', owner, repo });
      this.updater.autoInstallOnAppQuit = false;
      this.updater.on('checking-for-update', () => this.emit({ status: 'checking', message: 'Buscando actualizaciones…' }));
      this.updater.on('update-available', info => this.emit({ status: 'available', nextVersion: info.version, message: 'Hay una nueva versión disponible.' }));
      this.updater.on('update-not-available', () => this.emit({ status: 'current', message: 'Ya tienes la última versión.' }));
      this.updater.on('download-progress', progress => this.emit({ status: 'downloading', percent: progress.percent, message: 'Descargando actualización…' }));
      this.updater.on('update-downloaded', info => this.emit({ status: 'downloaded', nextVersion: info.version, message: 'Actualización lista para instalar.' }));
      this.updater.on('error', error => this.emit({ status: 'error', message: 'No se ha podido actualizar. Comprueba el repositorio y las Releases publicadas.', detail: error.code || '' }));
      this.emit({ status: 'idle', repository, message: 'Listo para buscar actualizaciones.' });
    }
    this.updater.autoDownload = settings.autoDownloadUpdates; this.updater.allowPrerelease = settings.allowPrerelease;
  }
  async check() { if (!this.updater) { this.changed?.(this.state); return this.state; } if (this.busy()) throw new Error('Espera a que termine la grabación antes de actualizar.'); await this.updater.checkForUpdates(); return this.state; }
  async download() { if (!this.updater) throw new Error(this.state.message || 'No hay origen de actualizaciones.'); if (this.busy()) throw new Error('Termina la grabación antes de descargar la actualización.'); await this.updater.downloadUpdate(); }
  install() { if (this.busy()) throw new Error('Termina la grabación y las transcripciones antes de reiniciar.'); if (this.state.status !== 'downloaded') throw new Error('Primero descarga la actualización.'); this.updater.quitAndInstall(false, true); }
}
module.exports = { UpdateService };
