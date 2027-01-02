{
const $=s=>document.querySelector(s),panel=$('#panel'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const D=Store.data,starter=new Map(STARTER_CARDS.map(c=>[c.id,c]));
const map=new AtlasMap($('#map'));
let tab='study',ses=null,quiz=null,edit=null,imp=null,busyNote='',shownRows=60,find='',flt='',ready=false;
const set=()=>({starter:true,perDay:15,maxDay:40,confirm:false,all:false,deck:'',area:'',topic:'',lgrp:'',mode:'due',level:'all',kind:'all',...D.meta.get('settings')});
const saveSet=o=>Store.put('meta','settings',{...set(),...o});
const plural=(n,w,p=w+'s')=>`${n.toLocaleString()} ${n==1?w:p}`;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
let toastT;const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2200)};

// ---------- cards
const getCard=id=>D.card.get(id)||starter.get(id);
function allCards(){const s=set(),o=[];if(s.starter)for(const c of starter.values())if(!D.card.has(c.id))o.push(c);for(const c of D.card.values())if(!c.x&&(s.starter||!c.st))o.push(c);return o}
const placed=c=>c.a?.length||c.p;
const countriesOf=c=>[...new Set((c.a||[]).map(a=>a.slice(0,2)))];
const contOf=c=>countriesOf(c).map(a=>Geo.c.get(a)?.cont);
const kindOf=c=>c.y||(/flag/i.test([c.k,c.src,...(c.g||[])].join(' '))?'flag':'meta'),levelOf=c=>c.p||c.a?.[0]?.includes('-')?'region':'country';
// country cards are answered by typing; the map only shows the answer
const typeOnly=c=>!!c&&levelOf(c)=='country';
const answerText=c=>c.l?c.l+', '+Geo.name(c.a[0].slice(0,2)):c.p?'A marked spot':!c.a?.length?'Not placed yet':c.a.slice(0,4).map(a=>Geo.full(a)).join(', ')+(c.a.length>4?` and ${c.a.length-4} more`:'');
// the chosen topics, kept as 'sign,pole'; empty means all of them
const topicsIn=s=>(s.topic||'').split(',').filter(t=>TOPICS[t]);
function filtered(s=set()){const ts=topicsIn(s);return allCards().filter(c=>placed(c)&&(s.level=='all'||levelOf(c)==s.level)&&(s.kind=='all'||kindOf(c)==s.kind)&&(!ts.length||kindOf(c)=='meta'&&topicsOf(c).some(t=>ts.includes(t)&&(t!='lang'||!s.lgrp||LGROUPS[s.lgrp]?.[1].includes(c.L))))&&(!s.deck||c.k==s.deck)&&(!s.area||contOf(c).includes(s.area)))}
const today=()=>dayNo(),dayLog=(d=today())=>D.meta.get('d'+d)||{n:0,c:0,f:0};
// n answers, c right, f new cards, r cards that were due
const bump=(n,c,f,r=0)=>{const l=dayLog();Store.put('meta','d'+today(),{n:l.n+n,c:l.c+c,f:Math.max(0,l.f+f),r:Math.max(0,(l.r||0)+r)})};
const RIGHTS=2; // a missed card clears after this many right answers
const roomToday=()=>Math.max(0,set().maxDay-dayLog().f-(dayLog().r||0));
const isNew=id=>!D.prog.get(id)?.i,isDue=id=>{const p=D.prog.get(id);return p?.i&&p.d<=today()};

// ---------- languages
const cyr=l=>/[а-яђ-ӿ]/.test(l.w[0]||l.key),alike=(a,b)=>!!a.s&&!!b.s&&cyr(a)==cyr(b);
const orList=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' or '+l.at(-1);
// letters only the first of the two uses, the most telling ones first
const onlyIn=(a,b)=>alike(a,b)?[...new Set([...a.key,...a.s])].filter(x=>a.s.includes(x)&&!b.s.includes(x)):[];
const LTAG={ja:'ja',zht:'zh-Hant'};
// the sign, with the letters that give it away marked once it has been answered
function signText(c,on){const s=c.v.s,L=LANGS[c.L];if(!on)return esc(s);const hi=(c.hi?c.hi.split(' '):[...L.key]).sort((a,b)=>b.length-a.length);let o='';
  for(let i=0;i<s.length;){const h=hi.find(x=>c.hi?s.startsWith(x,i):s[i].toLowerCase()==x);if(h){o+=`<mark>${esc(s.substr(i,h.length))}</mark>`;i+=h.length}else o+=esc(s[i++])}return o.replaceAll('</mark><mark>','')}
const langFace=(c,on)=>`<div class="card"><div class="sign ${c.v.c}"><span lang="${LTAG[c.L]||c.L}" dir="auto"><b>${signText(c,on)}</b></span></div><p class="tr">${on?`${c.P?esc(c.tr):`“${esc(c.tr)}”`}`:'&nbsp;'}</p>${c.t?`<p class="q">${esc(c.t)}</p>`:''}</div>`;
// the language a wrong guess stands for: the likeliest lookalike used in that place
function guessLang(id,A){if(!id)return null;const cc=id.slice(0,2),fam=Object.values(LGROUPS).find(g=>g[1].includes(A.id))?.[1]||[];
  const l=Object.values(LANGS).filter(l=>id.includes('-')?l.r.includes(id):l.c.includes(cc)&&!['cy','ga'].includes(l.id)||l.c.includes(cc)&&!id.includes('-')&&fam.includes(l.id));
  if(l.includes(A))return null;const rank=x=>(x.reg&&cc!='IN'?100:0)+(fam.includes(x.id)?0:50)+x.c.length/50;return l.sort((a,b)=>rank(a)-rank(b))[0]||null}
function whyNot(c,B){const A=LANGS[c.L],no=onlyIn(A,B).filter(x=>c.v.s.toLowerCase().includes(x)).slice(0,3);
  const i=A.w.findIndex(w=>w&&w.toLowerCase()==c.v.s.split('\n')[0].toLowerCase()),other=i>=0&&B.w[i]&&B.w[i]!=A.w[i]&&!c.n.includes(B.w[i])?` In ${esc(B.n)} it would be “${esc(B.w[i])}”.`:'';
  return(no.length?`<b>${esc(B.n)} never uses ${esc(orList(no))}.</b>`:c.P?'':hurry(A.id,B.id)?`<b>${esc(A.n)} or ${esc(B.n)}:</b> ${esc(hurry(A.id,B.id))}`:c.n.includes(B.n)?'':`<b>${esc(A.n)}:</b> ${esc(A.look)}`)+other}
const namesOf=l=>{const n=l.map(Geo.name.bind(Geo));return n.length>9?n.slice(0,8).join(', ')+` and ${n.length-8} more`:n.length>1?n.slice(0,-1).join(', ')+' and '+n.at(-1):n[0]||''};
function whereText(c,r){const L=LANGS[c.L],reg=levelOf(c)=='region';if(reg)return`${esc(L.n)}${L.reg?'':', '+esc(Geo.name(c.a[0].slice(0,2)))}.`;
  if(!c.only&&L.at&&(L.reg||!r.right))return`Used in ${esc(L.at)}.`;const rest=c.a.filter(a=>a!=r.match);return r.right?(rest.length?`${esc(Geo.name(r.match))} is right. Also used in ${esc(namesOf(rest))}.`:`Used in ${esc(namesOf(c.a))}.`):`Used in ${esc(namesOf(c.a))}.`}
// after the answer: the parts of a country where the language is used, and what the other parts speak
const langNames=(ccs,skip,near)=>{const c=near.map(a=>Geo.get(a)?.ctr).filter(Boolean),far=a=>{const p=Geo.get(a)?.ctr;return p?Math.min(...c.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1]))):1e9};return Object.values(LANGS).filter(l=>l.id!=skip).flatMap(l=>l.r.filter(a=>ccs.includes(a.slice(0,2))&&!near.includes(a)).map(a=>[a,l.n])).sort((a,b)=>far(a[0])-far(b[0]))};
const areaCCs=(c,r)=>{const L=LANGS[c.L];if(!L?.r.length||c.only&&!L.r.some(a=>c.a.includes(a.slice(0,2)))||levelOf(c)=='region')return[];const all=[...new Set(L.r.map(a=>a.slice(0,2)))];return L.reg||c.only?all.filter(x=>c.a.includes(x)):all.filter(x=>x==r.match)};
async function showArea(c,r,then){const ccs=areaCCs(c,r);if(!ccs.length)return;const me=ses,no=nextNo,l=[];
  try{for(const x of ccs){l.push(...await Geo.regions(x));Geo.loaded.get(x).done=true}}catch(e){return note('area map failed '+ccs+' '+e?.message)}
  if(ses!==me||no!=nextNo||me.state!='done'||tab!='study')return;
  const L=LANGS[c.L],mine=L.r.filter(a=>ccs.includes(a.slice(0,2))),C=map.col;map.shown=l;map.shownCC=new Set(ccs);
  for(const a of mine)map.fills[a]=r.match==a.slice(0,2)?C.right:C.target;
  const many=mine.length>4;map.marks.labels=[...(many?[]:mine),...c.a.filter(a=>!ccs.includes(a)).slice(0,6),...(r.wrongId?[r.wrongId]:[])];map.marks.main=r.wrongId;map.marks.names=[...(many?mine.map(a=>[a,L.n]):[]),...langNames(ccs,c.L,mine)];map.marks.line=null;map.draw();
  then(!r.match||ccs.includes(r.match)?mine:[r.match])}
function renderCompare(ids=ses.cmp){const Ls=ids.map(k=>LANGS[k]),two=Ls.length==2,rest=L=>Ls.filter(x=>x!=L),same=L=>rest(L).filter(o=>alike(L,o));
  // letters that none of the others have
  const own=new Map(Ls.map(L=>{const o=same(L);return[L,o.length?onlyIn(L,o[0]).filter(x=>o.every(y=>onlyIn(L,y).includes(x))):[]]})),words=[0,1,2,3].filter(i=>Ls.every(L=>L.w[i]));
  const abcs=Ls.filter(L=>L.abc),abc=abcs.length>1&&new Set(abcs.map(L=>L.abc)).size>1;
  const byHand=Ls.flatMap((A,i)=>Ls.slice(i+1).map(B=>[A,B])).filter(([A,B])=>hurry(A.id,B.id)&&(two||!own.get(A).length&&!own.get(B).length)).map(([A,B])=>two?esc(hurry(A.id,B.id).replace(/^(look|small|wavy|flags|a|marks|ticks|sharp|triangles|curls|right|both|toko|simple|if|the)(?= )/,x=>x[0].toUpperCase()+x.slice(1))):`<b>${esc(A.n)} or ${esc(B.n)}:</b> ${esc(hurry(A.id,B.id))}`);
  const byLetter=two&&byHand.length?[]:Ls.filter(L=>own.get(L).length).map(L=>esc(`${orList(own.get(L).slice(0,3))} means ${L.n}.`)),quick=two?[[...byHand,...byLetter].join(' ')].filter(Boolean):[byLetter.join(' '),...(byHand.length>6?[]:byHand)].filter(Boolean);
  const col=L=>{const l=own.get(L),look=two?!same(L).length:!l.length;return`<div class="box"><div><h2>${esc(L.n)}</h2><p class="soft">${esc(L.at||namesOf(L.c))}</p></div>${mini(L)}${l.length?`<p class="keys">${l.slice(0,6).map(x=>`<mark>${esc(x)}</mark>`).join('')}</p>`:abc&&L.abc?`<p class="keys">${L.abc.split(' ').map(x=>`<mark lang="${L.id}">${x}</mark>`).join('')}</p>`:same(L).length?'<p class="soft">No letters of its own</p>':''}${look?`<p class="look">${esc(L.look)}</p>`:''}<p class="look memo">${esc(MEMO[L.id])}</p>${words.length?`<p class="ws" lang="${LTAG[L.id]||L.id}">${words.map(i=>`<span dir="auto">${esc(L.w[i])}</span>`).join('')}</p>`:''}</div>`};
  draw(`<h1>${esc(orList(Ls.map(L=>L.n)))}?</h1>${quick.length?`<div class="quick"><b>In a hurry</b>${quick.map(q=>`<p>${q}</p>`).join('')}</div>`:''}<div class="cmp">${Ls.map(col).join('')}</div>
  <p class="soft">${[...own.values()].some(l=>l.length)?`The marked letters appear in only one of the ${two?'two':Ls.length}. `:abc?'The marked letters stand for the sounds k, m, r and l. ':''}${words.length?`The words mean ${esc(words.map(i=>WORDS[i].toLowerCase()).join(', '))}.`:''}</p>
  <div class="dock"><div class="row"><button class="go" data-act="cmpgo">Practise these ${two?'two':Ls.length}</button><button class="alt" data-act="cmpback">Back</button></div></div>`);
  MiniMap.watch(panel);document.body.classList.add('full')}
MiniMap.col=()=>map.col;
const mini=L=>`<canvas class="mini" data-lang="${L.id}" role="img" aria-label="Map of where ${esc(L.n)} is used"></canvas>`;

const visual=v=>!v?'':v.s?`<div class="sign ${v.c}"><span>${esc(v.s)}</span></div>`:v.p?`<div class="plate" style="background:${v.bg};color:${v.fg}">${v.l?`<i style="background:${v.l}"></i>`:''}<span>${esc(v.p)}</span>${v.r?`<i style="background:${v.r}"></i>`:''}</div>`:
 `<svg class="road" viewBox="0 0 340 150" role="img" aria-label="Drawing of the road markings"><path fill="#9ecbd6" d="M0 0h340v56H0z"/><path fill="#5d8a5b" d="M0 50q60-16 130-6t210-2v108H0z"/><path fill="#4a4f54" d="M156 46h28l136 104H20z"/>${v.r[3]?`<path fill="${v.r[0]}" d="M157 48l1.500 0-17 15h-3zM132 68h4l-22 19h-6zM100 94h7l-28 24H69zM60 126h12l-27 24H29z"/><path fill="${v.r[0]}" d="M183 48l-1.500 0 17 15h3zM208 68h-4l22 19h6zM240 94h-7l28 24h10zM280 126h-12l27 24h16z"/>`:`<path fill="${v.r[0]}" d="M158 46h2L46 150H30zM182 46h-2l114 104h16z"/>`}<path fill="${v.r[1]}" d="${v.r[2]?'M169 48h2v9h-2zM168.500 64h3l.5 13h-4zM167.500 86h5l1 18h-7zM166 115h8l2 35h-12z':'M169 46h2l6 104h-14z'}"/></svg>`;
