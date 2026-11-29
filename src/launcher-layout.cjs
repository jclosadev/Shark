function launcherAnchor(bounds,expanded,left,scale){return {x:bounds.x+(expanded&&left?240*scale:0),y:bounds.y+(expanded?104*scale:0)};}
function launcherLayout(anchor,area,{scale=1,expanded=false,recording=false}={}){
 const fitted=Math.max(.25,Math.min(scale,(area.width-8)/320,(area.height-8)/296));
 const width=Math.round((expanded?320:recording?168:80)*fitted),height=Math.round((expanded?296:84)*fitted);
 const left=expanded&&anchor.x+width>area.x+area.width;
 const x=anchor.x-(left?240*fitted:0),y=anchor.y-(expanded?104*fitted:0);
 return {scale:fitted,left,bounds:{x:Math.round(Math.max(area.x,Math.min(x,area.x+area.width-width))),y:Math.round(Math.max(area.y,Math.min(y,area.y+area.height-height))),width,height}};
}
module.exports={launcherAnchor,launcherLayout};
