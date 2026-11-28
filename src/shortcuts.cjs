const DEFAULT_SHORTCUTS = { library: 'Control+Shift+Space', recorder: 'Control+Shift+9', stop: 'Control+Shift+0', controls: 'Control+Alt+Shift+H', pause: 'Control+Alt+Shift+P', clipboard: 'Control+Alt+Shift+V', recordings: 'Control+Alt+Shift+L', settings: 'Control+Alt+Shift+Comma' };
function validateShortcuts(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Atajos no válidos.');
  const result = { ...DEFAULT_SHORTCUTS, ...value }, used = new Set();
  for (const [action, accelerator] of Object.entries(result)) {
    if (!Object.hasOwn(DEFAULT_SHORTCUTS, action) || typeof accelerator !== 'string' || accelerator.length > 80 || accelerator && !/^(?:(?:Control|CommandOrControl|Ctrl|Alt|Shift|Super)\+)+(?:[A-Z0-9]|Space|Comma|Period|F(?:[1-9]|1[0-9]|2[0-4])|Home|End|Insert|Delete|Up|Down|Left|Right)$/i.test(accelerator)) throw new Error('Usa Ctrl, Alt o Shift junto con una tecla.');
    const normalized = accelerator.toLowerCase().replace(/commandorcontrol|ctrl/g,'control');
    if (accelerator && used.has(normalized)) throw new Error('Dos funciones no pueden compartir el mismo atajo.');
    if (accelerator) used.add(normalized);
  }
  return result;
}
class ShortcutManager {
  constructor(api, handlers, simulated = false) { this.api = api; this.handlers = handlers; this.simulated = simulated; this.current = null; this.status = {}; }
  install(value, rollback = true) {
    const next = validateShortcuts(value), previous = this.current;
    if (!this.simulated) this.api.unregisterAll();
    const status = {};
    for (const [action, accelerator] of Object.entries(next)) {
      try { status[action] = !accelerator || this.simulated || this.api.register(accelerator, this.handlers[action]); } catch { status[action] = false; }
    }
    if (rollback && previous && Object.values(status).some(active => !active)) {
      this.install(previous, false); throw new Error('Un atajo está ocupado por otra aplicación. Se han conservado los anteriores.');
    }
    this.current = next; this.status = status; return status;
  }
}
module.exports = { DEFAULT_SHORTCUTS, validateShortcuts, ShortcutManager };
