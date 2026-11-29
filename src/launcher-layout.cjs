function launcherAnchor(bounds,expanded,left,scale){return {x:bounds.x+(expanded&&left?192*scale:0),y:bounds.y+(expanded?104*scale:0)};}
function launcherLayout(anchor,area,{scale=1,expanded=false,recording=false}={}){
 const fitted=Math.max(.25,Math.min(scale,(area.width-8)/272,(area.height-8)/296));
 const width=Math.round((expanded?272:recording?168:80)*fitted),height=Math.round((expanded?296:84)*fitted);
 const left=expanded&&anchor.x+width>area.x+area.width;
 const x=anchor.x-(left?192*fitted:0),y=anchor.y-(expanded?104*fitted:0);
 return {scale:fitted,left,bounds:{x:Math.round(Math.max(area.x,Math.min(x,area.x+area.width-width))),y:Math.round(Math.max(area.y,Math.min(y,area.y+area.height-height))),width,height}};
}
function panelLayout(anchor,area,{width,height,scale=1,recording=false}){
 const size={width:Math.min(width,area.width),height:Math.min(height,area.height)},gap=16*scale;
 const right=anchor.x+(recording?168:80)*scale+gap,left=anchor.x-gap-size.width;
 const x=right+size.width<=area.x+area.width?right:left>=area.x?left:right;
 return {x:Math.round(Math.max(area.x,Math.min(x,area.x+area.width-size.width))),y:Math.round(Math.max(area.y,Math.min(anchor.y+40*scale-size.height/2,area.y+area.height-size.height))),...size};
}
module.exports={launcherAnchor,launcherLayout,panelLayout};
