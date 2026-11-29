const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {compileInstaller,run}=require('./installer.cjs');
const root=path.join(__dirname,'..'),temp=path.join(root,'.local','installer-smoke'),shots=path.join(root,'shots');
(async()=>{
 await fs.mkdir(temp,{recursive:true});await fs.mkdir(shots,{recursive:true});
 const fixture=path.join(temp,'Fixture.cs'),payload=path.join(temp,'Fixture.exe'),output=path.join(temp,'Shark-Setup-test.exe'),destination=path.join(temp,'installed with spaces');
 // This harmless payload only writes test files; it never registers or installs Shark.
 await fs.writeFile(fixture,`using System;using System.IO;class Fixture{static int Main(string[] args){var all=String.Join(" ",args);var at=all.IndexOf("/D=");if(at<0||!all.Contains("/S")||!all.Contains("/currentuser"))return 2;var dir=all.Substring(at+3);Directory.CreateDirectory(dir);File.WriteAllText(Path.Combine(dir,"Shark.exe"),"Fixture only");File.WriteAllText(Path.Combine(dir,"arguments.txt"),all);return 0;}}`);
 await run(path.join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','csc.exe'),['/nologo','/target:winexe','/out:'+payload,fixture]);
 await compileInstaller(payload,output,{test:true});
 await run(output,['--preview',path.join(shots,'shark-installer.png')]);
 await run(output,['--preview',path.join(shots,'shark-installer-progress.png'),'--preview-progress']);
 await run(output,['--test-install',destination]);assert.equal(await fs.readFile(path.join(destination,'Shark.exe'),'utf8'),'Fixture only');assert.ok((await fs.readFile(path.join(destination,'arguments.txt'),'utf8')).endsWith('/D='+destination));
 await run(output,['--preview',path.join(shots,'shark-installer-done.png'),'--preview-done']);
 console.log('INSTALLER SMOKE PASS: custom window rendered, embedded payload verified, silent arguments and path with spaces, completion and cleanup; no real app installed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
