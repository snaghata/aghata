import { drumIndex, drumNote } from '../audio/drum-kit.js?h=f53f73627fecb76b';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { chooseNote } from '../editing/drawing.js?h=d07c23dfaab52e0a';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';

// Editor-local octave selection. Field-triggered notes never change it.
let editorLayer=null,followedNote=null;

function drumSelection(){
 if(brush.note!==followedNote){followedNote=brush.note;editorLayer=null;}
 const index=drumIndex(brush.note);return {slot:index.slot,layer:editorLayer??index.layer};
}

// A note chosen on either keyboard brings the editor to that note's octave.
function drumNoteChosen(){editorLayer=null;followedNote=brush.note;}

function selectDrumKey(slot,layer){chooseNote(drumNote(slot,layer));drumNoteChosen();uiUpdates.drum?.();}

function selectDrumLayer(layer){drumSelection();editorLayer=layer;uiUpdates.drum?.();}

export { drumSelection, drumNoteChosen, selectDrumKey, selectDrumLayer };