const pics=(l,cls='')=>l?.length?`<div class="pics ${l.length>1?'two':''} ${cls}">${l.map(i=>`<button data-act="enlarge" aria-label="Enlarge picture"><img data-img="${esc(i)}" alt=""></button>`).join('')}</div>`:'';
function fillPics(root=panel){root.querySelectorAll('img[data-img]').forEach(async im=>{const id=im.dataset.img;im.removeAttribute('data-img');try{const u=id.startsWith('blob:')?id:await Store.imageURL(id);if(u)im.src=u;else im.alt='Picture missing on this device'}catch{im.alt='Picture missing'}})}
// a bare code beside a picture, such as "cx" or "Q5328" on a flag, gives the answer away or says nothing
const isCode=c=>c.i?.length>0&&(/^([a-z]{2,3}(-[a-z0-9]{1,3})?|Q\d+)$/i.test(c.t.trim())||kindOf(c)=='flag'&&!/\s/.test(c.t.trim()));
// a card asked with part of its picture: the whole one takes its place after the guess
const whole=c=>c.cut&&c.i?.length==1&&(CUTS[c.id]?.full||c.id.startsWith('a-split-'))?c.ni?.at(-1):null;
const cardFace=(c,on)=>c.L&&c.v?.s&&!c.i?.length?langFace(c,on):`<div class="card">${pics(on&&whole(c)?[whole(c)]:c.i)}${visual(c.v)}${c.t&&!isCode(c)?`<p class="q ${c.t.length>150?'long':''}">${esc(c.t)}</p>`:''}</div>`;
const draw=(h)=>{panel.classList.remove('placing');panel.innerHTML=(Store.error?`<p class="warn">${esc(Store.error)}</p>`:'')+h;fillPics();document.body.classList.toggle('wide',tab=='cards'||tab=='stats'||tab=='regions'&&!quiz);
  // study and quiz screens on phones: picture on top, map in the middle, answer and buttons at the bottom
  document.body.classList.toggle('play',!!panel.querySelector(':scope>.foot'));document.body.classList.remove('typing','full');document.body.classList.toggle('nomap',tab=='study'&&!!ses&&!ses.filter&&ses.state=='ask'&&typeOnly(getCard(ses.cur)))};

// ---------- study
function startStudy(o={}){const s=set();let ids,practice=o.ids?true:s.mode=='all';
  if(o.ids)ids=shuffle([...o.ids]);
  else{const l=filtered().map(c=>c.id);
    if(practice)ids=shuffle(l);
    else{let room=o.extra=='due'?20:o.extra?0:roomToday();
      // cards that wait go first; new ones only fill the room that is left, so the pile can't grow faster than it's cleared
      const due=shuffle(shuffle(l.filter(isDue)).sort((a,b)=>mostDue(D.prog.get(a),D.prog.get(b))).slice(0,room));room-=due.length;
      const fresh=o.extra=='due'?[]:shuffle(l.filter(isNew)).slice(0,o.extra?10:Math.min(room,Math.max(0,s.perDay-dayLog().f)));
      // your own cards come before the starter deck
      fresh.sort((a,b)=>(starter.has(a)?1:0)-(starter.has(b)?1:0));
      ids=[];const gap=fresh.length?Math.max(1,Math.floor(due.length/fresh.length)):0;while(due.length||fresh.length){ids.push(...due.splice(0,gap||due.length));if(fresh.length)ids.push(fresh.shift())}}}
  ses={q:ids,total:ids.length,done:0,practice,special:!!o.ids,title:o.title,again:new Map,missed:[],right:0,n:0,cur:null,ccs:[]};nextCard()}
// what went wrong, kept with the viewer's own data so a problem on a phone can be looked into
let noted=0;const note=m=>{if(noted++>20)return;const l=D.meta.get('log')?.l||[];Store.put('meta','log',{l:[...l,[new Date().toISOString().slice(0,19),String(m).slice(0,700)]].slice(-40)})};
// Flight recorder: the last few steps stay in this browser, so that a freeze can be told apart afterwards. Reloading while the page
// is on screen is what someone does when it hangs, so that is always written down; leaving for another app is not.
const BOX='metamap-box',box={s:[],b:0,f:0,lag:0,tap:0};let frames=0,gone=false;const boxSave=()=>{try{localStorage.setItem(BOX,JSON.stringify(box))}catch{}};
const step=m=>{box.s=[...box.s,[Date.now(),String(m).slice(0,40)]].slice(-24);boxSave()};
const scene=()=>[tab,ses?.state,document.body.className,document.querySelector('dialog[open]')?.id,document.activeElement?.id,Math.round(innerWidth)+'x'+Math.round(innerHeight),visualViewport?Math.round(visualViewport.height)+'@'+Math.round(visualViewport.offsetTop):''].filter(Boolean).join(' ');
function boxStart(){let o=null;try{o=JSON.parse(localStorage.getItem(BOX)||'null')}catch{}
  if(o&&o.end!='away'&&o.s?.length){const e=o.at||o.b||o.s.at(-1)[0],ago=x=>x?((x-e)/1000).toFixed(1):'none';
    note(`${o.end||'cut off'} after ${o.s.length} steps: beat ${ago(o.b)} frame ${ago(o.f)} tap ${ago(o.tap)} lag ${o.lag||0} cost ${o.c||0} [${o.w||''}] ${o.s.slice(-16).map(x=>ago(x[0])+' '+x[1]).join(', ')}`)}
  let was=Date.now();const frame=()=>{frames++;box.f=Date.now()};
  setInterval(()=>{const n=Date.now();if(!document.hidden){box.lag=Math.max(box.lag,n-was-1000);if(n-was>4000)note(`page stood still ${Math.round((n-was)/1000)} s after ${box.s.at(-1)?.[1]} [${scene()}]`)}
    was=n;box.b=n;box.c=Math.round(map.cost);box.w=scene();requestAnimationFrame(frame);if(!document.hidden)boxSave()},1000);
  addEventListener('pagehide',()=>{gone=true;box.end=document.hidden?'away':'reload';box.at=Date.now();boxSave()});addEventListener('pageshow',()=>{gone=false;delete box.end});
  document.addEventListener('visibilitychange',()=>{if(gone)return;was=Date.now();if(document.hidden)box.end='away';else delete box.end;boxSave()});
  // how long the phone took from the finger touching the glass to the screen showing the result
  try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.duration>1500&&/^(pointerdown|pointerup|click|keydown)$/.test(e.name))note(`slow ${e.name}: waited ${Math.round(e.processingStart-e.startTime)} ms, shown after ${Math.round(e.duration)} ms, ${box.s.slice(-4).map(x=>x[1]).join(', ')} [${scene()}]`)}).observe({type:'event',durationThreshold:1000})}catch{}
  const what=b=>b?.dataset?.act||b?.id||b?.hash||'';let press=null,clicks=0,made=null;
  // a tap beside the buttons: where it landed and where the main button is, to see if taps end up in the wrong place
  const missed=e=>{const g=panel.querySelector('.go')?.getBoundingClientRect();return` ${Math.round(e.clientX)},${Math.round(e.clientY)}${g?` go ${Math.round(g.left)}-${Math.round(g.right)},${Math.round(g.top)}-${Math.round(g.bottom)}`:''}`};
  // a tap that gets no new frame for 5 seconds: the screen is stuck although the page runs, and only starting afresh helps
  document.addEventListener('pointerdown',e=>{const f=frames,b=e.target.closest?.('button,a,input'),late=Math.round(performance.now()-e.timeStamp);box.tap=Date.now();step('tap '+(what(b)||(e.target.id||e.target.tagName)+missed(e))+(late>700?' late '+late:''));if(late>1500)note(`tap came ${late} ms late [${scene()}]`);
    press=e.isPrimary?{b:e.target.closest?.('button,a'),x:e.clientX,y:e.clientY,t:e.timeStamp,n:clicks}:null;requestAnimationFrame(frame);
    setTimeout(()=>{if(frames>f||document.hidden)return;let last=0;try{last=+localStorage.getItem('metamap-restart')||0}catch{}if(Date.now()-last<120000)return;try{localStorage.setItem('metamap-restart',Date.now())}catch{}
      note('screen stuck after '+box.s.slice(-12).map(x=>x[1]).join(', '));setTimeout(()=>location.reload(),900)},5000)},true);
  document.addEventListener('pointercancel',()=>{press=null},true);
  // a real click that turns up after ours was made for it must not count twice
  document.addEventListener('click',e=>{if(e.isTrusted){clicks++;if(made&&Date.now()-made.t<1500&&what(e.target.closest?.('button,a'))==made.w){made=null;e.preventDefault();e.stopImmediatePropagation();return}}step('click '+(what(e.target.closest?.('button,a,input'))||e.target.tagName))},true);
  // a finger went down and up on the same button, but no click followed: press the button for it
  document.addEventListener('pointerup',e=>{const p=press;press=null;if(!p?.b||e.pointerType!='touch'||e.timeStamp-p.t>450||Math.hypot(e.clientX-p.x,e.clientY-p.y)>12)return;const w=what(p.b);
    setTimeout(()=>{if(clicks>p.n||!w||document.hidden)return;const b=p.b.isConnected?p.b:null;note(`click lost on ${w}${b?'':', button gone'} [${scene()}]`);if(b&&!b.disabled){made={t:Date.now(),w};b.click()}},450)},true)}
// a language card shows another sign each time; meta 'signs' counts how far each language has come
const signNo=L=>D.meta.get('signs')?.[L]||0;
const nowCard=()=>{const c=getCard(ses?.cur);return ses?.sign&&c?.id==ses.sign.id?ses.sign:c};
let nextNo=0;
async function nextCard(){
  if(!ses||ses.state=='load')return;const no=++nextNo;ses.state='load';ses.cur=ses.q.shift()||null;ses.pick=[];ses.res=null;map.clear();map.hoverOn=!typeOnly(getCard(ses.cur));
  if(!ses.cur){map.show([]);map.fit('world');return renderStudy()}
  step('card '+ses.cur.slice(0,8));let c=getCard(ses.cur);if(!c||c.x){ses.state='gone';return nextCard()}if(c.pool)c=ses.sign=signFor(c,signNo(c.P||c.L));
  const ccs=[...new Set((c.a||[]).filter(a=>a.includes('-')).map(a=>a.slice(0,2)))],me=ses,t0=performance.now();ses.ccs=ccs;
  // the new card shows at once; its region map can follow
  const wait=ccs.some(x=>!Geo.loaded.get(x)?.done)&&setTimeout(()=>{if(ses===me&&no==nextNo&&me.state=='load')renderStudy()},120);
  try{await map.show(ccs);for(const x of ccs)Geo.loaded.get(x).done=true}catch(e){clearTimeout(wait);if(ses!==me||no!=nextNo||tab!='study')return;note('map failed '+ccs+' '+e?.message);busyNote='Couldn’t load the region map. Check your connection.';me.state='fail';return renderStudy()}
  clearTimeout(wait);if(performance.now()-t0>2500)note(`map slow ${ccs} ${Math.round(performance.now()-t0)} ms`);
  if(ses!==me||no!=nextNo)return;if(tab!='study'){me.state='left';return}busyNote='';
  ses.state='ask';ses.ccs=ccs;renderStudy();panel.scrollTop=0;map.size();map.fit(ccs.length?ccs:'world');
  if(typeOnly(c)||ses.typing||matchMedia('(hover:hover) and (pointer:fine)').matches)$('#g-q')?.focus({preventScroll:true});
  // fetch the region maps of the coming cards while this one is being answered
  if(LANGS[c.L]?.reg&&typeOnly(c))for(const a of LANGS[c.L].r)Geo.bundle(Geo.c.get(a.slice(0,2)).cont).catch(()=>{});
  for(const id of ses.q.slice(0,6))for(const a of getCard(id)?.a||[])if(a.includes('-')&&Geo.c.get(a.slice(0,2)))Geo.bundle(Geo.c.get(a.slice(0,2)).cont).catch(()=>{})}
// a typed guess counts like a click on that place
function guess(v){if(ses?.state!='ask')return;const c=getCard(ses.cur),f=Geo.get(v);if(!f)return;const h={ids:[v],id:v,ll:proj.invert(f.ctr),typed:true};
  if(wantAll(c)){if(!ses.pick.some(p=>p.id==v))ses.pick.push(h);map.fills=Object.fromEntries(ses.pick.map(p=>[p.id,map.col.target]));map.draw();renderStudy();return $('#g-q')?.focus()}
  judge([h])}
function guessList(){const box=$('#g-s'),q=$('#g-q');if(!box)return[];const l=ses.ccs.length?placesLike(q.value,i=>i.includes('-')&&ses.ccs.includes(i.slice(0,2))):placesLike(q.value,i=>!i.includes('-'));
  box.innerHTML=l.slice(0,7).map(i=>`<button data-act="guess" data-v="${i}">${esc(Geo.name(i))}</button>`).join('')||(Match.norm(q.value).length>1?'<span class="soft">No place with that name</span>':'');return l}
