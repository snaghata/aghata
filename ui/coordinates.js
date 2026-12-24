import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { viewState } from './session.js?h=2aaf0cef49ae6621';

function xy(e,v=viewState.current){return new DOMPoint(e.clientX,e.clientY).matrixTransform(v.root.getScreenCTM().inverse());}

function world(e){const p=xy(e),b=viewState.current.field;return{x:clamp((p.x-b.x)*W/b.w,0,W),y:clamp((p.y-b.y)*H/b.h,0,H)};}

export { xy, world };
