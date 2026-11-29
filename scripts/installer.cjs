const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const root=path.join(__dirname,'..');
function run(exe,args){return new Promise((resolve,reject)=>{const process=spawn(exe,args,{cwd:root,windowsHide:true,stdio:'inherit'});process.on('error',reject);process.on('exit',code=>code===0?resolve():reject(new Error(`Installer command failed (${code})`)));});}
async function compileInstaller(payload,output,{test=false}={}){
 const temp=path.join(root,'.local','installer-build',test?'test':'release');await fs.mkdir(temp,{recursive:true});
 const version=require('../package.json').version,csc=path.join(process.env.WINDIR||'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319','csc.exe'),framework=path.dirname(csc);
 await fs.writeFile(path.join(temp,'version.txt'),version);await fs.writeFile(path.join(temp,'hash.txt'),crypto.createHash('sha256').update(await fs.readFile(payload)).digest('hex'));
 await fs.writeFile(path.join(temp,'AssemblyInfo.cs'),`using System.Reflection;[assembly:AssemblyTitle("Shark Setup")][assembly:AssemblyProduct("Shark")][assembly:AssemblyDescription("Instalador de Shark")][assembly:AssemblyVersion("${version}.0")][assembly:AssemblyFileVersion("${version}.0")]`);
 await fs.mkdir(path.dirname(output),{recursive:true});
 const refs=['System.Xaml.dll',...['WindowsBase.dll','PresentationCore.dll','PresentationFramework.dll'].map(name=>path.join('WPF',name)),'System.Windows.Forms.dll'].map(name=>'/reference:'+path.join(framework,name));
 await run(csc,['/nologo','/target:winexe','/platform:x64','/optimize+','/out:'+output,'/win32icon:'+path.join(root,'assets','icon.ico'),...(test?['/define:TEST_SETUP']:[]),...refs,
  '/resource:'+path.join(root,'installer','Installer.xaml')+',Layout','/resource:'+path.join(root,'assets','icon.png')+',Logo','/resource:'+path.join(temp,'version.txt')+',Version','/resource:'+path.join(temp,'hash.txt')+',PayloadHash','/resource:'+payload+',Payload',path.join(root,'installer','SharkSetup.cs'),path.join(temp,'AssemblyInfo.cs')]);
 await run(output,['--verify-payload']);return output;
}
module.exports={compileInstaller,run};
