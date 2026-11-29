function launcherAnchor(bounds,expanded,left,scale){return {x:bounds.x+(expanded&&left?236*scale:0),y:bounds.y+(expanded?100*scale:0)};}
function launcherLayout(anchor,area,{scale=1,expanded=false,recording=false}={}){
 const fitted=Math.max(.25,Math.min(scale,(area.width-8)/316,(area.height-8)/284));
 const width=Math.round((expanded?316:recording?168:80)*fitted),height=Math.round((expanded?284:84)*fitted);
 const left=expanded&&anchor.x+width>area.x+area.width;
 const x=anchor.x-(left?236*fitted:0),y=anchor.y-(expanded?100*fitted:0);
 return {scale:fitted,left,bounds:{x:Math.round(Math.max(area.x,Math.min(x,area.x+area.width-width))),y:Math.round(Math.max(area.y,Math.min(y,area.y+area.height-height))),width,height}};
}
module.exports={launcherAnchor,launcherLayout};