const wantAll=c=>set().all&&!c.L&&c.a?.length>1&&c.a.length<=15;
const seg=(act,label,opts,v)=>`<div class="seg" role="group" aria-label="${label}">${opts.map(([k,t])=>`<button data-act="${act}" data-v="${k}" class="${v==k?'on':''}" aria-pressed="${v==k}">${t}</button>`).join('')}</div>`;
const filterText=()=>{const s=set(),ts=topicsIn(s);return[ts.length>2?plural(ts.length,'topic'):ts.map(t=>TOPICS[t]).join(', '),ts.length&&s.level=='all'?'':{all:'Countries and regions',country:'Countries',region:'Regions'}[s.level],ts.length?'':{all:'flags and metas',flag:'flags',meta:'metas'}[s.kind],s.area,s.deck].filter(Boolean).join(', ')};
function topicGrid(s){const ts=topicsIn(s),l=filtered({...s,topic:'',kind:'meta'}),n={};for(const c of l)for(const t of topicsOf(c))n[t]=(n[t]||0)+1;
  return`<div class="topics" role="group" aria-label="Topics, pick one or more"><button data-act="topic-f" data-v="" class="${ts.length?'':'on'}" aria-pressed="${!ts.length}">All topics</button>${Object.entries(TOPICS).map(([k,t])=>`<button data-act="topic-f" data-v="${k}" class="${ts.includes(k)?'on':''}" aria-pressed="${ts.includes(k)}"><span>${t}</span><small>${n[k]||0}</small></button>`).join('')}</div>${ts.includes('lang')?`<select id="f-lgrp" aria-label="Which languages"><option value="">All languages</option>${Object.entries(LGROUPS).map(([k,[t]])=>`<option value="${k}" ${s.lgrp==k?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}`}
function filterBar(){const s=set(),decks=[...new Set(allCards().map(c=>c.k))].sort();
  return`${seg('level-f','Countries or regions',[['country','Countries'],['region','Regions'],['all','Both']],s.level)}${seg('kind-f','Flags or metas',[['flag','Flags'],['meta','Metas'],['all','Both']],s.kind)}${topicGrid(s)}<div class="row"><select id="f-deck" class="grow" style="flex:1 1 130px" aria-label="Deck"><option value="">All decks</option>${decks.map(d=>`<option ${d==s.deck?'selected':''}>${esc(d)}</option>`).join('')}</select><select id="f-area" style="flex:1 1 130px" aria-label="Part of the world"><option value="">Whole world</option>${['Africa','Asia','Europe','North America','Oceania','South America'].map(d=>`<option ${d==s.area?'selected':''}>${d}</option>`).join('')}</select></div>
  <div class="seg" role="group" aria-label="What to study"><button data-act="mode" data-v="due" class="${s.mode=='due'?'on':''}">Due today</button><button data-act="mode" data-v="all" class="${s.mode=='all'?'on':''}">Practise all</button></div>`}
function renderStudy(){
  if(tab!='study')return;
  if(!ses){return draw('<h1>Study</h1><p>Loading your cards…</p>')}
  if(ses.state=='fail')return draw(`<p class="warn">${esc(busyNote)}</p><button class="go" data-act="retry">Try again</button><button class="alt" data-act="next">Skip this card</button>`);
  if(!ses.cur)return renderDone();
  const c=nowCard(),left=ses.q.length+(ses.state=='done'?0:1),r=ses.res;
  if(ses.cmp)return renderCompare();
  if(ses.filter){const n=filtered().length;draw(`<h1>What to study</h1>${filterBar()}<p class="soft">${plural(n,'card')} match${n==1?'es':''}.</p><div class="dock"><button class="go" data-act="filterdone" ${n?'':'disabled'}>Study these</button></div>`);return document.body.classList.add('full')}
  const head=`<div class="head"><div class="bar"><i class="g" style="width:${ses.total?Math.min(100,100*ses.done/ses.total):0}%"></i></div>${ses.special?`<span class="tag">${esc(ses.title||'Practice')}</span>`:`<button class="pick" data-act="filter" aria-label="Change what to study: ${esc(filterText())}"><span>${esc(filterText())}</span><b>Change</b></button>`}<span class="tag left">${left} left</span>${ses.special?`<button class="pick stop" data-act="endspecial"><b>Stop</b></button>`:''}</div>`,whl=whole(c),face=`<div class="face" data-id="${esc(c.id)}">${cardFace(c,ses.state=='done')}</div>`;
  const tap=matchMedia('(pointer:coarse)').matches?'Tap':'Click';
  if(whl)Store.imageURL(whl).catch(()=>{});
  if(ses.state=='load')return draw(`${head}${face}<div class="foot dock ask-dock"><p class="ask">Loading the map of ${esc(ses.ccs.map(Geo.name.bind(Geo)).join(' and '))}…</p><div class="row"><button class="alt" data-act="skip">Skip this card</button></div></div>`);
  if(ses.state!='done'){
    const where=ses.ccs.map(Geo.name.bind(Geo)).join(' or '),simple=!c.p&&!c.L&&!wantAll(c)&&!c.a[0].includes('-')&&c.a.length==1,hint=c.p?`${tap} the spot on the map.`:wantAll(c)&&typeOnly(c)?`Type all ${c.a.length} countries.`:wantAll(c)?`${tap} all ${c.a.length} ${c.a[0].includes('-')?'regions':'countries'}. ${ses.pick.length} chosen.`:c.a[0].includes('-')?`${tap} the region in ${where}.`:c.L?'Type a country where you’d see this.':c.a.length>1?'Type any country where you’d see this.':'Which country?';
    return draw(`${head}${face}<div class="foot dock ask-dock"><p class="ask ${simple?'simple':''}">${esc(hint)}</p>
      ${c.p?'':`${typeOnly(c)&&ses.pick.length?`<div class="chips picked">${ses.pick.map(p=>`<button class="on" data-act="unpick" data-v="${p.id}" aria-label="Remove ${esc(Geo.name(p.id))}">${esc(Geo.name(p.id))}<i>×</i></button>`).join('')}</div>`:''}<div class="chips sug" id="g-s"></div><input id="g-q" type="search" enterkeyhint="go" placeholder="${typeOnly(c)?'Type the country':tap+' the map or type'}" aria-label="Type your guess" autocomplete="off" autocapitalize="off" spellcheck="false">`}<div class="row">${wantAll(c)||set().confirm?`<button class="go" data-act="check" ${ses.pick.length?'':'disabled'}>Check</button>`:''}<button class="alt" data-act="giveup">I don’t know</button></div></div>`);}
  const miss=r.clicked&&!r.right?(r.km!=null&&!r.all?`You ${r.typed?'guessed':'clicked'} ${esc(r.clicked)}${r.km>=1?`, ${Math.round(r.km).toLocaleString()} km away`:''}.`:esc(r.clicked)):'';
  const times=r.wrongId?D.prog.get(c.id)?.m?.[r.wrongId]:0,note=tidyNote(c);
  if(c.L)return renderLang(c,r,head,face);
  draw(`${head}${face}<div class="foot ans"><div class="vrow"><p class="verdict ${r.right?'good':'bad'}">${esc(r.right&&r.match?Geo.full(r.match):answerText(c))}</p><button class="plain" data-act="editcur" aria-label="Edit card"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg><span>Edit card</span></button></div>
    <div class="more">${miss?`<p>${miss}${times>1?` That’s ${times} times on this card.`:''}</p>`:''}${r.right&&c.a?.length>1?`<p class="soft">Fits: ${esc(c.a.map(Geo.name.bind(Geo)).join(', '))}</p>`:''}
    ${note.h?`<p><b>${esc(note.h)}</b></p>`:''}${note.b?`<p class="note">${esc(note.b)}</p>`:''}${pics(whole(c)?c.ni.slice(0,-1):c.ni)}${r.more?'<p class="soft">Right. It comes back once more, because you missed it earlier.</p>':''}${r.sched&&r.right?`<p class="soft">Back in ${plural(D.prog.get(c.id).i,'day')}.</p>`:''}</div>
    <div class="row acts">${r.right?(r.sched?`<button class="alt" data-act="regrade" data-v="guess">Lucky guess</button><button class="alt" data-act="regrade" data-v="easy">Too easy</button>`:''):r.clicked?`<button class="alt" data-act="undo">Undo misclick</button>`:''}<button class="go" data-act="next">Next</button></div></div>`)}
function renderLang(c,r,head,face){const A=LANGS[c.L],reg=levelOf(c)=='region',B=r.wrongId?guessLang(r.wrongId,A):null,times=r.wrongId?D.prog.get(c.id)?.m?.[r.wrongId]:0;
  draw(`${head}${face}<div class="foot ans"><div class="vrow"><p class="verdict ${r.right?'good':'bad'}">${esc(!reg?c.e?A.n:c.nm||A.n:r.right&&r.match?Geo.full(r.match):answerText(c))}</p><button class="plain" data-act="editcur" aria-label="Edit card"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg><span>Edit card</span></button></div>
    <div class="more"><p>${r.clicked&&!r.right?`You ${r.typed?'guessed':'chose'} ${esc(r.clicked)}${times>1?`, ${times} times now`:''}. `:''}${whereText(c,r)}</p>${B&&whyNot(c,B)?`<p>${whyNot(c,B)}</p>`:''}${c.n?`<p>${esc(c.n)}</p>`:''}${B||c.only?'':`<p class="soft">${esc(A.look)}</p>`}${r.right?'':`<p class="memo">${esc(MEMO[A.id])}</p>`}${r.more?'<p class="soft">Right. It comes back once more, because you missed it earlier.</p>':''}${r.sched&&r.right?`<p class="soft">Back in ${plural(D.prog.get(c.id).i,'day')}.</p>`:''}${B?'<p><button class="link" data-act="undo">Undo misclick</button></p>':''}</div>
    <div class="row acts">${r.right?(r.sched?`<button class="alt" data-act="regrade" data-v="guess">Lucky guess</button><button class="alt" data-act="regrade" data-v="easy">Too easy</button>`:''):B?`<button class="alt" data-act="compare" data-v="${A.id}|${B.id}">Compare the two</button>`:r.clicked?`<button class="alt" data-act="undo">Undo misclick</button>`:''}<button class="go" data-act="next">Next</button></div></div>`)}
// imported notes repeat the answer and carry Anki's own numbers; show only what teaches something. The card itself is not changed.
function tidyNote(c){const names=new Set([...(c.a||[]).flatMap(a=>[Geo.name(a),Geo.full(a),Geo.name(a.slice(0,2))]),answerText(c)].map(Match.norm));
  let l=(c.n||'').split('\n').map(x=>x.trim()).filter(x=>x&&!names.has(Match.norm(x))&&!/^.+ ·\s?[^?·]+\?$/.test(x)),h='';
  if(/^\d{1,3}$/.test(l[1]||'')&&l.length>1)l.splice(1,1);
  const m=l[0]?.match(/^(.{2,40}?)\s+[-–]\s+(.+)$/);if(m&&names.has(Match.norm(m[1]))){h=m[2];l.shift()}
  return{h,b:l.join('\n')}}
function pickStudy(h){const c=getCard(ses.cur);if(ses.state!='ask')return;
  if(typeOnly(c)){toast('Type the country to answer');return $('#g-q')?.focus({preventScroll:true})}
  if(!c.p){if(ses.ccs.length&&!h.ids.some(i=>i.includes('-')))return toast(`Click inside ${ses.ccs.map(Geo.name.bind(Geo)).join(' or ')}`);if(!h.ids.length)return toast('That’s open sea. Click on land.')}
  if(wantAll(c)&&!c.p){const ok=c.ok||c.a,id=h.ids.find(i=>ok.includes(i))||h.ids[0],k=ses.pick.findIndex(p=>p.id==id);k>=0?ses.pick.splice(k,1):ses.pick.push({...h,id});map.fills=Object.fromEntries(ses.pick.map(p=>[p.id,map.col.target]));map.draw();return renderStudy()}
  if(set().confirm){ses.pick=[h];map.marks={pin:h.ll};map.draw();return renderStudy()}
  judge([h])}
function judge(hs){if(ses?.state!='ask')return;step('answer '+ses.cur.slice(0,8));const c=nowCard();if(c.pool)Store.put('meta','signs',{...D.meta.get('signs'),[c.P||c.L]:signNo(c.P||c.L)+1});const ok=c.ok||c.a||[],C=map.col;let right=false,match=null,wrongId=null,km=null,clicked='',all=false,line=null;
  if(hs.length){
    if(c.p){km=d3.geoDistance(hs[0].ll,c.p)*6371;right=km<=c.p[2];clicked=hs[0].ids[0]?Geo.name(hs[0].ids[0]):'the sea';line=[hs[0].ll,c.p]}
    else if(wantAll(c)){all=true;const ids=hs.map(h=>h.id),extra=ids.filter(i=>!ok.includes(i)),miss=c.a.filter(a=>!ids.includes(a));right=!extra.length&&!miss.length;wrongId=extra[0]||null;clicked=[miss.length?`You missed ${miss.map(Geo.name.bind(Geo)).join(', ')}.`:'',extra.length?`${extra.map(Geo.name.bind(Geo)).join(', ')} ${extra.length>1?'don’t':'doesn’t'} fit.`:''].filter(Boolean).join(' ')}
    else{match=hs[0].ids.find(i=>ok.includes(i))||null;right=!!match;const id=match||hs[0].ids[0];clicked=Geo.name(id);if(!right){wrongId=id;const n=Geo.nearest(c.a,hs[0].ll);km=n[0];if(n[1])line=[hs[0].ll,n[1]]}}}
  map.fills={};for(const a of c.a||[])map.fills[a]=right&&(a==match||all)?C.right:C.target;if(match)map.fills[match]=C.right;if(wrongId)map.fills[wrongId]=C.wrong;
  if(all)for(const h of hs)if(!ok.includes(h.id))map.fills[h.id]=C.wrong;
  map.marks={labels:[...(c.a||[]).slice(0,14),...(wrongId?[wrongId]:[])],line:right?null:line,pin:hs.length&&!all&&(!right||c.p)?hs[0].ll:null,pinColor:right?C.right:C.pick,circle:c.p?{ll:c.p,km:c.p[2]}:null};
  map.hoverOn=false;map.hover=null;map.draw();
  if(c.L&&levelOf(c)=='region'){const cs=ses.ccs;map.marks.names=langNames(cs,c.L,c.a);if(c.a.length>4){map.marks.labels=wrongId?[wrongId]:[];map.marks.names.unshift(...c.a.map(a=>[a,LANGS[c.L].n]))}}
  let aim=c.a?.length>6?[]:c.a||[],area=false;
  const typed=!all&&!!hs[0]?.typed,reveal=()=>{map.size();if(typed){ // fly to the guess first; if it was wrong, then show it together with the right place
    map.marks.pin=null;map.draw();const g=match||wrongId,me=ses,id=ses.cur;area&&right?map.reveal(aim,around(aim),true):map.reveal([g],[],true);
    if(!right)setTimeout(()=>{if(ses===me&&me.cur==id&&me.state=='done'&&tab=='study')map.reveal([g,...aim],area?[]:line||[],true)},1100)}
  else if(area||c.L&&levelOf(c)=='region'){const l=[...c.a,...(wrongId?[wrongId]:[])];map.reveal(area?aim:l,around(area?aim:l),true)}
  else map.reveal(right&&match?[match]:aim,[...(line||[]),...(c.p?[c.p.slice(0,2)]:[])],typeOnly(c))};
  const prev=D.prog.get(c.id)||null,wasNew=!prev?.i,retry=ses.again.has(c.id),sched=!ses.practice&&!retry;
  let p;if(sched)p=schedule(prev,right?'good':'wrong');else{p=prev?{...prev,m:{...prev.m}}:{i:0,e:2.4,n:0,c:0,l:0,m:{}};p.n++;if(right)p.c++}
  if(wrongId)p.m[wrongId]=(p.m[wrongId]||0)+1;
  Store.put('prog',c.id,p);const f=sched&&wasNew?1:0,rv=sched&&!wasNew?1:0;bump(1,right?1:0,f,rv);
  ses.typing=typed||hs.some(h=>h.typed);ses.res={typed,right,match,wrongId,km,clicked,all,sched,prev,f,rv,need:ses.again.get(c.id)};ses.n++;
  if(right&&ses.again.get(c.id)>1){ // missed earlier: once more, further on
    ses.right++;ses.res.more=ses.again.get(c.id)-1;ses.again.set(c.id,ses.res.more);ses.q.splice(Math.min(ses.q.length,9),0,c.id)}
  else if(right){ses.right++;ses.done++;ses.again.delete(c.id)}else{ses.again.set(c.id,RIGHTS);if(!ses.missed.includes(c.id))ses.missed.push(c.id);ses.q.splice(Math.min(ses.q.length,4),0,c.id)}
  ses.wasRetry=retry;ses.state='done';renderStudy();panel.scrollTop=0;reveal();step('answered');if(c.L)showArea(c,ses.res,l=>{aim=l;area=true;reveal()})}
// two corners that leave some of the neighbours in view
function around(ids){let b=[1e9,1e9,-1e9,-1e9];for(const i of ids){const q=Geo.get(i)?.box;if(q)b=[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])]}if(b[0]>b[2])return[];const w=Math.max(b[2]-b[0],b[3]-b[1])*.02;return[proj.invert([b[0]-w,b[1]-w]),proj.invert([b[2]+w,b[3]+w])]}
function undo(){const r=ses.res,id=ses.cur;if(r.prev)Store.put('prog',id,r.prev);else Store.put('prog',id,null);bump(-1,0,-r.f,-r.rv);ses.n--;
  const k=ses.q.indexOf(id);if(k>=0)ses.q.splice(k,1);if(ses.wasRetry)ses.again.set(id,r.need);else{ses.again.delete(id);ses.missed=ses.missed.filter(x=>x!=id)}ses.q.unshift(id);nextCard()}
