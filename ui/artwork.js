import { AGHATA_SVGS } from '../ui-source.js?h=3e06c8e9cdaf10ac';
import { bindBallTable } from './ball-table.js?h=f55f6ad2a430a02f';
import { bindDrum } from './drum-panel.js?h=de72eaf8e6f79ef5';
import { bindPlayheadButtons } from './playhead-controls.js?h=841a826b3c213405';
import { bindSampler } from './sampler-panel.js?h=3392fc85c60cc290';
import { bindSequencer } from './sequencer.js?h=3c5d5b9071e3a747';
import { bindDelayPanel } from './delay-panel.js?h=97de9c95e88be0f8';
import { bindTransportPanel } from './transport-panel.js?h=df603498da4cccd5';
import { svg, themeArtwork } from './svg.js?h=02bc7a6934c5b6a0';
import { bindSynth } from './synth-panel.js?h=ed32f4f816c5da4b';

// Advanced artwork comes from the new layout SVG (AGHATA_SVGS.layout). The
// synthesizer panel keeps the original advanced artwork, addressed by its
// original child index (v.synthArt[i]); the sampler panel keeps its own SVG.
function prepareAdvancedArtwork(v){
 const o=v.orig;
 v.seq=o[28];v.table=o[37];v.playheadArt=o[33];v.tempoArt=o[43];
 v.looperArt={panel:o[34],column:o[35],save:o[36],play:o[39],sync:o[40],saveText:o[38],playText:o[41],syncText:o[42]};
 v.bottomButtons={scale:o[44],walls:o[45],warp:o[46]};
 const legacy=new DOMParser().parseFromString(AGHATA_SVGS.advanced,'image/svg+xml').documentElement,parts=[...legacy.children];
 const synth=svg('g',{'data-panel':'synthesizer'});v.synth=synth;v.synthArt=[];
 for(let i=28;i<86;i++){if(i>=78&&i<=80)continue;const node=document.importNode(parts[i],true);v.synthArt[i]=node;synth.append(node);}
 themeArtwork(synth);v.root.replaceChild(synth,o[32]);
 const samplerSource=new DOMParser().parseFromString(AGHATA_SVGS.sampler,'image/svg+xml');v.sampler=document.importNode(samplerSource.documentElement.children[34],true);v.sampler.setAttribute('data-panel','sampler');themeArtwork(v.sampler);v.root.insertBefore(v.sampler,synth.nextSibling);
}

function bindAdvanced(v){
 prepareAdvancedArtwork(v);
 bindBallTable(v);
 bindSequencer(v);bindDelayPanel(v);
 bindPlayheadButtons(v);
 bindSynth(v);
 bindSampler(v);
 bindDrum(v);
 bindTransportPanel(v);
}

export { prepareAdvancedArtwork, bindAdvanced };
