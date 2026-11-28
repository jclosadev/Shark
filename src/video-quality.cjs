function videoDimensions(width,height,resolution='native'){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<2||height<2||width>32768||height>32768||!['native','720','1080','1440','2160'].includes(resolution))throw new Error('Resolución de pantalla no válida.');
 const scale=resolution==='native'?1:Math.min(1,Number(resolution)/height);
 return {width:Math.max(2,Math.floor(width*scale/2)*2),height:Math.max(2,Math.floor(height*scale/2)*2)};
}
module.exports={videoDimensions};