function regrade(g){const r=ses.res,p=schedule(r.prev,g);Store.put('prog',ses.cur,p);toast(g=='guess'?'Back tomorrow':`Back in ${p.i} days`);nextCard()}
function renderDone(){const s=set(),l=filtered(),due=l.filter(c=>isDue(c.id)).length,fresh=l.filter(c=>isNew(c.id)).length;
  const next=l.map(c=>D.prog.get(c.id)).filter(p=>p?.i).map(p=>p.d).sort((a,b)=>a-b)[0];
  draw(`<h1>${ses.n?(ses.missed.length?'Done for now':'All right first time'):!l.length?'No cards here yet':due?'Done for today':'Nothing due'}</h1>
  ${ses.n?`<p>${ses.right} right out of ${plural(ses.n,'answer')}.</p>`:`<p>${!l.length?'Change the deck or area below, or add cards under Cards.':due?'You’ve reached today’s limit.':next>today()?`The next card comes back in ${plural(next-today(),'day')}.`:'You’ve seen today’s new cards.'}</p>`}${due&&!ses.special?`<p>${plural(due,'card')} still waiting. They’ll be spread over the coming days, so it’s fine to stop here.</p>`:''}
  <div class="row">${ses.missed.length?'<button class="go" data-act="missed">Practise the ones you missed</button>':''}
  ${ses.special?'<button class="alt" data-act="endspecial">Back to today’s cards</button>':due?`<button class="alt" data-act="moredue">Do ${Math.min(20,due)} more</button>`:fresh?`<button class="${ses.missed.length?'alt':'go'}" data-act="more">Learn ${Math.min(10,fresh)} more new cards</button>`:''}</div>
  ${ses.missed.length?`<div class="list">${ses.missed.map(id=>row(getCard(id))).join('')}</div>`:''}${filterBar()}`);document.body.classList.add('full')}

// ---------- regions
const CONTS=['Europe','Asia','Africa','North America','South America','Oceania'];
let RC=[];
const regKey=(id)=>D.reg.get(id),known=id=>(regKey(id)?.s||0)>=2;
const itemsOf=k=>k.startsWith('w:')?COVERED.filter(c=>Geo.c.get(c)&&(k=='w:all'||Geo.c.get(c).cont==k.slice(2))):Object.keys(Geo.names).filter(i=>i.startsWith(k+'-'));
const quizName=k=>k=='w:all'?'Every covered country':k.startsWith('w:')?`Countries of ${k.slice(2)}`:Geo.name(k);
// ---------- languages: all of them, lookalikes together
let lcmp=null,lpick=[],lscroll=0,lshow='';
const learnSeg=()=>seg('learn','What to learn',[['regions','Regions'],['langs','Languages']],set().learn=='langs'?'langs':'regions');
const langHit=(L,q)=>{const t=q.trim().toLowerCase();if(!t)return true;if([...t].length==1&&/[^\x00-\x7f]/.test(t))return L.s.includes(t)||(L.abc||'').includes(t)||!L.s&&L.w.join(' ').toLowerCase().includes(t);
  const n=Match.norm(t);return Match.norm([L.n,L.at||'',...L.c.map(Geo.name.bind(Geo))].join(' , ')).includes(n)||L.w.some(w=>w&&w.toLowerCase().includes(t))};
function langBox(L){const own=(L.key?[...L.key]:L.abc?L.abc.split(' '):[]).slice(0,7),words=L.w.slice(0,2).filter(Boolean),tag=LTAG[L.id]||L.id,on=lpick.includes(L.id);
  return`<div class="lang ${on?'on':''}"><div class="lhead"><div><h3>${esc(L.n)}</h3><p class="soft">${esc(L.at||namesOf(L.c))}</p></div><button class="alt pickl" data-act="lpick" data-v="${L.id}" aria-pressed="${on}" aria-label="Compare ${esc(L.n)}">${on?'Picked':'Compare'}</button></div>${mini(L)}
  ${words.length?`<p class="lword" lang="${tag}">${words.map(w=>`<span dir="auto">${signText({v:{s:w},L:L.id},true)}</span>`).join('')}</p>`:''}${own.length?`<p class="keys">${own.map(x=>`<mark lang="${tag}">${esc(x)}</mark>`).join('')}</p>`:''}<p>${esc(L.look)}</p><p class="memo">${esc(MEMO[L.id])}</p>${LOCAL[L.id]?`<p class="soft">Words that differ by country. ${esc(LOCAL[L.id])}</p>`:''}</div>`}
function renderLangs(){if(lcmp)return renderCompare(lcmp);const gs=(!find&&lshow=='round'?[[LGROUPS.round[0],LGROUPS.round[1]]]:LPAGE).map(([t,l],i)=>[t,l.map(k=>LANGS[k]).filter(L=>langHit(L,find)),i]).filter(g=>g[1].length&&(find||lshow===''||lshow=='round'||g[2]==lshow));
  draw(`${learnSeg()}<h1>Languages</h1><p>Lookalikes are listed together, with a way to remember each one. Pick two or more to compare them. The words shown mean street and school.</p><input id="find" type="search" placeholder="Find a language, country or letter" aria-label="Find a language, country or letter" value="${esc(find)}">${find?'':`<select id="l-show" aria-label="Which languages to show"><option value="">All ${Object.keys(LANGS).length} languages</option><option value="round" ${lshow=='round'?'selected':''}>${esc(LGROUPS.round[0])}</option>${LPAGE.map(([t],i)=>`<option value="${i}" ${lshow===''+i?'selected':''}>${esc(t)}</option>`).join('')}</select>`}
  ${gs.map(([t,l,i])=>`<h2>${esc(t)}</h2><div class="langs">${l.map(langBox).join('')}</div>${find||l.length<2?'':`<div class="row">${l.length>MOST?'':`<button class="alt" data-act="lall" data-v="${l.map(L=>L.id).join(' ')}">Compare these ${l.length}</button>`}<button class="alt" data-act="lgroup" data-v="${l.map(L=>L.id).join(' ')}|${esc(t)}">Practise these ${l.length}</button></div>`}`).join('')||'<p>No language matches that.</p>'}<div id="lbar"></div>`);
  showPicks();MiniMap.watch(panel);document.body.classList.add('full')}
const MOST=9; // languages side by side
function showPicks(){const n=lpick.length;for(const b of panel.querySelectorAll('.pickl')){const on=lpick.includes(b.dataset.v);b.textContent=on?'Picked':'Compare';b.setAttribute('aria-pressed',on);b.closest('.lang').classList.toggle('on',on)}
  $('#lbar').className=n?'lbar':'';$('#lbar').innerHTML=n?`<span>${n==1?esc(LANGS[lpick[0]].n):n+' picked'}<small>${n==1?'Pick one or more to compare with':esc(lpick.map(k=>LANGS[k].n).join(', '))}</small></span><button class="alt" data-act="lclear">Clear</button>${n>1?`<button class="go" data-act="lcompare">Compare ${n}</button>`:''}`:''}
function practiseLangs(ks,title){const all=allCards().filter(c=>ks.includes(c.L)&&placed(c)&&!c.p),l=ks.flatMap(k=>{const m=all.filter(c=>c.L==k),n=m.filter(c=>levelOf(c)=='country');return n.length?n:m}).map(c=>c.id);if(!l.length)return toast('There are no cards for that yet. Turn on the starter cards in Settings.');lcmp=null;lpick=[];tab='study';location.hash='study';nav();startStudy({ids:l,title})}
function renderRegions(){if(tab!='regions')return;if(quiz)return renderQuiz();if(set().learn=='langs')return renderLangs();
  const f=Match.norm(find),line=k=>{const it=itemsOf(k),n=it.filter(known).length;return`<button class="item two" data-act="openquiz" data-v="${k}"><span><b>${esc(quizName(k))}</b><small>${n?`${n} of ${it.length} known`:`${it.length} ${k.startsWith('w:')?'countries':'regions'}`}</small></span><span class="bar"><i class="g" style="width:${100*n/it.length}%"></i></span></button>`};
  const groups=CONTS.map(c=>[c,[...(c?['w:'+c]:[]),...RC.filter(r=>Geo.c.get(r)?.cont==c).sort((a,b)=>Geo.name(a).localeCompare(Geo.name(b)))].filter(k=>!f||Match.norm(quizName(k)).includes(f))]).filter(g=>g[1].length);
  draw(`${learnSeg()}<h1>Regions</h1><p>Pick a country here or on the map, and learn where its states, provinces or counties are.</p><input id="find" type="search" placeholder="Find a country" aria-label="Find a country" value="${esc(find)}"><div class="list">${f?'':line('w:all')}</div>${groups.map(([c,l])=>`<h2>${c}</h2><div class="list">${l.map(line).join('')}</div>`).join('')||'<p>No country matches that.</p>'}`);
  if(!f)for(const r of RC){const it=itemsOf(r),n=it.filter(known).length;if(n)map.fills[r]=d3.interpolateRgb(map.col.land,map.col.right)(.25+.75*n/it.length)}map.draw()}
async function openQuiz(k){const it=itemsOf(k);if(!it.length)return;quiz={k,it,mode:'find',state:'menu'};
  map.clear();try{await map.show(k.startsWith('w:')?[]:[k])}catch{quiz=null;toast('Couldn’t load that map. Try again.');return}
  if(!quiz||quiz.k!=k)return;quizFit();quizMenu()}
const quizFit=()=>map.fit(quiz.k=='w:all'?'world':quiz.k.startsWith('w:')?quiz.k.slice(2):quiz.k);
function quizMenu(){quiz.state='menu';map.hoverOn=true;map.fills={};for(const i of quiz.it){const s=regKey(i)?.s;if(s)map.fills[i]=d3.interpolateRgb(map.col.land,map.col.right)(Math.min(1,s/3))}map.marks={};map.draw();renderQuiz()}
function startQuiz(mode,ids){const it=ids||quiz.it,w=i=>{const r=regKey(i);return(r?r.s*2+(r.c/r.n):-.5)+Math.random()*3};
  Object.assign(quiz,{mode,state:'ask',q:[...it].sort((a,b)=>w(a)-w(b)),total:it.length,done:0,first:0,missed:[],res:null});quizNext()}
function quizNext(){clearTimeout(quiz.t);const last=quiz.cur;quiz.cur=quiz.q.shift();quiz.res=null;map.fills={};map.marks={};
  if(!quiz.cur){quiz.state='end';map.draw();return renderQuiz()}
  quiz.state='ask';map.hoverOn=quiz.mode=='find';map.hover=null;
  if(quiz.mode=='name'){map.fills[quiz.cur]=map.col.target;const f=Geo.get(quiz.cur),near=quiz.it.filter(i=>i!=quiz.cur&&Geo.get(i)).sort((a,b)=>{const d=i=>{const g=Geo.get(i);return Math.hypot(g.ctr[0]-f.ctr[0],g.ctr[1]-f.ctr[1])};return d(a)-d(b)});quiz.opts=shuffle([quiz.cur,...shuffle(near.slice(0,6)).slice(0,3)]);quiz.k=='w:all'?map.fit(quiz.cur):map.reveal([quiz.cur])}
  map.draw();renderQuiz()}
