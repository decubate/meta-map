// A small picture of where a language is used: enough of the continent to recognise it, with the area filled in.
// Drawn only while it is near the screen, so a long list costs little.
const MiniMap={col:()=>({}), // set by main.js, because the colours follow the theme
  // the places to fill in: the parts of a country where only those speak it, otherwise the whole country
  places(L){const part=new Set(L.r.map(a=>a.slice(0,2)));return[...L.c.filter(c=>!part.has(c)),...L.r]},
  async load(L){await Promise.all([...new Set(L.r.map(a=>a.slice(0,2)))].map(c=>Geo.regions(c)))},
  // the part of the map to show, in map units: at least most of a continent, and room around the area itself
  frame(fs,conts,w,h){let b=[1e9,1e9,-1e9,-1e9];for(const f of fs)b=[Math.min(b[0],f.box[0]),Math.min(b[1],f.box[1]),Math.max(b[2],f.box[2]),Math.max(b[3],f.box[3])];
    // Russia counts as Europe, but its far side is better recognised with Asia around it
    const mid=proj.invert([(b[0]+b[2])/2,(b[1]+b[3])/2])[0],cont=conts.length==1&&(conts[0]=='Europe'&&mid>60?'Asia':conts[0]),near=cont&&VIEW[cont],span=near?(near[2]-near[0])*1024/360*(cont=='Europe'?.85:.7):0;
    const W=Math.max((b[2]-b[0])*1.25,(b[3]-b[1])*1.25*w/h,span),H=W*h/w,at=[(b[0]+b[2]-W)/2,(b[1]+b[3]-H)/2];
    // slide towards the middle of the continent, as far as the area stays clear of the edge
    if(near){const p=proj([near[0],near[3]]),q=proj([near[2],near[1]]);[W,H].forEach((l,a)=>{const lo=b[a+2]+l*.1-l,hi=b[a]-l*.1,c=(p[a]+q[a]-l)/2;if(lo<hi)at[a]=q[a]-p[a]<l?Math.min(hi,Math.max(lo,c)):Math.min(hi,Math.max(lo,Math.min(q[a]-l,Math.max(p[a],at[a]))))})}
    return[...at,W,H]},
  paint(cv,L){const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const d=Math.min(2,devicePixelRatio||1);cv.width=Math.round(w*d);cv.height=Math.round(h*d);
    const x=cv.getContext('2d'),C=this.col(),fs=this.places(L).map(a=>Geo.get(a)).filter(Boolean);if(!fs.length)return;
    const conts=[...new Set(L.c.map(c=>Geo.c.get(c)?.cont).filter(Boolean))],[x0,y0,W]=this.frame(fs,conts,w,h),k=w/W,v=[x0,y0,x0+W,y0+W*h/w];
    x.fillStyle=C.sea;x.fillRect(0,0,cv.width,cv.height);x.setTransform(d*k,0,0,d*k,-x0*d*k,-y0*d*k);x.lineJoin='round';
    const draw=(f,fill,line,lw)=>{if(f.path0[2]<v[0]||f.path0[0]>v[2]||f.path0[3]<v[1]||f.path0[1]>v[3])return;for(const p of Geo.outline(f,k,v)||[]){x.fillStyle=fill;x.fill(p);x.strokeStyle=line;x.lineWidth=lw/k;x.stroke(p)}};
    for(const f of Geo.c.values())draw(f,C.land,C.border,.7);for(const f of fs){x.fillStyle=C.target;x.fill(f.path);const thin=Math.sqrt((f.box[2]-f.box[0])*(f.box[3]-f.box[1]))*k<16;x.strokeStyle=thin?C.target:C.border;x.lineWidth=(thin?2:.5)/k;x.stroke(f.path)}
    // a place too small to see gets a dot, unless another part of the area is right beside it
    const size=f=>Math.max(f.box[2]-f.box[0],f.box[3]-f.box[1])*k,shown=[];for(const f of[...fs].sort((a,b)=>size(b)-size(a))){const r=size(f)/2;if(r<3.5&&!shown.some(([c,q])=>Math.hypot(c[0]-f.ctr[0],c[1]-f.ctr[1])*k<q+8)){x.beginPath();x.arc(f.ctr[0],f.ctr[1],4/k,0,7);x.fillStyle=C.target;x.fill();x.strokeStyle=C.border;x.lineWidth=1/k;x.stroke()}shown.push([f.ctr,r])}
    cv.dataset.done=fs.length},
  watch(root){this.io?.disconnect();const l=root.querySelectorAll('canvas[data-lang]');if(!l.length)return;
    this.io=new IntersectionObserver(es=>{for(const e of es){const cv=e.target,L=LANGS[cv.dataset.lang];cv.near=e.isIntersecting;if(!cv.near){cv.width=cv.height=0;continue}
      // without a connection the outlines of the parts may be missing: then show the countries alone
      this.load(L).catch(()=>{}).then(()=>{if(cv.near&&cv.isConnected)this.paint(cv,L)})}},{root,rootMargin:'400px 0px'});
    for(const cv of l)this.io.observe(cv)}};
