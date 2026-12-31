// The map: countries always, region borders for chosen countries, on one canvas with pan and zoom.
// COVERED, the countries with Street View on their roads, is in langs.js
const VIEW={US:[-125,24,-66.5,49.5],NO:[4,57.8,31.5,71.3],CL:[-76,-56,-66,-17.3],FR:[-5,41.3,9.7,51.2],NZ:[166,-47.4,179,-34.2],EC:[-81.2,-5.1,-75.1,1.6],ES:[-9.6,35.8,4.5,43.9],PT:[-9.6,36.9,-6.1,42.2],
 'Europe':[-24,34.5,42,71],'Asia':[32,-10,146,54],'Africa':[-19,-35.5,52,38],'North America':[-128,7,-58,62],'South America':[-82,-56,-34,13],'Oceania':[112,-47,180,-5],world:[-168,-56,179,74]};
const proj=d3.geoMercator().scale(1024/(2*Math.PI)).translate([512,512]).precision(0);
// places too small for the map file: a dot of about 5 km
const SMALL=[['CX','Christmas Island','Asia',105.63,-10.49],['CC','Cocos (Keeling) Islands','Asia',96.84,-12.17],['TK','Tokelau','Oceania',-171.83,-9.2],['TF','French Southern Territories','Africa',69.35,-49.35],['BV','Bouvet Island','Africa',3.36,-54.42],['UM','US Minor Outlying Islands','Oceania',166.63,19.29]];
const smallFeature=([id,n,c,x,y])=>({properties:{id,n,c},geometry:{type:'Polygon',coordinates:[Array.from({length:9},(_,j)=>[x+.05*Math.cos(-j%8*Math.PI/4),y+.05*Math.sin(-j%8*Math.PI/4)])]}});
const Geo={c:new Map,r:new Map,names:{},loaded:new Map,
  load(topo,into){const f=topojson.feature(topo,topo.objects.m).features,out=[];if(into==this.c)f.push(...SMALL.map(smallFeature));
    for(const x of f){const polys=x.geometry?(x.geometry.type=='Polygon'?[x.geometry.coordinates]:x.geometry.coordinates):[];if(!polys.length)continue;
      const path=new Path2D;let big=null;const bs=[];
      for(const pl of polys){let b=[1e9,1e9,-1e9,-1e9];
        pl.forEach((ring,ri)=>{ring.forEach((c,i)=>{const p=proj([c[0],Math.max(-84,Math.min(84,c[1]))]);i?path.lineTo(p[0],p[1]):path.moveTo(p[0],p[1]);if(!ri)b=[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])]});path.closePath()});
        b.a=(b[2]-b[0])*(b[3]-b[1]);b.pl=pl;bs.push(b);if(!big||b.a>big.a)big=b}
      const box=bs.filter(b=>b.a>=big.a*.15).reduce((m,b)=>[Math.min(m[0],b[0]),Math.min(m[1],b[1]),Math.max(m[2],b[2]),Math.max(m[3],b[3])],[1e9,1e9,-1e9,-1e9]);
      const pj=big.pl[0].map(c=>proj([c[0],Math.max(-84,Math.min(84,c[1]))]));let ctr=d3.polygonCentroid(pj);if(!isFinite(ctr[0]))ctr=pj[0];
      const o={id:x.properties.id,n:x.properties.n,cont:x.properties.c,polys,path0:bs.reduce((m,b)=>[Math.min(m[0],b[0]),Math.min(m[1],b[1]),Math.max(m[2],b[2]),Math.max(m[3],b[3])],[1e9,1e9,-1e9,-1e9]),path,box,ctr};into.set(o.id,o);out.push(o)}
    return out},
  bundles:new Map,
  // a download that never ends must not hold up the next card
  fetch(f,ms=8000){const a=new AbortController;let t;return Promise.race([fetch(f,{signal:a.signal}).then(r=>{if(!r.ok)throw Error('no map');return r.json()}),new Promise((_,no)=>{t=setTimeout(()=>{no(Error('slow map'));a.abort()},ms)})]).finally(()=>clearTimeout(t))},
  // Outlines to draw at zoom k. Far out, points closer together than a pixel are left out, which makes drawing many times faster;
  // close up, only the parts on screen are used.
  outline(f,k,v){const L=k<.7?1.2:k<1.4?.6:k<4?.25:k<9?.1:0;
    if(L){const key='p'+L;if(!f[key]){const p=f[key]=new Path2D;for(const pl of f.polys)pl.forEach((ring,ri)=>{const q=ring.map(c=>proj([c[0],Math.max(-84,Math.min(84,c[1]))]));let l=q[0],n=1;const o=[l];for(let i=1;i<q.length-1;i++)if(Math.abs(q[i][0]-l[0])+Math.abs(q[i][1]-l[1])>=L){o.push(l=q[i]);n++}
      if(n<3)return;o.forEach((c,i)=>i?p.lineTo(c[0],c[1]):p.moveTo(c[0],c[1]));p.closePath()})}return[f[key]]}
    f.parts??=f.polys.map(pl=>{const p=new Path2D,b=[1e9,1e9,-1e9,-1e9];for(const ring of pl){ring.forEach((c,i)=>{const q=proj([c[0],Math.max(-84,Math.min(84,c[1]))]);i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]);b[0]=Math.min(b[0],q[0]);b[1]=Math.min(b[1],q[1]);b[2]=Math.max(b[2],q[0]);b[3]=Math.max(b[3],q[1])});p.closePath()}return{p,b}});
    return f.parts.filter(({b})=>b[2]>=v[0]&&b[0]<=v[2]&&b[3]>=v[1]&&b[1]<=v[3]).map(x=>x.p)},
  bundle(cont){const f='regions-'+cont.toLowerCase().replace(' ','-')+'.json';if(!this.bundles.has(f))this.bundles.set(f,this.fetch(f).catch(()=>this.fetch(f,12000)).catch(e=>{this.bundles.delete(f);throw e}));return this.bundles.get(f)},
  async regions(cc){if(!this.loaded.has(cc))this.loaded.set(cc,this.bundle(this.c.get(cc).cont).then(t=>this.load(t[cc],this.r)).catch(e=>{this.loaded.delete(cc);throw e}));return this.loaded.get(cc)},
  get(id){return id.includes('-')?this.r.get(id):this.c.get(id)},
  name(id){return id.includes('-')?(this.names[id]?.[0]||id):(this.c.get(id)?.n||id)},
  full(id){return id.includes('-')?this.name(id)+', '+this.name(id.slice(0,2)):this.name(id)},
  // nearest border point of any of these places: [km, lonlat]
  nearest(ids,ll){let best=[Infinity,null];for(const id of ids){const f=this.get(id);if(f)for(const pl of f.polys)for(const c of pl[0]){const d=d3.geoDistance(ll,c);if(d<best[0])best=[d,c]}}return[best[0]*6371,best[1]]}
};
class AtlasMap{
  constructor(cv){
    this.cv=cv;
    // Drawn by the processor, never the graphics chip: thousands of outlines a second can lock that up on a phone.
    // full: the last finished drawing and the view it was made for. Moving the map only moves that picture.
    this.x=cv.getContext('2d',{willReadFrequently:true});this.full={cv:document.createElement('canvas'),t:null};this.fx=this.full.cv.getContext('2d',{willReadFrequently:true});this.cost=0;this.paints=0;this.probe=document.createElement('canvas').getContext('2d');
    this.t=d3.zoomIdentity;this.shown=[];this.fills={};this.marks={};this.onPick=null;this.hover=null;this.hoverOn=true;
    this.zoom=d3.zoom().clickDistance(6).tapDistance(12).on('zoom',e=>{this.t=e.transform;if(e.sourceEvent){this.touched=true;this.goal=null}this.anim=null;this.draw(!!e.sourceEvent)});
    this.sel=d3.select(cv).call(this.zoom).on('dblclick.zoom',null);
    cv.addEventListener('pointerdown',e=>{this.finger=e.pointerType=='touch';this.down=e.isPrimary?[e.clientX,e.clientY]:null});
    cv.addEventListener('click',e=>{const b=cv.getBoundingClientRect(),X=e.clientX-b.left,Y=e.clientY-b.top,from=this.down;this.down=null;
      // only a tap that starts and ends on the map counts; a thumb on the very edge was aiming at the panel
      if(!from||Math.hypot(from[0]-e.clientX,from[1]-e.clientY)>14||X<0||Y<(this.finger?14:0)||X>b.width||Y>b.height)return;
      if(performance.now()<(this.busy||0))return; // still zooming in, so the place under the finger is moving
      const h=this.hit(X,Y);
      // a fingertip covers several small countries: zoom in first, answer on the next tap
      const f=h.ids[0]&&Geo.get(h.ids[0]),w=f&&Math.min(f.box[2]-f.box[0],f.box[3]-f.box[1]);
      if(this.finger&&!this.helped&&this.assist?.()&&f&&w*this.t.k<26&&this.t.k<200){const k=Math.min(380,Math.max(this.t.k*2.5,Math.min(40/w,this.t.k*100))),p=this.t.invert([X,Y]);this.touched=this.helped=true;this.busy=performance.now()+320;this.onAssist?.();
        return this.go(d3.zoomIdentity.translate(this.w/2-k*p[0],this.h/2-k*p[1]).scale(k),300)}
      this.helped=false;this.onPick?.(h)});
    cv.addEventListener('pointermove',e=>{if(e.pointerType!='mouse'||e.buttons)return;const b=cv.getBoundingClientRect(),h=this.hoverOn?this.hit(e.clientX-b.left,e.clientY-b.top).ids[0]:null;if(h!==this.hover){this.hover=h;this.draw()}});
    cv.addEventListener('pointerleave',()=>{this.hover=null;this.draw()});
    const ro=new ResizeObserver(()=>this.size());ro.observe(cv);
    matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>this.theme());
    new MutationObserver(()=>this.theme()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    // on phones the map jumps: moving it there means sending the whole picture to the screen 25 times after every answer
    this.still=matchMedia('(pointer:coarse)').matches;this.view='world';this.theme()}
  theme(){const probe=document.createElement('i');document.body.append(probe);this.col={};
    for(const k of['sea','land','border','region','ink','halo','hover','target','right','wrong','pick','dim']){probe.style.color=`var(--m-${k})`;this.col[k]=getComputedStyle(probe).color}
    probe.remove();this.draw()}
  size(){const b=this.cv.getBoundingClientRect();if(!b.width||!b.height||this.cv.width&&b.width==this.w&&b.height==this.h&&this.dpr==Math.min(2,devicePixelRatio||1))return;const first=!this.w;
    this.w=b.width;this.h=b.height;this.dpr=Math.min(2,devicePixelRatio||1);this.cv.width=Math.round(this.w*this.dpr);this.cv.height=Math.round(this.h*this.dpr);
    const min=Math.min(this.w/1024,this.h/700);this.zoom.scaleExtent([min*.9,400]).extent([[0,0],[this.w,this.h]]).translateExtent([[-100,60],[1124,800]]);
    if(this.full.t)this.blit(this.full.cv,this.full.t,this.t,1,true);this.draw(); // resizing clears the canvas: show the last picture until the new one is ready
    if(!first&&this.goal)this.goal();else if(first||!this.touched)this.fit(this.view,0);else this.draw()}
  // v: a VIEW name, a country or region id, or a list of them
  fit(v,ms=450){this.view=v;this.goal=null;this.touched=this.helped=false;if(!this.w)return;let b=[1e9,1e9,-1e9,-1e9];
    for(const id of[].concat(v)){let q;if(VIEW[id]){const[a,c]=[proj([VIEW[id][0],VIEW[id][3]]),proj([VIEW[id][2],VIEW[id][1]])];q=[...a,...c]}else q=Geo.get(id)?.box;if(q)b=[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])]}
    if(b[0]>b[2])return;
    const pad=v=='world'?0:Math.min(36,this.w*.06),k=Math.min(380,(this.w-2*pad)/Math.max(.05,b[2]-b[0]),(this.h-2*pad)/Math.max(.05,b[3]-b[1]));
    const t=d3.zoomIdentity.translate(this.w/2-k*(b[0]+b[2])/2,this.h/2-k*(b[1]+b[3])/2).scale(k);
    this.go(t,ms)}
  // Move to a view. It counts at once; on screen a finished picture of the old view turns into one of the new view.
  go(t,ms){const from=this.t;if(!ms||this.still||matchMedia('(prefers-reduced-motion:reduce)').matches||!this.full.t||document.hidden){this.sel.call(this.zoom.transform,t);return}
    const a=document.createElement('canvas');a.width=this.full.cv.width;a.height=this.full.cv.height;a.getContext('2d').drawImage(this.full.cv,0,0);
    this.sel.call(this.zoom.transform,t);cancelAnimationFrame(this.raf);this.raf=0;
    const at=this.full.t,b=this.t,W=this.w,H=this.h,view=q=>[(W/2-q.x)/q.k,(H/2-q.y)/q.k,W/q.k],mix=d3.interpolateZoom(view(from),view(b)),t0=performance.now(),me=this.anim={};
    this.paint();
    const step=()=>{if(this.anim!==me)return;const p=Math.min(1,(performance.now()-t0)/ms),e=d3.easeCubicInOut(p);if(p>=1){this.anim=null;return this.show1()}
      const[cx,cy,w]=mix(e),k=W/w,q={k,x:W/2-cx*k,y:H/2-cy*k};this.blit(a,at,q,1,true);this.blit(this.full.cv,b,q,Math.min(1,e*1.6));requestAnimationFrame(step)};
    step()}
  // put a finished picture, made for view t, where it belongs in view q
  blit(cv,t,q,alpha=1,clear=false){const c=this.x,d=this.dpr,s=q.k/t.k;c.setTransform(1,0,0,1,0,0);if(clear){c.globalAlpha=1;c.fillStyle=this.col.sea;c.fillRect(0,0,this.cv.width,this.cv.height)}
    c.globalAlpha=alpha;c.setTransform(s,0,0,s,(q.x-t.x*s)*d,(q.y-t.y*s)*d);c.drawImage(cv,0,0);c.globalAlpha=1;c.setTransform(1,0,0,1,0,0)}
  show1(){this.x.setTransform(1,0,0,1,0,0);this.x.globalAlpha=1;this.x.drawImage(this.full.cv,0,0)}
  // make sure these places and points are on screen, zooming only if needed
  reveal(ids,lls=[],force=false){if(!this.w)return;this.goal=()=>this.reveal(ids,lls,force);let b=[1e9,1e9,-1e9,-1e9];for(const id of ids){const q=Geo.get(id)?.box;if(q)b=[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])]}
    for(const l of lls){const p=proj(l);b=[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])]}
    if(b[0]>b[2])return;const{k,x,y}=this.t,s=[b[0]*k+x,b[1]*k+y,b[2]*k+x,b[3]*k+y],big=Math.max(s[2]-s[0],s[3]-s[1]);
    if(!force&&s[0]>=8&&s[1]>=8&&s[2]<=this.w-8&&s[3]<=this.h-8&&big>28)return;
    const pad=Math.min(90,this.w*.16),nk=Math.min((this.w-2*pad)/Math.max(b[2]-b[0],14),(this.h-2*pad)/Math.max(b[3]-b[1],14));
    this.go(d3.zoomIdentity.translate(this.w/2-nk*(b[0]+b[2])/2,this.h/2-nk*(b[1]+b[3])/2).scale(nk),450)}
  by(f){this.touched=true;this.goal=null;const c=[this.w/2,this.h/2],p=this.t.invert(c),e=this.zoom.scaleExtent(),k=Math.max(e[0],Math.min(e[1],this.t.k*f));this.go(d3.zoomIdentity.translate(c[0]-k*p[0],c[1]-k*p[1]).scale(k),200)}
  async show(ccs){this.shown=[];const l=[];for(const c of ccs)l.push(...await Geo.regions(c));this.shown=l;this.shownCC=new Set(ccs);this.draw()}
  list(){return this.shown.length?this.shown:[...Geo.c.values()]}
  tiny(f){return Math.max(f.box[2]-f.box[0],f.box[3]-f.box[1])*this.t.k<7}
  // everything at this screen point; ids[0] is what was most likely meant, the rest are close calls
  hit(px,py){const{k,x,y}=this.t,wx=(px-x)/k,wy=(py-y)/k,ids=[];
    const near=f=>Math.hypot(f.ctr[0]*k+x-px,f.ctr[1]*k+y-py);
    for(const set of this.shown.length?[this.shown,[...Geo.c.values()].filter(f=>!this.shownCC.has(f.id))]:[[...Geo.c.values()]]){
      const inside=set.filter(f=>wx>=f.path0[0]&&wx<=f.path0[2]&&wy>=f.path0[1]&&wy<=f.path0[3]&&this.probe.isPointInPath(f.path,wx,wy)).map(f=>f.id),dots=set.filter(f=>this.tiny(f)&&near(f)<10&&!inside.includes(f.id)).sort((a,b)=>near(a)-near(b)).map(f=>f.id);
      ids.push(...inside,...dots);
      // a click within 3 pixels of a border also counts as the neighbour
      for(let a=0;a<8;a++){const qx=wx+3/k*Math.cos(a*Math.PI/4),qy=wy+3/k*Math.sin(a*Math.PI/4);for(const f of set)if(!ids.includes(f.id)&&qx>=f.path0[0]&&qx<=f.path0[2]&&qy>=f.path0[1]&&qy<=f.path0[3]&&this.probe.isPointInPath(f.path,qx,qy))ids.push(f.id)}}
    return{ids,ll:proj.invert([wx,wy])}}
  // moving: a finger is on the map. Then the last picture is moved along, and redrawn only as often as this phone can manage.
  draw(moving=false){this.moving=moving;if(this.raf)return;this.raf=requestAnimationFrame(()=>{this.raf=0;
    if(this.moving&&this.full.t&&performance.now()-(this.last||0)<Math.max(250,this.cost*5)){this.blit(this.full.cv,this.full.t,this.t,1,true);clearTimeout(this.settle);this.settle=setTimeout(()=>this.draw(),110);return}
    clearTimeout(this.settle);this.paint()})}
  paint(){if(!this.w)return;const t0=performance.now();if(this.full.cv.width!=this.cv.width||this.full.cv.height!=this.cv.height){this.full.cv.width=this.cv.width;this.full.cv.height=this.cv.height}
    this.render(this.fx);this.full.t=this.t;this.last=performance.now();this.cost=this.last-t0;this.paints++;if(!this.anim)this.show1()}
  render(c){const {k,x,y}=this.t,C=this.col,d=this.dpr;
    c.setTransform(d,0,0,d,0,0);c.fillStyle=C.sea;c.fillRect(0,0,this.w,this.h);
    c.setTransform(d*k,0,0,d*k,d*x,d*y);c.lineJoin='round';
    const reg=this.shown.length>0,v=[-x/k,-y/k,(this.w-x)/k,(this.h-y)/k],seen=l=>l.filter(f=>f.path0[2]>=v[0]&&f.path0[0]<=v[2]&&f.path0[3]>=v[1]&&f.path0[1]<=v[3]).map(f=>[f,Geo.outline(f,k,v)]);
    const land=seen([...Geo.c.values()].filter(f=>!(reg&&this.shownCC.has(f.id)))),inner=reg?seen(this.shown):[];
    for(const[f,ps]of land){c.fillStyle=this.fills[f.id]||(f.id==this.hover?C.hover:reg?C.dim:C.land);for(const p of ps)c.fill(p)}
    c.lineWidth=.8/k;c.strokeStyle=C.border;for(const[,ps]of land)for(const p of ps)c.stroke(p);
    if(reg){for(const[f,ps]of inner){c.fillStyle=this.fills[f.id]||(f.id==this.hover?C.hover:C.land);for(const p of ps)c.fill(p)}c.lineWidth=1/k;c.strokeStyle=C.region;for(const[,ps]of inner)for(const p of ps)c.stroke(p)}
    c.setTransform(d,0,0,d,0,0);
    const dot=(f,fill,r,ring)=>{const X=f.ctr[0]*k+x,Y=f.ctr[1]*k+y;if(X<-9||Y<-9||X>this.w+9||Y>this.h+9)return;c.beginPath();c.arc(X,Y,r,0,7);c.fillStyle=fill;c.fill();c.lineWidth=1;c.strokeStyle=ring;c.stroke()};
    for(const f of this.list())if(this.tiny(f))dot(f,this.fills[f.id]||(f.id==this.hover?C.hover:C.land),this.fills[f.id]?6:3.2,C.border);
    const m=this.marks,P=l=>{const p=proj(l);return[p[0]*k+x,p[1]*k+y]};
    if(m.circle){const g=d3.geoCircle().center(m.circle.ll).radius(m.circle.km/6371*180/Math.PI)().coordinates[0].map(P);c.beginPath();g.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.globalAlpha=.35;c.fillStyle=C.target;c.fill();c.globalAlpha=1;c.lineWidth=2;c.strokeStyle=C.target;c.stroke()}
    if(m.line){let[a,b]=m.line.map(P);
      // zoomed in, the line can be 100,000 pixels long: draw only the part on screen
      let t0=0,t1=1;const D=[b[0]-a[0],b[1]-a[1]];for(const[p,q]of[[-D[0],a[0]+20],[D[0],this.w+20-a[0]],[-D[1],a[1]+20],[D[1],this.h+20-a[1]]]){if(p<0)t0=Math.max(t0,q/p);else if(p>0)t1=Math.min(t1,q/p);else if(q<0)t1=-1}
      if(t0>t1)a=b=[-99,-99];else[a,b]=[[a[0]+t0*D[0],a[1]+t0*D[1]],[a[0]+t1*D[0],a[1]+t1*D[1]]];c.setLineDash([6,5]);c.lineWidth=2;c.strokeStyle=C.ink;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();c.setLineDash([])}
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
    const used=[];
    const label=(id,big,text)=>{const f=Geo.get(id);if(!f||text&&this.tiny(f)&&this.t.k<60)return;let X=f.ctr[0]*k+x,Y=f.ctr[1]*k+y;if(X<0||Y<0||X>this.w||Y>this.h)return;const n=text||Geo.name(id);if(text&&used.some(u=>u[4]==text&&Math.hypot(u[0]-X,u[1]-Y)<130))return;c.font=`${big?800:600} ${big?16:13}px Overpass, sans-serif`;const w=c.measureText(n).width/2+3;
      if(this.tiny(f)||big&&(f.box[3]-f.box[1])*k<18)Y-=16;const h=big?10:8;
      X=Math.max(w+4,Math.min(this.w-w-4,X));
      const taken=(p,q)=>used.some(u=>Math.abs(u[0]-p)<u[2]+w&&Math.abs(u[1]-q)<u[3]+h);
      // a language name may move aside a little when its own spot is taken
      if(!big&&taken(X,Y)){const to=text&&[[-.5,0],[.5,0],[0,12],[0,-12],[-.5,12],[.5,12],[-.7,0],[.7,0]].map(([i,j])=>[X+i*2*w,Y+j]).find(([p,q])=>{if(!(p>w&&p<this.w-w&&q>h&&q<this.h-h)||taken(p,q))return false;
        // but only over its own area or open sea, never onto a neighbour
        return[-.6,0,.6].every(e=>{const wx=(p+e*w-x)/k,wy=(q-y)/k;return![...this.shown,...Geo.c.values()].some(g=>g.id!=id&&g.id!=id.slice(0,2)&&wx>=g.path0[0]&&wx<=g.path0[2]&&wy>=g.path0[1]&&wy<=g.path0[3]&&!(this.shownCC.has(g.id))&&this.probe.isPointInPath(g.path,wx,wy))})});if(!to)return;[X,Y]=to}used.push([X,Y,w,h,text]);
      c.lineWidth=4;c.strokeStyle=C.halo;c.strokeText(n,X,Y);c.fillStyle=C.ink;c.fillText(n,X,Y)};
    for(const id of m.labels||[])label(id,(m.labels.length<7||id==m.main));
    for(const[id,t]of m.names||[])label(id,false,t);
    if(m.allLabels)for(const f of[...this.list()].sort((a,b)=>(b.box[2]-b.box[0])*(b.box[3]-b.box[1])-(a.box[2]-a.box[0])*(a.box[3]-a.box[1]))){if(this.tiny(f))continue;label(f.id,false)}
    if(m.pin){const[X,Y]=P(m.pin);c.beginPath();c.moveTo(X,Y);c.bezierCurveTo(X-3,Y-9,X-10,Y-13,X-10,Y-21);c.arc(X,Y-21,10,Math.PI,0);c.bezierCurveTo(X+10,Y-13,X+3,Y-9,X,Y);c.fillStyle=m.pinColor||C.pick;c.fill();c.lineWidth=2;c.strokeStyle='#fff';c.stroke();c.beginPath();c.arc(X,Y-21,3.6,0,7);c.fillStyle='#fff';c.fill()}
  }
  clear(){this.fills={};this.marks={};this.draw()}
}
