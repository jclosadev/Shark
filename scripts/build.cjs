const {build,Platform,Arch}=require('electron-builder');
const fs=require('node:fs/promises');
const path=require('node:path');
const source=require('../assets/update-source.json');
const repository=process.env.GITHUB_REPOSITORY||source.repository;
if(!/^[\w.-]+\/[\w.-]+$/.test(repository))throw new Error('Configura un repositorio de GitHub válido antes de distribuir Shark.');
const [owner,repo]=repository.split('/');
(async()=>{
  await fs.writeFile(path.join(__dirname,'..','assets','update-source.json'),JSON.stringify({repository})+'\n');
  await build({targets:Platform.WINDOWS.createTarget(process.argv.includes('--portable-only')?['portable']:['nsis','portable'],Arch.x64),publish:'never',config:{publish:[{provider:'github',owner,repo,releaseType:'release'}]}});
})().catch(error=>{console.error(error);process.exitCode=1;});
