import { H, W } from '../core/constants.js?h=cac072f25f71f353';
import { svg } from '../ui/svg.js?h=02bc7a6934c5b6a0';

// Paper surface for the drawing field only: the user's scanned paper
// (scan/papertexture.png, cropped and scaled to assets/patterns/paper.jpg)
// stretched once over the field and blended with multiply on the chosen
// field colour, so the colour stays and only the fibres and specks darken
// it. Stationary, under the drawings, purely visual.
// On a dark field colour (luminance under DARK, the same threshold as the
// ink contrast) the paper turns inverted: a pre-inverted copy blended with
// screen, so the fibres lighten instead of disappearing. PAPER TEXTURE in
// the Aghata menu can turn the layer off.
const PAPER_URL='assets/patterns/paper.jpg',DARK_PAPER_URL='assets/patterns/paper-dark.jpg',DARK=.179;

function luminance(hex){
 const m=/^#?([0-9a-f]{6})$/i.exec(hex||'');if(!m)return 1;
 const c=[0,2,4].map(i=>{const x=parseInt(m[1].slice(i,i+2),16)/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});
 return .2126*c[0]+.7152*c[1]+.0722*c[2];
}

// {url, blend} for a field colour.
function paperLook(fieldColor){return luminance(fieldColor)<DARK?{url:DARK_PAPER_URL,blend:'screen'}:{url:PAPER_URL,blend:'multiply'};}

function paperUrl(fieldColor){return paperLook(fieldColor).url;}

function refreshPaper(fieldColor,on){
 const {url,blend}=paperLook(fieldColor);
 for(const g of document.querySelectorAll('.paper-texture')){
  g.style.display=on?'':'none';g.style.mixBlendMode=blend;
  const image=g.querySelector('image');if(image.getAttribute('href')!==url)image.setAttribute('href',url);
 }
}

// A stationary layer under the drawings (same transform and clip as the field).
function paperLayer(mode,transform,clip){
 const g=svg('g',{class:'paper-texture',transform,'clip-path':clip,'pointer-events':'none',style:'mix-blend-mode:multiply'});
 const image=svg('image',{x:0,y:0,width:W,height:H,preserveAspectRatio:'xMidYMid slice'});image.setAttribute('href',PAPER_URL);
 g.append(image);return g;
}

export { paperLook, paperUrl, paperLayer, refreshPaper };