function quizAnswer(id,h){const right=id==quiz.cur||h?.ids.includes(quiz.cur),C=map.col,r=regKey(quiz.cur)||{s:0,c:0,n:0},firstTry=!quiz.missed.includes(quiz.cur);
  Store.put('reg',quiz.cur,{s:right?(firstTry?r.s+1:r.s):0,c:r.c+(right?1:0),n:r.n+1});bump(1,right?1:0,0);
  quiz.res={right,id};quiz.state='done';map.hoverOn=false;map.fills={[quiz.cur]:right?C.right:C.target};if(!right)map.fills[id]=C.wrong;map.marks={labels:right?[quiz.cur]:[quiz.cur,id]};
  if(right){quiz.done++;if(firstTry)quiz.first++;quiz.t=setTimeout(()=>quiz?.state=='done'&&quizNext(),850)}
  else{if(firstTry)quiz.missed.push(quiz.cur);quiz.q.splice(Math.min(quiz.q.length,3),0,quiz.cur);map.reveal([quiz.cur])}
  map.draw();renderQuiz()}
const local=id=>{const a=Geo.names[id]?.[1];return a&&Match.norm(a)!=Match.norm(Geo.name(id))?a:''};
const metasFor=id=>allCards().filter(c=>c.a?.length&&c.a.length<=6&&(id.includes('-')?c.a.includes(id):c.a.some(a=>a==id||a.startsWith(id+'-'))));
function renderQuiz(){if(tab!='regions'||!quiz)return;const q=quiz,what=q.k.startsWith('w:')?'countries':'regions';
  const back=`<div class="row"><button class="alt" data-act="quizback">${q.state=='menu'?'All countries':'Stop'}</button></div>`;
  if(q.state=='menu'){const n=q.it.filter(known).length,weak=q.it.filter(i=>regKey(i)&&!known(i));
    return draw(`<h1>${esc(quizName(q.k))}</h1><p>${n} of ${q.it.length} known. You know one after placing it right first time in two rounds.</p>
    <button class="go" data-act="quizgo" data-v="find">Find them on the map</button><button class="alt" data-act="quizgo" data-v="name">Name the highlighted one</button><button class="alt" data-act="explore">Look around with names on</button>${weak.length?`<button class="alt" data-act="quizweak">Only the ${weak.length} shaky ${weak.length==1?'one':'ones'}</button>`:''}${back}`)}
  if(q.state=='explore'){const m=q.sel?metasFor(q.sel):[];return draw(`<h1>${q.sel?esc(Geo.name(q.sel)):esc(quizName(q.k))}</h1>${q.sel&&local(q.sel)?`<p class="soft">${esc(local(q.sel))}</p>`:''}${q.sel?(m.length?`<h2>${plural(m.length,'meta')}</h2><div class="list">${m.slice(0,50).map(row).join('')}</div>`:'<p>You have no metas for this place yet.</p>'):`<p>Tap or click the map to see what you have for each place.</p>`}<button class="go" data-act="quizgo" data-v="find">Start the quiz</button>${back}`)}
  if(q.state=='end')return draw(`<h1>${q.first} of ${q.total} first time</h1>${q.missed.length?`<p>These need another round.</p><div class="chips">${q.missed.map(i=>`<button data-act="showreg" data-v="${i}">${esc(Geo.name(i))}</button>`).join('')}</div><button class="go" data-act="quizmissed">Practise the ones you missed</button>`:'<p>You placed every one without a mistake.</p>'}<button class="alt" data-act="quizgo" data-v="${q.mode}">Whole round again</button>${back.replace('Stop','Back')}`);
  const head=`<div class="head"><div class="bar"><i class="g" style="width:${100*q.done/q.total}%"></i></div><span class="tag">${q.done} of ${q.total}</span><button class="pick stop" data-act="quizback"><b>Stop</b></button></div>`,r=q.res;
  if(q.mode=='find'||r)draw(`${head}<div class="face name"><p class="soft">${r?(r.right?'Right':r.shown?'Here it is':'Not quite'):matchMedia('(pointer:coarse)').matches?'Tap it on the map':'Click on the map'}</p><h1 class="${r?(r.right?'good':'bad'):''}">${esc(Geo.name(q.cur))}</h1>${local(q.cur)?`<p class="soft">${esc(local(q.cur))}</p>`:''}</div><div class="foot dock quiz">${r&&!r.right?`<p>${r.shown?'It comes back in a moment.':`${q.mode=='find'?'You chose':'You said'} ${esc(Geo.name(r.id))}.`}</p><button class="go" data-act="quiznext">Next</button>`:''}${r?'':`<button class="alt" data-act="quizshow">Show me</button>`}${r?.right?'<p class="good">Next one coming up</p>':''}</div>`);
  else draw(`${head}<div class="foot dock quiz opts"><h2>Which one is highlighted?</h2>${q.opts.map((o,i)=>`<button class="alt" data-act="quizopt" data-v="${o}">${esc(Geo.name(o))}</button>`).join('')}</div>`)}

// ---------- cards
const row=c=>`<button class="item" data-act="edit" data-v="${esc(c.id)}"><span class="thumb">${c.i?.length?`<img data-img="${esc(c.i[0])}" alt="" loading="lazy">`:c.v?.s?esc(c.v.s.slice(0,6)):c.v?.p?'Plate':c.v?.r?'Road':'Text'}</span><span><b>${esc(answerText(c))}</b><small>${esc(c.L?c.pool&&!c.e?`${c.nm||LANGS[c.L].n}, ${plural(POOLS[c.P||c.L].length,'sign')}`:`${LANGS[c.L].n}: “${c.tr}”`:c.t||c.n||c.k)}</small></span><small>${isNew(c.id)?'New':D.prog.get(c.id).i>=21?'Known':'Learning'}</small></button>`;
const toPlace=()=>allCards().filter(c=>!placed(c)||c.q);
function renderCards(){if(tab!='cards')return;if(edit)return renderEdit();if(imp)return renderImport();
  const all=allCards(),need=toPlace(),decks=d3.rollups(all,v=>v.length,c=>c.k).sort((a,b)=>a[0].localeCompare(b[0])),f=Match.norm(find);
  const l=all.filter(c=>(!flt||(flt=='?need'?(!placed(c)||c.q):c.k==flt))&&(!f||Match.norm([c.t,c.n,c.k,LANGS[c.L]?.n,c.tr,(c.g||[]).join(' '),...(c.a||[]).map(a=>Geo.full(a))].join(' ')).includes(f)));
  const own=flt&&flt!='?need'&&all.some(c=>c.k==flt&&!c.st);
  draw(`<h1>${plural(all.length,'card')}</h1><div class="row"><button class="go" data-act="import">Import from Anki</button><button class="alt" data-act="new">New card</button></div>
  ${need.length?`<div class="box"><p><b>${plural(need.length,'card')}</b> ${need.length==1?'needs':'need'} a place on the map, or a check of the place I guessed.</p><button class="go" data-act="placeall">Place them</button></div>`:''}
  <input id="find" type="search" placeholder="Search text, notes, tags or country" aria-label="Search cards" value="${esc(find)}">
  <select id="flt" aria-label="Deck"><option value="">All decks</option>${need.length?`<option value="?need" ${flt=='?need'?'selected':''}>Needs placing (${need.length})</option>`:''}${decks.map(([d,n])=>`<option value="${esc(d)}" ${flt==d?'selected':''}>${esc(d)} (${n})</option>`).join('')}</select>
  ${own?`<button class="alt danger" data-act="deldeck">Delete this deck</button>`:''}
  <div class="list">${l.slice(0,shownRows).map(row).join('')||'<p class="soft">No cards match.</p>'}</div>${l.length>shownRows?`<button class="alt" data-act="morerows">Show more (${(l.length-shownRows).toLocaleString()} left)</button>`:''}`)}
function openEdit(id,o={}){const c=id?getCard(id):{k:'My cards',a:[],i:[],ni:[],t:'',n:''};edit={c:{...c,a:[...(c.a||[])],i:[...(c.i||[])],ni:[...(c.ni||[])]},id,isNew:!id,queue:o.queue,qi:o.qi||0,from:o.from||tab,level:c.p?'spot':c.a?.[0]?.includes('-')?'region':'country',cc:c.a?.[0]?.includes('-')?c.a[0].slice(0,2):null,blobs:new Map,q:'',multi:(c.a||[]).length>1};
  if(tab!='cards')go('cards');else{renderCards()}editMap(true);panel.scrollTop=0}
async function editMap(fit){const e=edit;if(!e)return;map.hoverOn=true;map.marks={};map.fills={};
  try{await map.show(e.level=='region'&&e.cc?[e.cc]:[])}catch{toast('Couldn’t load the regions of that country.');e.level='country';e.cc=null;return renderCards()}
  if(edit!==e)return;for(const a of e.c.a)map.fills[a]=map.col.target;map.marks={labels:e.c.a.slice(0,14),circle:e.c.p?{ll:e.c.p,km:e.c.p[2]}:null,pin:e.c.p||null};map.draw();
  if(fit)e.level=='region'&&e.cc?map.fit(e.cc):map.fit('world')}
function renderEdit(){const e=edit,c=e.c;
  const img=(l,k)=>`<div class="shots">${l.map((i,n)=>`<div><img data-img="${esc(i)}" alt=""><button data-act="rmimg" data-k="${k}" data-v="${n}" aria-label="Remove picture">×</button></div>`).join('')}</div>`;
  draw(`${e.queue?`<div class="top"><div class="bar"><i class="g" style="width:${100*e.qi/e.queue.length}%"></i></div><span>${e.qi+1} of ${e.queue.length}</span></div>`:''}<h1>${e.queue?'Where is this?':e.isNew?'New card':'Edit card'}</h1>
  ${e.queue?cardFace(c)+(c.n?`<p class="note soft">${esc(c.n.slice(0,300))}</p>`:'')+pics(c.ni):''}
  <div class="seg" role="group" aria-label="Kind of answer">${[['country','Country'],['region','Region'],['spot','Spot']].map(([v,t])=>`<button data-act="level" data-v="${v}" class="${e.level==v?'on':''}">${t}</button>`).join('')}</div>
  <p class="soft">${e.level=='spot'?'Click the spot on the map.':e.level=='region'?(e.cc?`Click the region in ${esc(Geo.name(e.cc))}.`:'Click a country to open its regions.'):'Click the country, or type its name.'}</p>
  ${e.level=='region'&&e.cc?'<button class="alt" data-act="othercc">Choose another country</button>':''}
  ${e.level=='spot'&&c.p?`<label>Counts as right within<select id="e-km">${[25,50,100,200,300,500,1000].map(k=>`<option value="${k}" ${c.p[2]==k?'selected':''}>${k} km</option>`).join('')}</select></label>`:''}
  ${e.level!='spot'?`<label class="check"><input type="checkbox" id="e-multi" ${e.multi?'checked':''}>It fits several places</label>`:''}
  ${e.queue?'':`<label>Question<textarea id="e-t" placeholder="What do you see? Leave empty if the picture says it all.">${esc(c.t)}</textarea></label>
  <label>Pictures</label>${img(c.i,'i')}<label class="drop" id="e-drop">Drop or paste a picture, or click to choose<input type="file" id="e-file" accept="image/*" multiple></label>
  <label>Shown after answering<textarea id="e-n" placeholder="How to recognise it, and what it’s easy to mix up with">${esc(c.n)}</textarea></label>${c.ni.length?img(c.ni,'ni'):''}
  ${seg('kind-e','Kind of card',[['meta','Meta'],['flag','Flag']],kindOf(c))}${kindOf(c)=='meta'?`<div><p class="soft">Topics</p><div class="chips tops">${Object.entries(TOPICS).map(([k,t])=>`<button data-act="topic-e" data-v="${k}" class="${topicsOf(c).includes(k)?'on':''}" aria-pressed="${topicsOf(c).includes(k)}">${t}</button>`).join('')}</div></div>`:''}
  <label>Deck<input id="e-k" list="decks" value="${esc(c.k)}"><datalist id="decks">${[...new Set(allCards().map(x=>x.k))].map(d=>`<option value="${esc(d)}">`).join('')}</datalist></label>`}
  ${e.isNew?'':'<button class="alt danger" data-act="delcard">Delete card</button>'}
  <div class="dock">${e.level!='spot'?`<input id="e-q" type="search" enterkeyhint="done" placeholder="Type a country or region" aria-label="Type a country or region" autocomplete="off" value="${esc(e.q)}"><div class="chips sug" id="e-s"></div>`:''}<div class="chips" id="e-a">${chips()}</div><div class="row"><button class="go" data-act="saveedit">${e.queue?'Save and next':'Save'}</button>${e.queue?'<button class="alt" data-act="skipedit">Skip</button>':''}<button class="alt" data-act="canceledit">${e.queue?'Stop':'Cancel'}</button></div></div>`);
  panel.classList.toggle('placing',!!e.queue);suggest()}
const chips=()=>{const c=edit.c;return c.p?'<span class="soft">A spot on the map</span>':!c.a.length?'<span class="soft">No place chosen yet</span>':c.a.map(a=>`<button class="on" data-act="rmans" data-v="${a}" aria-label="Remove ${esc(Geo.name(a))}">${esc(Geo.full(a))}<i aria-hidden="true">×</i></button>`).join('')+(c.a.length>1?'<button data-act="clearans">Clear all</button>':'')};
function placesLike(text,only=()=>true){const f=Match.norm(text);if(f.length<2)return[];
  const hits=[...[...Geo.c.keys()].map(i=>[i,Match.norm(Geo.name(i))]),...Object.entries(Geo.names).flatMap(([i,l])=>l.map(n=>[i,Match.norm(n)]))].filter(x=>x[1].includes(f)&&only(x[0]))
    .sort((a,b)=>(a[1].startsWith(f)?0:1)-(b[1].startsWith(f)?0:1)||a[1].length-b[1].length).map(h=>h[0]);
  // nicknames such as UK or Holland, and misspellings
  const p=Match.place(text).a.filter(only);if(p.length==1){const k=hits.indexOf(p[0]);if(k<0||Match.countries(text).includes(p[0]))hits.unshift(p[0])}
  return[...new Set(hits)]}
function suggest(){const box=$('#e-s');if(!box||!edit)return;const f=Match.norm(edit.q);const none=t=>{box.innerHTML=t;$('#e-a').hidden=!!t};if(f.length<2)return none('');
  none(placesLike(edit.q).slice(0,7).map(i=>`<button data-act="addans" data-v="${i}">${esc(Geo.full(i))}</button>`).join('')||'<span class="soft">No place with that name</span>')}
