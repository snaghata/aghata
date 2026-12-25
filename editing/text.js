import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { makeShape } from '../model/brush.js?h=2a9c62c15b909230';

// TEXT: letters as ordinary filled elements. The outlines come from
// assets/fonts (work/build-fonts.swift): one ring of points per letter, in
// 1/1000 of the font's em, y down from the baseline.
const FONTS=['jakarta','playfair','chomsky','pixeloid','haas','fulbo','kaiku','topaz'];
const fonts=new Map();let loading=null;

function loadFonts(){
 return loading??=Promise.all(FONTS.map(async id=>{const response=await fetch(`assets/fonts/${id}.json`);if(!response.ok)throw Error(`Font ${id}`);fonts.set(id,await response.json());})).catch(error=>{loading=null;throw error;});
}
const fontData=id=>fonts.get(id)||null;

// iPad keyboards write curly quotes and long dashes.
const PLAIN={'’':"'",'‘':"'",'“':'"','”':'"','„':'"','–':'-','—':'-','…':'...','\u00a0':' '};
function letterOf(font,char){
 if(font.glyphs[char])return char;
 const plain=PLAIN[char]||char.normalize('NFD')[0];
 return font.glyphs[plain]?plain:null;
}

// The letters of `text` with their first baseline starting at 0,0. `size` is
// the height of a capital letter, so every font comes out equally large.
function layoutText(font,text,size){
 const scale=size/font.cap,step=size*1.6,letters=[];let width=0;
 text.split('\n').forEach((line,row)=>{
  let x=0,previous='';
  for(const char of [...line].flatMap(c=>c==='…'&&!font.glyphs[c]?['.','.','.']:[c])){
   const key=/\s/.test(char)?null:letterOf(font,char);
   if(!key){x+=/\s/.test(char)?font.space:0;previous='';continue;}
   x+=font.kern[previous+key]||0;
   const [advance,...at]=font.glyphs[key],points=[];
   for(let i=0;i<at.length;i+=2)points.push({x:(x+at[i])*scale,y:at[i+1]*scale+row*step});
   letters.push(points);x+=advance;previous=key;
  }
  width=Math.max(width,x*scale);
 });
 return {letters,width};
}

// LINE 1–60 sets the height of a capital letter in steps of this many units.
const SIZE_STEP=7;

const MARGIN=12;
// Elements for the text written at `at` (the left end of the first baseline).
// Text that would cross an edge moves in; one too large for the field shrinks.
function textShapes({text,font,size,overlay,at}){
 const data=fontData(font);if(!data||!text.trim())return [];
 let {letters}=layoutText(data,text,size);if(!letters.length)return [];
 const bounds=()=>{let b={minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};for(const points of letters)for(const p of points)b={minX:Math.min(b.minX,p.x),minY:Math.min(b.minY,p.y),maxX:Math.max(b.maxX,p.x),maxY:Math.max(b.maxY,p.y)};return b;};
 let b=bounds();const fit=Math.min(1,(W-2*MARGIN)/(b.maxX-b.minX),(H-2*MARGIN)/(b.maxY-b.minY));
 if(fit<1){size*=fit;letters=layoutText(data,text,size).letters;b=bounds();}
 const dx=clamp(at.x,MARGIN-b.minX,W-MARGIN-b.maxX),dy=clamp(at.y,MARGIN-b.minY,H-MARGIN-b.maxY);
 return letters.map(points=>{
  const shape=makeShape(points.map(p=>({x:p.x+dx,y:p.y+dy})),true,true);
  Object.assign(shape,{text:true,textSize:size,stroke:1,brush:'solid'});if(overlay)shape.overlay=true;
  return shape;
 });
}

export { SIZE_STEP, FONTS, loadFonts, fontData, layoutText, textShapes };
