const hex=value=>[1,3,5].map(at=>parseInt(value.slice(at,at+2),16));
const mix=(a,b,amount)=>'#'+hex(a).map((value,index)=>Math.round(value+(hex(b)[index]-value)*amount).toString(16).padStart(2,'0')).join('');
function luminance(color){const channels=hex(color).map(value=>{const x=value/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;}
function contrast(a,b){const values=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (values[0]+.05)/(values[1]+.05);}
function customPalette(background,accent='#c8baa2'){
 let ink=contrast(background,'#f5f6f0')>=contrast(background,'#20251f')?'#f5f6f0':'#20251f';
 if(contrast(background,ink)<4.5)ink=contrast(background,'#ffffff')>=contrast(background,'#000000')?'#ffffff':'#000000';
 const dark=ink==='#f5f6f0'||ink==='#ffffff',opposite=dark?'#000000':'#ffffff',surfaceTint=contrast(mix(background,ink,.09),ink)>=4.5?ink:opposite;
 return {bg:background,surface:mix(background,surfaceTint,.045),hover:mix(background,surfaceTint,.09),line:mix(background,ink,.17),ink,muted:mix(background,ink,.7),soft:mix(background,ink,.48),sidebar:mix(background,opposite,.08),accent:contrast(background,accent)>=3?accent:mix(accent,ink,.65),dark};
}
const palette=(bg,surface,accent,other={})=>({...customPalette(bg,accent),surface,...other});
const THEMES=[
 {id:'dark',name:'Shark oscuro',primary:true,palette:palette('#171918','#202320','#c8baa2',{sidebar:'#1d211e',muted:'#afb7ac',line:'#353c35'})},
 {id:'midnight',name:'Azul noche',primary:true,palette:palette('#151d28','#1e2938','#a8c9e4')},
 {id:'forest',name:'Bosque',primary:true,palette:palette('#17231e','#213028','#b8cfad')},
 {id:'slate',name:'Pizarra',primary:true,palette:palette('#192326','#243236','#a6ced0')},
 {id:'sand-dark',name:'Arena',primary:true,palette:palette('#25211b','#322b22','#ddc4a2')},
 {id:'plum',name:'Ciruela',primary:true,palette:palette('#241c29','#33263a','#d0b8cc')},
 {id:'light',name:'Shark claro',palette:palette('#f4f2ec','#eae7df','#746047')},
 {id:'system',name:'Según Windows',palette:palette('#171918','#202320','#c8baa2')},
 {id:'nord',name:'Nord',palette:palette('#2e3440','#3b4252','#88c0d0',{sidebar:'#272e3a',line:'#4c566a',ink:'#eceff4',muted:'#bdc7d6'})},
 {id:'one-dark',name:'One Dark',palette:palette('#282c34','#303540','#61afef',{sidebar:'#21252b',line:'#464e5c',ink:'#e3e8f0',muted:'#a7b0be'})},
 {id:'github-dark',name:'GitHub Dark',palette:palette('#0d1117','#161b22','#58a6ff',{sidebar:'#090d12',line:'#30363d',ink:'#e6edf3',muted:'#a3afbc'})},
 {id:'dracula',name:'Dracula',palette:palette('#282a36','#343746','#8be9fd',{sidebar:'#22242f',line:'#52566a',ink:'#f8f8f2',muted:'#bac2de'})}
];
function paletteFor(settings,effectiveAppearance){const theme=THEMES.find(theme=>theme.id===effectiveAppearance)||THEMES[0];return {...(settings.customBackground?customPalette(settings.customBackground,theme.palette.accent):theme.palette),theme:effectiveAppearance,customBackground:settings.customBackground||''};}
module.exports={THEMES,paletteFor,customPalette,contrast};