function setAns(id){const e=edit,c=e.c,reg=id.includes('-');c.p=null;if(reg!=!!c.a[0]?.includes('-'))c.a=[];c.a=c.a.includes(id)?c.a.filter(x=>x!=id):e.multi?[...c.a,id]:[id];delete c.ok;delete c.l;
  const was=e.cc,lev=e.level;if(reg){e.level='region';e.cc=id.slice(0,2)}else{e.level='country';e.cc=null}
  // swap only the chips when nothing else changed, so the page doesn't move under your thumb
  if(was==e.cc&&lev==e.level){$('#e-a').innerHTML=chips();const q=$('#e-q');if(q)q.value=e.q;suggest()}else renderEdit();editMap(was!=e.cc)}
function pickEdit(h){const e=edit;if(e.level=='spot'){e.c.a=[];delete e.c.ok;e.c.p=[+h.ll[0].toFixed(3),+h.ll[1].toFixed(3),e.c.p?.[2]||200];renderEdit();return editMap()}
  if(e.level=='region'){const r=h.ids.find(i=>i.includes('-'));if(r)return setAns(r);const cc=h.ids[0];if(!cc)return;if(!RC.includes(cc))return toast(`There is no region map for ${Geo.name(cc)}`);e.cc=cc;renderEdit();return editMap(true)}
  if(h.ids[0])setAns(h.ids[0])}
function addPics(files){for(const f of files)if(f.type.startsWith('image/')){const u=URL.createObjectURL(f);edit.blobs.set(u,f);edit.c.i.push(u)}renderEdit()}
async function saveEdit(){const e=edit,c=e.c;
  // a full name was typed but not picked from the list
  if(!placed(c)&&e.q.trim()){const p=Match.place(e.q);if(p.sure)c.a=p.a}
  if(!placed(c))return toast('Choose a place on the map first');
  if(!c.i.length&&!c.t.trim()&&!c.v)return toast('Add a picture or a question');
  if(e.saving)return;e.saving=true;
  try{for(const l of[c.i,c.ni])for(let i=0;i<l.length;i++)if(e.blobs.has(l[i])){toast('Saving the picture…');l[i]=await Store.saveImage(e.blobs.get(l[i]))}}catch(x){e.saving=false;return toast('Couldn’t save the picture: '+(x.message||'try again'))}
  const id=e.id||'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),o={...c,id,k:c.k.trim()||'My cards',q:0,e:1};if(!o.p)delete o.p;
  Store.put('card',id,o);if(edit===e)nextEdit(true)}
function nextEdit(saved){const e=edit;if(e.queue&&e.qi+1<e.queue.length)return openEdit(e.queue[e.qi+1],{queue:e.queue,qi:e.qi+1});edit=null;map.clear();map.show([]);if(saved)toast(e.queue?'All placed':'Saved');
  if(e.from=='study'&&ses){go('study')}else{map.fit('world');renderCards()}}
function removeCard(id){const c=getCard(id);if(!c)return;const used=new Set([...D.card.values()].filter(x=>x.id!=id).flatMap(x=>[...(x.i||[]),...(x.ni||[])]));for(const i of[...(c.i||[]),...(c.ni||[])])if(!used.has(i))Store.dropImage(i);if(starter.has(id))Store.put('card',id,{id,x:1,st:1});else Store.put('card',id,null);if(D.prog.has(id))Store.put('prog',id,null)}

// ---------- import
function renderImport(){if(tab!='cards')return;const m=imp;
  if(m.state=='pick')return draw(`<h1>Import from Anki</h1><p>In Anki choose File, then Export. Pick “Anki Deck Package (.apkg)” and tick “Include media”.</p>
    <label class="drop" id="i-drop"><b>Drop files here, or click to choose</b><span class="soft">.apkg, .colpkg, .txt and .csv work. You can also add plain pictures: name each file after its place, such as “Bahia, Brazil.jpg”.</span><input type="file" id="i-file" multiple accept=".apkg,.colpkg,.txt,.csv,.tsv,image/*"></label>
    ${m.err?`<p class="warn">${esc(m.err)}</p>`:''}<button class="alt" data-act="cancelimport">Cancel</button>`);
  if(m.state=='read')return draw(`<h1>Reading your cards…</h1><p>Large decks can take a minute.</p>`);
  if(m.state=='run')return draw(`<h1>Importing</h1><p id="i-p">${m.done.toLocaleString()} of ${m.total.toLocaleString()} cards</p><div class="bar"><i id="i-b" class="g" style="width:${100*m.done/m.total}%"></i></div><p class="soft">Keep this page open. If it stops, import the same file again and it carries on without making duplicates.</p><button class="alt" data-act="stopimport">Stop</button>`);
  if(m.state=='done')return draw(`<h1>${plural(m.done,'card')} imported</h1><p>${m.need?`${m.need.toLocaleString()} of them need you to place them or check my guess.`:'Every card has a place on the map.'}</p>${m.noPic?`<p class="warn">${plural(m.noPic,'picture')} couldn’t be saved${m.picErr?': '+esc(m.picErr):''}.</p>`:''}<div class="row">${m.need?'<button class="go" data-act="placeall">Place them now</button>':''}<button class="${m.need?'alt':'go'}" data-act="cancelimport">Done</button></div>`);
  const sel=m.sel(),sure=sel.filter(c=>c.a.length&&!c.q).length,guess=sel.filter(c=>c.a.length&&c.q).length,sample=m.sample.map(i=>sel[i%Math.max(1,sel.length)]).filter(Boolean);
  draw(`<h1>${plural(sel.length,'card')} found</h1><div class="bar"><i class="g" style="width:${100*sure/Math.max(1,sel.length)}%"></i><i style="width:${100*guess/Math.max(1,sel.length)}%"></i></div>
  <p><b>${sure.toLocaleString()}</b> placed on the map, <b>${guess.toLocaleString()}</b> guessed, <b>${(sel.length-sure-guess).toLocaleString()}</b> for you to place.</p>
  <button class="go" data-act="runimport" ${sel.length?'':'disabled'}>Import ${plural(sel.length,'card')}</button>
  ${m.decks.length>1?`<h2>Decks</h2><div>${m.decks.map((d,i)=>`<label class="check"><input type="checkbox" data-deck="${i}" ${d.on?'checked':''}>${esc(d.name.replaceAll('::',' › '))} (${d.n})</label>`).join('')}</div>`:''}
  <h2>What each field is</h2>${m.types.filter(t=>t.n).map(t=>`<div class="box"><b>${esc(t.type.name)} (${t.n})</b><div class="fields">${t.type.fields.map((f,k)=>`<span>${esc(f)}</span><select data-role="${t.key}" data-k="${k}" aria-label="${esc(f)}">${[['question','Question'],['answer','Place'],['note','Note'],['skip','Leave out']].map(([v,l])=>`<option value="${v}" ${t.roles[k]==v?'selected':''}>${l}</option>`).join('')}</select>`).join('')}</div></div>`).join('')}
  <h2>How they’ll look</h2>${sample.map(c=>`<div class="box"><div class="shots" data-prev="${esc(JSON.stringify(c.pi.slice(0,2)))}"></div>${c.t?`<p class="note">${esc(c.t.slice(0,240))}</p>`:c.pi.length?'':'<p class="soft">Nothing to show as a question. Check the fields above.</p>'}<p><b>${esc(answerText(c))}</b>${c.q&&c.a.length?' (guess)':''}</p></div>`).join('')}
  <button class="alt" data-act="othersample">Show three others</button><button class="alt" data-act="cancelimport">Cancel</button>`);
  panel.querySelectorAll('[data-prev]').forEach(async e=>{for(const n of JSON.parse(e.dataset.prev)){const b=await m.media(n).catch(()=>null);if(b){const i=new Image;i.src=URL.createObjectURL(b);i.alt='';e.append(i)}}})}
async function readFiles(files){if(!files.length)return;imp={state:'read'};renderImport();await new Promise(r=>setTimeout(r,40));
  try{const src=await Anki.open([...files]),types=[],notes=[];
    src.forEach((s,si)=>{for(const[k,t]of s.types){const l=s.notes.filter(n=>n.type==k);if(l.length)types.push({key:si+'/'+k,type:t,n:l.length,roles:Anki.roles(t,l)})}for(const n of s.notes)notes.push({...n,tk:si+'/'+n.type})});
    if(!notes.length)throw Error('There are no cards in this file.');
    const decks=d3.rollups(notes,v=>v.length,n=>n.deck).map(([name,n])=>({name,n,on:true})).sort((a,b)=>a.name.localeCompare(b.name));let cache=null;
    imp={state:'map',types,decks,sample:[0,1,2].map(i=>Math.floor(notes.length*(i+.5)/3)),dirty(){cache=null},
      sel(){if(cache)return cache;const on=new Set(decks.filter(d=>d.on).map(d=>d.name)),T=new Map(types.map(t=>[t.key,t]));return cache=notes.filter(n=>on.has(n.deck)&&T.has(n.tk)).map(n=>{const t=T.get(n.tk);return Anki.convert(n,t.type,t.roles)})},
      async media(n){for(const s of src){const b=await s.media(n);if(b)return b}return null}};
  }catch(e){imp={state:'pick',err:e.message||'Couldn’t read that file.'}}renderImport()}
async function runImport(){const m=imp,list=m.sel();Object.assign(m,{state:'run',done:0,total:list.length,noPic:0,need:0,stop:false});renderImport();
  const ids=new Map,save=n=>{if(!ids.has(n))ids.set(n,(async()=>{const b=await m.media(n);if(!b)throw Error('it isn’t in the file');return Store.saveImage(b)})().catch(e=>{m.noPic++;m.picErr=e.message;return null}));return ids.get(n)};
  let at=0;const work=async()=>{while(at<list.length&&!m.stop){const{pi,pni,...c}=list[at++],old=D.card.get(c.id);
      const names=[pi,pni].map(l=>l.join('|')).join('||');
      if(old&&!old.x&&old.src==names){c.i=old.i;c.ni=old.ni}else{c.i=(await Promise.all(pi.map(save))).filter(Boolean);c.ni=(await Promise.all(pni.map(save))).filter(Boolean)}
      if(c.i.length+c.ni.length==pi.length+pni.length)c.src=names;
      if(old?.y)c.y=old.y;if(old?.o)c.o=old.o;if(old?.e){c.l=old.l;c.a=old.a;c.p=old.p;c.q=0;c.e=1}
      if(!c.l)delete c.l;if(!c.t)delete c.t;if(!c.n)delete c.n;if(!c.q)delete c.q;if(!c.g?.length)delete c.g;if(!c.p)delete c.p;if(!c.a.length||c.q)if(!c.p)m.need++;
      Store.put('card',c.id,c);m.done++;const p=$('#i-p');if(p){p.textContent=`${m.done.toLocaleString()} of ${m.total.toLocaleString()} cards`;$('#i-b').style.width=100*m.done/m.total+'%'}if(m.done%25==0)await new Promise(r=>setTimeout(r))}};
  await Promise.all(d3.range(4).map(work));try{await Store.idle()}catch{}
  m.state='done';ses=null;if(imp===m)renderImport()}

// ---------- stats
function renderStats(){if(tab!='stats')return;const cards=allCards(),by=new Map(cards.map(c=>[c.id,c])),acc=new Map,mix=new Map;
  for(const[id,p]of D.prog){const c=by.get(id);if(!c?.a?.length||!p.n)continue;for(const a of countriesOf(c).slice(0,6)){const x=acc.get(a)||[0,0];x[0]+=p.c;x[1]+=p.n;acc.set(a,x)}
    for(const[w,n]of Object.entries(p.m||{})){const t=c.a.length<=3?c.a[0]:null;if(!t)continue;const k=[t,w].sort().join('|'),x=mix.get(k)||{n:0,t,w};x.n+=n;mix.set(k,x)}}
  map.clear();map.show([]);const scale=d3.scaleLinear().domain([.4,.7,1]).range([map.col.wrong,map.col.target,map.col.right]).clamp(true).interpolate(d3.interpolateRgb);for(const[a,[c,n]]of acc)map.fills[a]=scale(c/n);map.draw();
  const T=today();let streak=0;for(let d=dayLog().n?T:T-1;dayLog(d).n;d--)streak++;
  const l=dayLog(),week=d3.range(7).map(i=>cards.filter(c=>{const p=D.prog.get(c.id);return p?.i&&(i?p.d==T+i:p.d<=T)}).length),mx=Math.max(1,...week);
  const pairs=[...mix.values()].sort((a,b)=>b.n-a.n).slice(0,8),weak=[...acc].filter(([,v])=>v[1]>=2&&v[0]/v[1]<.8).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]).slice(0,8);
  draw(`<h1>Stats</h1><div class="nums"><div><b>${l.n}</b>answers today</div><div><b>${l.n?Math.round(100*l.c/l.n)+'%':'–'}</b>right today</div><div><b>${streak}</b>${streak==1?'day':'days'} in a row</div></div>
  <h2>Coming up</h2><div class="week">${week.map((n,i)=>`<div>${n}<i style="height:${Math.round(66*n/mx)}px"></i>${i?new Date(Date.now()+i*864e5).toLocaleDateString('en',{weekday:'short'}):'Today'}</div>`).join('')}</div>
  <h2>What you mix up</h2>${pairs.length?`<div class="list">${pairs.map(p=>`<div class="item two" style="grid-template-columns:minmax(0,1fr) auto"><span><b>${esc(Geo.name(p.t))} and ${esc(Geo.name(p.w))}</b><small>${plural(p.n,'time')}</small></span><button class="alt" data-act="pair" data-v="${p.t}|${p.w}">Practise</button></div>`).join('')}</div>`:'<p class="soft">Wrong clicks show up here, so you can practise the two places together.</p>'}
  ${weak.length?`<h2>Weakest places</h2><div class="list">${weak.map(([a,[c,n]])=>`<button class="item two" data-act="place" data-v="${a}"><span><b>${esc(Geo.name(a))}</b><small>${c} of ${n} right</small></span><span class="bar"><i class="g" style="width:${100*c/n}%"></i></span></button>`).join('')}</div>`:''}
  <p class="soft">${acc.size?'On the map, green is what you know and red is what you miss. Click a country to practise it.':'Answer some cards and the map fills in: green for what you know, red for what you miss.'}</p>`)}
