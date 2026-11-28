const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
let failed = false;
for (const dir of ['src', 'scripts', 'tests']) {
  for (const name of fs.readdirSync(dir).filter(n => /\.(cjs|js)$/.test(n))) {
    const result = spawnSync(process.execPath, ['--check', path.join(dir, name)], { stdio: 'inherit' });
    if (result.status !== 0) failed = true;
  }
}
if (failed) process.exitCode = 1;
else console.log('Sintaxis correcta.');
