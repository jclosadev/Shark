let settings={},context;
export function preferencesChanged(value){
 settings=value.settings||{};const root=document.documentElement;root.dataset.motion=settings.animations===false?'off':'on';root.dataset.accent=settings.accent||'sand';root.dataset.editorTheme='true';root.style.setProperty('--ui-scale',settings.uiScale||1);root.style.setProperty('--preview-lines',settings.previewLines||2);
 const theme=value.effectiveAppearance||settings.appearance||'dark',chosen=value.themes?.find(entry=>entry.id===theme)?.palette;
 const palette=value.palette?.theme===theme&&value.palette.customBackground===(settings.customBackground||'')?value.palette:chosen;
 if(!palette)return;
 for(const token of ['bg','surface','hover','line','ink','muted','soft','sidebar'])root.style.setProperty('--'+token,palette[token]);
 root.style.setProperty('--strong-ink',palette.ink);
 root.style.setProperty('--accent',settings.accent==='blue'?'#85b7e2':settings.accent==='white'?(palette.dark?'#e5e2d8':'#414b3e'):palette.accent);
 root.style.setProperty('--launcher-surface',palette.dark?palette.surface:'#202620');root.style.setProperty('--launcher-border',palette.dark?palette.line:'#485044');
}
export async function playCue({name,volume}){
  if(volume<=0)return;
  try{
    context??=new AudioContext();await context.resume();const now=context.currentTime;
    const tones={click:[[720,0,.035]],start:[[520,0,.065],[780,.055,.09]],stop:[[680,0,.07],[440,.06,.1]],pause:[[480,0,.055]],resume:[[640,0,.055]],saved:[[660,0,.07],[880,.06,.11]]};
    for(const[frequency,offset,length]of tones[name]||tones.click){const oscillator=context.createOscillator(),gain=context.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,now+offset);gain.gain.setValueAtTime(0,now+offset);gain.gain.linearRampToValueAtTime(Math.min(.12,volume*.15),now+offset+.006);gain.gain.exponentialRampToValueAtTime(.0001,now+offset+length);oscillator.connect(gain).connect(context.destination);oscillator.start(now+offset);oscillator.stop(now+offset+length+.01);}
  }catch{/* A device without an audio output stays usable. */}
}
export function installFeedback(api,receiver=false){
  api.state().then(preferencesChanged);api.onState(preferencesChanged);if(receiver)api.onSound(playCue);
  document.addEventListener('click',event=>{if(event.isTrusted&&event.target.closest('button')&&settings.soundEffects&&settings.navigationSounds)api.feedback('click');});
}
