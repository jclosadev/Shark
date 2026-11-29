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
  if(!process.argv.includes('--portable-only')){
    const version=require('../package.json').version,release=path.join(__dirname,'..','release');
    await require('./installer.cjs').compileInstaller(path.join(release,`Shark-Update-${version}-x64.exe`),path.join(release,`Shark-Setup-${version}-x64.exe`));
    const feed=await fs.readFile(path.join(release,'latest.yml'),'utf8');
    const sha=require('node:crypto').createHash('sha512').update(await fs.readFile(path.join(release,`Shark-Update-${version}-x64.exe`))).digest('base64');
    if(!feed.includes(`url: Shark-Update-${version}-x64.exe`)||!feed.includes(sha)||feed.includes(`Shark-Setup-${version}`))throw new Error('El feed debe apuntar al paquete interno de actualización con su hash correcto.');
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
