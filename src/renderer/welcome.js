import {fin,icon} from './icons.js';
import {applyState} from './locale.js';
const api=window.shark,state=await api.state();applyState(state);
document.querySelector('#welcome-mark').innerHTML=fin;document.querySelector('#welcome-close').innerHTML=icon('close');
document.querySelector('#welcome-version').textContent='Versión '+state.releaseNews.version;
document.querySelector('#welcome-notes').textContent=state.releaseNews.notes;
document.querySelector('#welcome-start').addEventListener('click',()=>api.dismissNews(true));
document.querySelector('#welcome-close').addEventListener('click',()=>api.dismissNews(false));
document.addEventListener('keydown',event=>{if(event.key==='Escape')api.dismissNews(false);});
