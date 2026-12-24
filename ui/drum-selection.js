import { drumIndex, drumNote } from '../audio/drum-kit.js?h=60cb442af62a91a3';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { chooseNote } from '../editing/drawing.js?h=336ea14ca48dd38f';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';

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
