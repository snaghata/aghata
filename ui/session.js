
const viewState={
 mode:'basic',
 current:null,
 testKeys:false,
 heldKeys:new Map(),
 sampleImportBall:null
};

const sampleViewports=Array.from({length:3},()=>({start:0,span:1}));

const stage=document.getElementById('stage');

const views={};

export { viewState, sampleViewports, stage, views };
