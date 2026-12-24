
const W=1600;

const H=1200;

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

const palette=['#ffbb00','#1a90ff','#00ff91'];

const durationChoices=['16/1','12/1','8/1','6/1','4/1','3/1','2/1','1/1','1/2','1/4','1/8','1/16'];

const beats=[64,48,32,24,16,12,8,4,2,1,.5,.25];

const seqChoices=['4/1','3/1','2/1','1/1','1/2','1/4','1/8','1/16'];

const seqBeats=[16,12,8,4,2,1,.5,.25];

const clone=x=>JSON.parse(JSON.stringify(x));

export { W, H, clamp, palette, durationChoices, beats, seqChoices, seqBeats, clone };
