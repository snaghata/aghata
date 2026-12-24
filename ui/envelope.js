
function adsrPath(points,b){const p=points.map(q=>({x:b.x+q.x*b.w,y:b.y+b.h-q.y*b.h})),[a,peak,sustain,release,end]=p;const dx=sustain.x-peak.x,rx=end.x-release.x;return `M${a.x} ${a.y} L${peak.x} ${peak.y} C${peak.x+dx/3} ${sustain.y} ${peak.x+2*dx/3} ${sustain.y} ${sustain.x} ${sustain.y} L${release.x} ${release.y} C${release.x+rx/3} ${end.y} ${release.x+2*rx/3} ${end.y} ${end.x} ${end.y}`;}

export { adsrPath };
