
// Factory colours (the user's own theme of 22.12.2026); a stored theme
// overrides them (storage/preferences.js).
const DEFAULT_THEME={
 keyColors:{48:'#ff247b',49:'#5900ff',50:'#a929ff',51:'#0a7ce6',52:'#1eb300',53:'#00ffaa',54:'#a66317',55:'#efff0a',56:'#ffb514',57:'#ff00f7',58:'#ff4d00',59:'#008bad'},
 keyColorMode:'octave',
 keyShade:43,
 fieldColor:'#ffe5cc',
 appColor:'#6900d1',
 inkColor:'#ffc7ed',
 selectedToolColor:'#609400'
};

// showGrid: grid drawing only; snapping follows the grid setting either way.
// reverb, glue: the master bus (send; compression and drum sidechain), 0–100.
// collisionFlash: the ball lights up on each collision (visual only).
const DEFAULT_SETTINGS={showGrid:false,panWidth:77,reverb:50,glue:70,collisionFlash:false};
const DEFAULT_TURTLE_VOLUMES={kak:1,rousk:1,kave:0};

// The sound of the whole project, saved in it (projects without them keep the
// current ones): [min,max]; the two choices are checked in restoreEffects.
const EFFECT_RANGES={panWidth:[0,100],reverb:[0,100],glue:[0,100],delayDivision:[0,6],delayMs:[20,4000],delayFeedback:[0,95],delayLowpass:[200,20000],delayHighpass:[20,5000],delayWow:[0,100]};

const preferences={
 keyColors:{...DEFAULT_THEME.keyColors},
 // 'each' note its own colour, or 'octave': middle octave chosen, lower /
 // upper octaves darker / lighter by keyShade per cent.
 keyColorMode:DEFAULT_THEME.keyColorMode,
 keyShade:DEFAULT_THEME.keyShade,
 fieldColor:DEFAULT_THEME.fieldColor,
 appColor:DEFAULT_THEME.appColor,
 inkColor:DEFAULT_THEME.inkColor,
 selectedToolColor:DEFAULT_THEME.selectedToolColor,
 turtleVolumes:{...DEFAULT_TURTLE_VOLUMES},
 rouskChoice:'random',
 restoreAfterTurtle:true,
 finger:false,
 showPins:true,
 ...DEFAULT_SETTINGS,
 // GYRO GRAVITY starts off every session (motion access needs a tap).
 gyroGravity:false,
 gravityStrength:50,
 // DELAY panel (send opened by the DELAY texture): time synced to the tempo
 // (delayDivision index) or free (delayMs), feedback %, filters Hz, wow %.
 delaySync:true,
 delayDivision:2,
 delayMs:350,
 delayFeedback:40,
 delayLowpass:6000,
 delayHighpass:120,
 delayWow:20,
 // Magnet model: 'poles' (opposite signs attract, equal signs repel, force
 // grows with both values) or 'sum' (the signed values add: + pulls, − pushes).
 magnetModel:'poles',
 // DRUM SLICE: 'transient' (detected onsets) or 'equal' (twelve equal parts).
 // Read only when slices are generated, never during playback.
 sliceMethod:'transient',
 // SELECTION BOX: 'keep' shows the selection's bounds after selecting,
 // 'drag' shows the rectangle only while dragging it out.
 selectionBox:'keep',
 // CONTROL DIRECTION: the movement that changes a value, 'vertical' (up
 // increases) or 'horizontal' (right increases), for round knobs and for
 // every other number (bars, table cells, the menu's sliders). ui/controls.js.
 knobDirection:'vertical',
 sliderDirection:'horizontal',
 paperTexture:true,
 // RANDOM style 1–5 (the numbered button under RANDOM, editing/drawing.js).
 randomStyle:1,
 // Sound list order in the menus: 'abc' or 'newest', per box.
 soundSort:{own:'newest',samuli:'abc'}
};

function projectEffects(){
 return {...Object.fromEntries(Object.keys(EFFECT_RANGES).map(key=>[key,preferences[key]])),delaySync:preferences.delaySync,magnetModel:preferences.magnetModel};
}

function restoreEffects(saved){
 if(!saved||typeof saved!=='object')return false;
 for(const [key,[min,max]] of Object.entries(EFFECT_RANGES))if(Number.isFinite(saved[key]))preferences[key]=Math.max(min,Math.min(max,saved[key]));
 if(typeof saved.delaySync==='boolean')preferences.delaySync=saved.delaySync;
 if(['poles','sum'].includes(saved.magnetModel))preferences.magnetModel=saved.magnetModel;
 return true;
}

export { projectEffects, restoreEffects, preferences, DEFAULT_THEME, DEFAULT_SETTINGS, DEFAULT_TURTLE_VOLUMES };