function practisePlaces(ids,title){const l=allCards().filter(c=>placed(c)&&c.a?.some(a=>ids.some(i=>a==i||a.startsWith(i+'-')||i.startsWith(a+'-')))).map(c=>c.id);if(!l.length)return toast('You have no metas for that place');tab='study';location.hash='study';nav();startStudy({ids:l,title})}

// ---------- settings
// signing in, and moving everything as one file; below the settings, in the same box
let accNote='';
function drawAccount(){const d=$('#acc');if(!d)return;const inn=Store.mode=='db',n=Store.pending,out=Store.state=='out';
  const form=`<form id="a-form" class="card"><h2>${out?'Sign in again':'Sync your devices'}</h2><p class="soft">${out?'Your answers are kept in this browser until you do.':'Sign in to use the same cards and progress on your phone and computer. Without it, they stay in this browser only.'}</p><label>Email<input id="a-mail" type="email" autocomplete="username" required></label><label>Password<input id="a-pass" type="password" autocomplete="current-password" minlength="8" required></label><p class="err" role="alert"></p><div class="row"><button class="go" value="in">Sign in</button>${out?'':'<button class="alt" value="new">Create account</button>'}</div></form>`;
  d.innerHTML=(inn&&!out?`<p class="soft">Signed in. ${n?`${plural(n,'change')} waiting to be sent.`:'Everything is synced.'}</p>`:Store.account?form:'<p class="soft">Your cards and progress are saved in this browser only.</p>')+
    `<h2>Your data</h2><p class="soft">One file with all your cards, pictures and progress.</p><div class="row"><button class="alt" data-a="backup">Save to a file</button><button class="alt" data-a="restore">Load from a file</button><input id="a-file" type="file" accept=".json,application/json" hidden></div><p id="a-note" role="status">${esc(accNote)}</p>${inn?'<button class="plain danger" data-a="leave">Sign out</button>':''}`}
// closing the box saves what it shows, so it has to show settings that just came in
const showSet=()=>{const s=set();for(const[i,k]of[['#s-max','maxDay'],['#s-new','perDay']])$(i).value=s[k];for(const[i,k]of[['#s-confirm','confirm'],['#s-all','all'],['#s-starter','starter']])$(i).checked=s[k]};
const accSay=t=>{accNote=t;const e=$('#a-note');if(e)e.textContent=t};
$('#set').addEventListener('submit',async e=>{if(e.target.id!='a-form')return;e.preventDefault();const err=$('#a-form .err'),bs=[...e.target.querySelectorAll('button')];err.textContent='';bs.forEach(b=>b.disabled=true);
  try{await Store.enter(e.submitter?.value=='new',$('#a-mail').value.trim(),$('#a-pass').value);accNote='';ses=null;showSet();drawAccount();render()}
  catch(x){err.textContent=/invalid login/i.test(x.message)?'That email and password don’t match.':/signups? not allowed|disabled/i.test(x.message)?'New accounts are closed.':/failed to fetch|no answer|load failed/i.test(x.message)?'No connection. Try again.':x.message;bs.forEach(b=>b.disabled=false)}});
$('#set').addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a=='restore')$('#a-file').click();
  else if(a=='backup'){accSay('Collecting your cards…');try{const f=await Store.backup(),l=document.createElement('a');l.href=URL.createObjectURL(f);l.download=`meta-map ${new Date().toLocaleDateString('sv')}.json`;l.click();setTimeout(()=>URL.revokeObjectURL(l.href),60000);accSay('Saved. Look among your downloads.')}catch(x){accSay('Couldn’t save the file: '+x.message)}}
  else if(a=='leave'&&really({dataset:{act:'leave'},set textContent(t){b.textContent=t}},Store.pending?`${plural(Store.pending,'change')} not sent yet will be lost. Tap again to sign out`:'Tap again to sign out'))Store.leave()});
$('#set').addEventListener('change',async e=>{const f=e.target.id=='a-file'&&e.target.files[0];if(!f)return;accSay('Reading the file…');
  try{const r=await Store.restore(f,(n,m)=>accSay(`Loading picture ${n} of ${m}…`));ses=null;edit=null;accSay(`Loaded ${plural(D.card.size,'card')} and ${plural(r.pics,'picture')}.`);showSet();render()}catch(x){accSay(x.message)}e.target.value=''});
function openSettings(){accNote='';const s=set(),d=$('#set');d.innerHTML=`<form method="dialog"><h2>Settings</h2><label>Cards a day, at most<input id="s-max" type="number" min="1" max="999" value="${s.maxDay}"></label><label>New cards among them, at most<input id="s-new" type="number" min="0" max="500" value="${s.perDay}"></label>
  <label class="check"><input type="checkbox" id="s-confirm" ${s.confirm?'checked':''}>Ask me to confirm each click</label><label class="check"><input type="checkbox" id="s-all" ${s.all?'checked':''}>When a meta fits several places, make me find all of them</label><label class="check"><input type="checkbox" id="s-starter" ${s.starter?'checked':''}>Include the starter deck (${starter.size} cards)</label>
<button class="go">Done</button></form><hr><div id="acc"></div>`;drawAccount();
  d.onclose=()=>{const old=set();saveSet({perDay:Math.max(0,+$('#s-new').value||0),maxDay:Math.max(1,+$('#s-max').value||40),confirm:$('#s-confirm').checked,all:$('#s-all').checked,starter:$('#s-starter').checked});const n=set();if((n.starter!=old.starter||n.perDay!=old.perDay||n.maxDay!=old.maxDay)&&!ses?.special&&ses?.state!='done')ses=null;render()};d.showModal()}

// ---------- wiring
const go=t=>{if(location.hash.slice(1)==t)show(t);else location.hash=t};
const nav=()=>document.querySelectorAll('#nav a').forEach(a=>a.hash.slice(1)==tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
function show(t){if(!['study','regions','cards','stats'].includes(t))t='study';if(t!='cards'&&edit)edit=null;if(tab=='regions'&&t!='regions'&&quiz){clearTimeout(quiz.t);quiz=null}
  if(t!=tab){find='';shownRows=60}tab=t;nav();if(!ready)return;
  if(t=='study'&&ses?.filter)ses=null;if(ses?.cmp)delete ses.cmp;if(t!='regions'){lcmp=null;lpick=[]}
  if(t=='study'){if(ses?.cur){const id=ses.cur;if(ses.state!='done')ses.q.unshift(id);ses.state='back';return nextCard()}if(ses&&!ses.n)ses=null;}
  else if(t!='cards'||!edit){map.clear();map.hoverOn=true;map.show([]);map.fit('world')}
  render();panel.scrollTop=0}
function render(){nav();if(!ready)return;if(tab=='study'){if(!ses)startStudy();else renderStudy()}else if(tab=='regions')renderRegions();else if(tab=='cards')renderCards();else renderStats()}
map.assist=()=>ready&&(tab=='study'&&ses?.state=='ask'&&!typeOnly(getCard(ses.cur))||tab=='cards'&&!!edit||tab=='regions'&&quiz?.state=='ask'&&quiz.mode=='find');map.onAssist=()=>toast('Zoomed in. Tap again to choose.');
map.onPick=h=>{if(!ready)return;if(tab!='study'||!typeOnly(getCard(ses?.cur)))map.touched=true;
  if(tab=='study'&&ses?.cur)pickStudy(h);
  else if(tab=='regions'){if(!quiz){const c=h.ids[0];if(c)RC.includes(c)?openQuiz(c):toast(`There is no region map for ${Geo.name(c)}`)}
    else if(quiz.state=='ask'&&quiz.mode=='find'){const l=h.ids.filter(i=>quiz.it.includes(i));if(l.length)quizAnswer(l[0],{ids:l})}
    else if(quiz.state=='done')quizNext();
    else if(quiz.state=='explore'){const i=h.ids.find(x=>quiz.it.includes(x));if(i){quiz.sel=i;map.fills={[i]:map.col.target};map.draw();renderQuiz()}}}
  else if(tab=='cards'&&edit)pickEdit(h);
  else if(tab=='stats'&&h.ids[0])practisePlaces([h.ids[0]],Geo.name(h.ids[0]))};
let sure=0;const really=(b,t)=>{if(sure==b.dataset.act)return sure=0,true;sure=b.dataset.act;b.textContent=t;setTimeout(()=>sure=0,4000);return false};
// while choosing, keep the list open; the session starts again when you're done
const refilter=()=>{ses={q:[],total:0,done:0,practice:false,again:new Set,missed:[],right:0,n:0,cur:ses?.cur||'-',filter:true,state:'filter',ccs:[]};renderStudy()};
const acts={
  next:nextCard,skip(){ses.state='skip';nextCard()},retry(){ses.q.unshift(ses.cur);nextCard()},check(){if(ses.pick.length)judge(ses.pick)},giveup(){judge([])},unpick(v){ses.pick=ses.pick.filter(p=>p.id!=v);renderStudy();$('#g-q')?.focus()},undo,regrade:v=>regrade(v),editcur(){openEdit(ses.cur,{from:'study'})},
  missed(){startStudy({ids:ses.missed,title:'The ones you missed'})},endspecial(){ses=null;render()},mode(v){saveSet({mode:v});refilter()},
  more(){startStudy({extra:'new'})},moredue(){startStudy({extra:'due'})},
  filter(){ses.filter=true;renderStudy();panel.scrollTop=0},filterdone(){ses=null;render()},'level-f'(v){saveSet({level:v});refilter()},'kind-f'(v){saveSet({kind:v,...(v=='flag'?{topic:''}:{})});refilter()},'topic-f'(v){const s=set(),old=topicsIn(s),ts=!v?[]:old.includes(v)?old.filter(t=>t!=v):[...old,v];saveSet({topic:ts.join(','),...(ts.includes('lang')?{}:{lgrp:''}),...(ts.length&&s.kind=='flag'?{kind:'meta'}:{})});const t=panel.scrollTop;refilter();panel.scrollTop=t},'topic-e'(v){const l=topicsOf(edit.c);edit.c.o=l.includes(v)?l.filter(x=>x!=v):[...l,v];const t=panel.scrollTop;renderEdit();panel.scrollTop=t},
  compare(v){ses.cmp=v.split('|');renderStudy();panel.scrollTop=0},cmpback(){if(tab=='regions'){lcmp=null;renderRegions();panel.scrollTop=lscroll;return}delete ses.cmp;renderStudy();map.size()},cmpgo(){if(tab=='regions')return practiseLangs(lcmp,lcmp.length>2?`${lcmp.length} languages`:lcmp.map(k=>LANGS[k].n).join(' and '));const[a,b]=ses.cmp,reg=levelOf(getCard(ses.cur));const l=allCards().filter(c=>[a,b].includes(c.L)&&levelOf(c)==reg&&!c.p).map(c=>c.id);startStudy({ids:l,title:`${LANGS[a].n} and ${LANGS[b].n}`})},'kind-e'(v){edit.c.y=v;const t=panel.scrollTop;renderEdit();panel.scrollTop=t},guess,
  enlarge(v,b){const i=b.querySelector('img');if(i?.src){$('#big img').src=i.src;$('#big').showModal()}},
  learn(v){saveSet({learn:v});find='';lcmp=null;lpick=[];map.clear();map.fit('world');renderRegions();panel.scrollTop=0},lclear(){lpick=[];showPicks()},lcompare(){lcmp=[...lpick];lscroll=panel.scrollTop;renderRegions();panel.scrollTop=0},lgroup(v){const[l,t]=v.split('|');practiseLangs(l.split(' '),t)},lall(v){lcmp=v.split(' ');lscroll=panel.scrollTop;renderRegions();panel.scrollTop=0},
  lpick(v){if(lpick.includes(v))lpick=lpick.filter(x=>x!=v);else if(lpick.length>=MOST)return toast(`You can compare ${MOST} at once`);else lpick.push(v);showPicks()},
  openquiz:openQuiz,quizback(){clearTimeout(quiz.t);if(quiz.state=='menu'){quiz=null;map.clear();map.show([]);map.fit('world');renderRegions()}else{quizFit();quizMenu()}},quizgo(v){quizFit();startQuiz(v)},quizweak(){startQuiz('find',quiz.it.filter(i=>regKey(i)&&!known(i)))},quizmissed(){startQuiz(quiz.mode,quiz.missed)},quiznext:quizNext,quizopt:v=>quizAnswer(v),
  quizshow(){const c=quiz.cur;if(!quiz.missed.includes(c))quiz.missed.push(c);const r=regKey(c)||{c:0,n:0};Store.put('reg',c,{s:0,c:r.c,n:r.n+1});quiz.q.splice(Math.min(3,quiz.q.length),0,c);quiz.res={shown:true};map.fills={[c]:map.col.target};map.marks={labels:[c]};map.reveal([c]);map.draw();quiz.state='done';renderQuiz()},
  explore(){quiz.state='explore';quiz.sel=null;map.fills={};map.marks={allLabels:true};map.hoverOn=true;map.draw();renderQuiz()},showreg(v){map.fills={[v]:map.col.target};map.marks={labels:[v]};map.reveal([v]);map.draw()},
  import(){imp={state:'pick'};renderCards()},cancelimport(){imp=null;renderCards()},stopimport(){imp.stop=true},runimport:runImport,othersample(){const n=imp.sel().length;imp.sample=d3.range(3).map(()=>Math.floor(Math.random()*n));renderImport()},
  new(){openEdit(null)},edit:v=>openEdit(v,{from:tab}),placeall(){imp=null;let n=0;for(const c of toPlace())if(!placed(c)&&c.n){const p=Match.place(c.n,c.k+' '+(c.g||[]).join(' '));if(p.a.length){Store.put('card',c.id,{...c,a:p.a,...(p.l?{l:p.l}:{}),q:p.sure?0:1,t:c.t?Match.hide(c.t,p.a):c.t});if(p.sure)n++}}if(n)toast(`Placed ${plural(n,'card')} from the notes`);const q=toPlace().map(c=>c.id);if(q.length)openEdit(q[0],{queue:q});else renderCards()},morerows(){shownRows+=100;renderCards()},
  level(v){const e=edit;e.level=v;if(v=='region'&&!e.cc&&e.c.a[0]&&RC.includes(e.c.a[0].slice(0,2)))e.cc=e.c.a[0].slice(0,2);if(v=='country'&&e.c.a[0]?.includes('-')){e.c.a=[...new Set(e.c.a.map(a=>a.slice(0,2)))];e.cc=null;delete e.c.ok}renderEdit();editMap(true)},othercc(){edit.cc=null;edit.c.a=[];renderEdit();editMap(true)},
  rmans(v){const c=edit.c;if(!c.a.includes(v))return;c.a=c.a.filter(x=>x!=v);delete c.ok;delete c.l;$('#e-a').innerHTML=chips();editMap()},clearans(){edit.c.a=[];delete edit.c.ok;delete edit.c.l;$('#e-a').innerHTML=chips();editMap()},addans(v){edit.q='';if(edit.c.a.includes(v)){$('#e-q').value='';return suggest()}setAns(v);if(!v.includes('-'))map.reveal([v])},rmimg(v,b){edit.c[b.dataset.k].splice(+v,1);renderEdit()},saveedit:saveEdit,skipedit:()=>nextEdit(),canceledit(){edit.queue=null;nextEdit()},
  delcard(v,b){if(really(b,'Click again to delete it')){removeCard(edit.id);if(edit.from=='study'&&ses){ses.q=ses.q.filter(i=>i!=edit.id);if(ses.cur==edit.id)ses.cur=null;if(!ses.cur&&ses.q.length)ses.cur=ses.q.shift(),ses.state='load'}nextEdit()}},
  deldeck(v,b){const l=allCards().filter(c=>c.k==flt&&!c.st);if(really(b,`Click again to delete ${plural(l.length,'card')}`)){for(const c of l)removeCard(c.id);flt='';ses=null;renderCards()}},
  pair(v){const[a,b]=v.split('|');practisePlaces([a,b],`${Geo.name(a)} and ${Geo.name(b)}`)},place(v){practisePlaces([v],Geo.name(v))}};
// while typing, the box moves up under the picture so the keyboard can't cover it
panel.addEventListener('focusin',e=>{if(e.target.id=='g-q')document.body.classList.add('typing')});
panel.addEventListener('focusout',e=>{if(e.target.id=='g-q')document.body.classList.remove('typing')});
// a tap must not take focus from the box, because the layout would then move under the finger before the tap counts
for(const el of[panel,$('#map')])el.addEventListener('mousedown',e=>{if(document.body.classList.contains('typing')&&e.target.id!='g-q')e.preventDefault()});
addEventListener('error',e=>note('error '+e.message+' '+(e.filename||'').split('/').pop()+':'+e.lineno));addEventListener('unhandledrejection',e=>note('rejected '+(e.reason?.message||e.reason)));
panel.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)acts[b.dataset.act]?.(b.dataset.v,b)});
let ft;panel.addEventListener('input',e=>{const t=e.target,i=t.id;
  if(i=='find'){find=t.value;clearTimeout(ft);ft=setTimeout(()=>{const p=t.selectionStart;render();const n=$('#find');n?.focus();n?.setSelectionRange(p,p)},180)}
  else if(i=='g-q')guessList();else if(i=='e-q'){edit.q=t.value;suggest()}else if(i=='e-t')edit.c.t=t.value;else if(i=='e-n')edit.c.n=t.value;else if(i=='e-k')edit.c.k=t.value});
