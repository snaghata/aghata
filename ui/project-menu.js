import { loadSample } from '../audio/sample-files.js?h=f4a15fdd787a1862';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { projectData, projectInfo, restoreProject } from '../storage/projects.js?h=f0ba7f77dcce89da';
import { viewState } from './session.js?h=2aaf0cef49ae6621';
import { $ } from './svg.js?h=02bc7a6934c5b6a0';

function saveProject(){try{const data=projectData(),json=JSON.stringify(data);const blob=new Blob([json],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`${projectInfo.name.replace(/[\\/:*?"<>|]+/g,'-')||'aghata-project'}.aghata`;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);uiUpdates.status('saved');}catch(e){uiUpdates.status('could not save');}}

function bindProjectFileEvents(){
$('project-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());restoreProject(data);projectInfo.name=f.name.replace(/\.[^.]+$/,'')||projectInfo.name;uiUpdates.all();uiUpdates.status('loaded');}catch{uiUpdates.status('could not load');}e.target.value='';};
$('sample-file').onchange=async e=>{const f=e.target.files[0],ball=viewState.sampleImportBall??ballState.selectedBall;viewState.sampleImportBall=null;if(!f)return;try{await loadSample(ball,f);uiUpdates.sound();uiUpdates.status(f.name);}catch{uiUpdates.status('could not load sample');}e.target.value='';};
}

export { saveProject, bindProjectFileEvents };