panel.addEventListener('change',e=>{const t=e.target,i=t.id;
  if(i=='f-deck'||i=='f-area'||i=='f-lgrp'){saveSet({[i.slice(2)]:t.value});const y=panel.scrollTop;refilter();panel.scrollTop=y}
  else if(i=='l-show'){lshow=t.value;renderRegions();panel.scrollTop=0}else if(i=='flt'){flt=t.value;shownRows=60;renderCards()}else if(i=='e-km'){edit.c.p[2]=+t.value;editMap()}
  else if(i=='e-multi'){edit.multi=t.checked;if(!t.checked&&edit.c.a.length>1){edit.c.a=edit.c.a.slice(-1);$('#e-a').innerHTML=chips();editMap()}}
  else if(i=='e-file')addPics([...t.files]);else if(i=='i-file')readFiles([...t.files]);
  else if(t.dataset.deck){imp.decks[t.dataset.deck].on=t.checked;imp.dirty();renderImport()}
  else if(t.dataset.role){const T=imp.types.find(x=>x.key==t.dataset.role);if(t.value=='answer')T.roles=T.roles.map(r=>r=='answer'?'note':r);T.roles[t.dataset.k]=t.value;imp.dirty();renderImport()}});
panel.addEventListener('keydown',e=>{if(e.target.id=='g-q'&&e.key=='Enter'){e.preventDefault();const l=guessList();if(l.length)guess(l[0]);return}
  if(e.target.id=='e-q'&&e.key=='Enter'){e.preventDefault();$('#e-s button')?.click()}});
for(const ev of['dragover','dragleave','drop'])document.addEventListener(ev,e=>{e.preventDefault();$('.drop')?.classList.toggle('over',ev=='dragover');if(ev=='drop'){const f=[...e.dataTransfer.files];if(!f.length||!ready)return;if(edit&&!edit.queue)addPics(f);else if(!edit&&imp?.state!='run'){tab='cards';location.hash='cards';nav();readFiles(f)}}});
document.addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])];if(f.length&&edit&&!edit.queue){e.preventDefault();addPics(f)}});
document.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select,dialog,button,a'))return;
  if(e.key==' '||e.key=='Enter'){const b=panel.querySelector('[data-act=next],[data-act=quiznext],[data-act=check]:not(:disabled)');if(b){e.preventDefault();b.click()}}
  else if(/^[1-4]$/.test(e.key))panel.querySelectorAll('[data-act=quizopt],[data-act=regrade]')[e.key-1]?.click()});
$('#big').addEventListener('click',()=>$('#big').close());$('#gear').addEventListener('click',()=>ready&&openSettings());
$('#zin').addEventListener('click',()=>map.by(1.8));$('#zout').addEventListener('click',()=>map.by(1/1.8));$('#zfit').addEventListener('click',()=>map.fit(map.view));
addEventListener('hashchange',()=>show(location.hash.slice(1)));

// changes arriving from another device refresh lists, never a card that is being answered or edited
let first=true;Store.on(()=>{if(first&&Store.mode!='wait'){first=false;boot2()}else if(ready&&Store.error)toast(Store.error);if($('#set').open&&!$('#a-form'))drawAccount()});
// new versions are fetched in the background and used from the next start
if('serviceWorker'in navigator&&(location.protocol=='https:'||location.search=='?sw'))navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})).catch(()=>{});
let mapOK=false;// cards imported before regions were recognised better: move regional flags from the whole country to their region.
// Anything placed or edited by hand is left alone.
function repair(){const v=D.meta.get('fix')?.v||0;if(v<1)repairFlags();if(v<2&&D.card.size)repairShared();if(v<4&&D.card.size)repairAnswers()}
function repairFlags(){let n=0;const uk={'gb-eng':'England','gb-sct':'Scotland','gb-wls':'Wales','gb-nir':'Northern Ireland'};
  for(const c of[...D.card.values()]){if(c.x||c.e||c.st||!(c.g||[]).includes('geoflags::region')||!c.a?.length)continue;let p=null;
    if(!c.a[0].includes('-')){p=Match.place(uk[c.t]||(c.n||'').split('\n')[0],(c.g||[]).join(' , ').replace(/[_:]+/g,' '));if(!p.a[0]?.includes('-'))continue}
    else if(c.a.length>1&&!c.l){const l=[...c.a].sort((a,b)=>b.length-a.length)[0];if(c.a.every(a=>l.startsWith(a)))p={a:[l]}}
    else if(c.t=='Q5971'&&c.a[0]!='RU-altai-republic')p={a:['RU-altai-republic']};
    if(p){n++;Store.put('card',c.id,{...c,a:p.a,q:0,...(p.l?{l:p.l}:{})})}}
  Store.put('meta','fix',{v:1});if(n)setTimeout(()=>toast(`Moved ${plural(n,'regional flag')} to the right region`),600)}
// Cards whose clue is the same in more than one country, by their own note or plainly so (rua, rue), but that came with one answer.
// Similar clues that the picture does tell apart are not here. A card whose answer was changed by hand is left alone.
const SHARED={a167z3wu1048myq:'SK CZ',a7roe8f12hti6t:'CZ SK',ai9hv6o1wjf79k:'CZ SK',a5ouwd8u9vh64:'ES FR',a8fb7ew1y9lpqo:'FR ES',ahbfm6m1epgxxe:'FR ES',a1xw8nsv15m8u85:'FR BE CH LU',a1jo8asi1eyvfou:'FR BE CH LU',
  a17yxr7v1tbk8i1:'PT BR',av7w3i31qz6dx5:'PT BR',a10i3ll813ep4f0:'TH LA',a1ezwz9viawaup:'TH LA',a6lk9drx6j479:'RU KZ',am75p8ypngg66:'RU KZ',afak77l1gmjvnf:'ZA NA',a3bx8jm1q954zy:'KE NA',a11o7qbscj7ec0:'ES AD BE GI',a17bexn7umjcq9:'ES AD'};
function repairShared(){const done=[];for(const[id,l]of Object.entries(SHARED)){const c=D.card.get(id),a=l.split(' ');if(!c||c.a?.length!=1||c.a[0]!=a[0])continue;const{ok,...rest}=c;Store.put('card',id,{...rest,a});done.push(id.slice(0,8));
    // what was counted as a mix-up was right all along
    const p=D.prog.get(id);if(p?.m&&a.some(x=>p.m[x])){const m={...p.m};for(const x of a)delete m[x];Store.put('prog',id,{...p,m})}}
  Store.put('meta','fix',{v:2});step('shared answers '+done.length)}
// Pictures with the answer written in them: the part of the picture to ask with (left, top, right, bottom; 0 to 1).
// The whole picture moves to the answer side when it compares countries or shows the clue up close (full).
// split: another country in the same picture gets a card of its own. Turkey, New Zealand, Poland and Romania already have one.
const CUTS={aydprep12330xn:{at:[0,0,.436,.81],full:1,split:{id:'a-split-hu-bollard',at:[.442,0,1,.79],a:['HU'],o:['boll'],n:'Hungary - Bollard\nHungarian bollards look like Croatian ones, but the black part with the reflector sits further from the top.'}},
  a1sysqk71ac25jx:{at:[0,0,.404,.92],full:1},a9di83t9e8tib:{at:[.004,.005,.263,.81],full:1},a1p4zi8hk887yj:{at:[.032,.05,.615,.95],full:1},a1ngt6ketfmjjm:{at:[0,.51,1,1],full:1},a1mw4gsx12f7wi3:{at:[0,.02,1,1]},aljetjc19lxdn4:{at:[0,.055,1,1]},
  // number plates: ask with the blurred one, as in the game. Without the letters a yellow plate also fits Luxembourg, and Colombia needs a hint
  a19kq8r7hho0tt:{at:[.503,0,.996,1],full:1},a1nt90grgx2061:{at:[.503,0,1,.98],full:1},a1yfinhq1chleaq:{at:[0,.505,.994,1],full:1,also:'LU'},aa00j073blra5:{at:[.503,0,1,1],full:1},aw1gz5bqqteb9:{at:[.503,0,1,.985],full:1},az6pz53f7bm5:{at:[0,.505,1,1],full:1},
  a14bnh21b9wlv7:{at:[.503,0,1,1],full:1,hint:'South America'},a1ot10ty36esqy:{at:[.503,0,1,1],full:1,hint:'South America'}};
async function cut(im,[l,t,r,b]){const W=im.naturalWidth,H=im.naturalHeight,c=document.createElement('canvas');c.width=Math.round((r-l)*W);c.height=Math.round((b-t)*H);c.getContext('2d').drawImage(im,l*W,t*H,c.width,c.height,0,0,c.width,c.height);return Store.saveImage(await new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(Error('no crop')),'image/png')))}
async function repairAnswers(){let left=0;for(const[id,k]of Object.entries(CUTS)){const c=D.card.get(id);if(!c||c.x||c.i?.length!=1||c.cut)continue;
    try{const u=await Store.imageURL(c.i[0]);if(!u)throw Error('no picture');const im=new Image;im.src=u;await im.decode();const pic=await cut(im,k.at),sp=k.split,more=sp&&!D.card.has(sp.id)?await cut(im,sp.at):null,now=D.card.get(id);if(!now||now.i?.[0]!=c.i[0])continue;
      Store.put('card',id,{...now,i:[pic],ni:[...(now.ni||[]),...(k.full?c.i:[])],cut:1,...(k.hint&&!now.t?{t:k.hint}:{}),...(k.also&&now.a?.length==1?{a:[...now.a,k.also]}:{})});if(more)Store.put('card',sp.id,{id:sp.id,k:now.k,t:'',n:sp.n,a:sp.a,o:sp.o,i:[more],ni:c.i,cut:1});step('cut '+id.slice(0,8));
      if(tab=='study'&&ses?.state=='ask'&&ses.cur==id&&!panel.querySelector('input')?.value)renderStudy()}catch(e){left++;step('not cut '+id.slice(0,8)+' '+e.message)}}
  if(!left)Store.put('meta','fix',{v:4})}
const boot2=()=>{if(!mapOK||first||ready)return;ready=true;boxStart();repair();show(location.hash.slice(1)||'study')};
tab=location.hash.slice(1)||'study';nav();Store.init();
setTimeout(()=>{if(Store.mode=='wait'){draw(`<h1>Meta map</h1><p>Your saved cards are taking a while to load. This page starts as soon as they arrive.</p>`)}},10000);
Promise.all([fetch('world.json').then(r=>r.json()),fetch('region-names.json').then(r=>r.json())]).then(([w,n])=>{Geo.load(w,Geo.c);Geo.names=n;RC=[...new Set(Object.keys(n).map(k=>k.slice(0,2)))].filter(c=>COVERED.includes(c)&&Geo.c.has(c));Match.build();mapOK=true;map.fit('world',0);
  if(first)draw('<h1>Meta map</h1><p>Loading your cards…</p>');boot2()}).catch(e=>{console.error(e);draw('<h1>The map didn’t load</h1><p>Check your connection and reload the page.</p>')});
document.fonts?.ready.then(()=>map.draw());
}
