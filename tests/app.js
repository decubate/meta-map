// The whole app in a browser against a local database: npx supabase start, tools/build.sh, node tests/app.js
// LIVE=<site address> tests that site instead; it leaves two accounts behind there, to be deleted afterwards.
const{chromium,devices}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),{execSync}=require('child_process');
const LIVE=process.env.LIVE,env=LIVE?{}:JSON.parse(execSync('npx -y supabase@2 status -o json 2>/dev/null',{cwd:path.join(__dirname,'..')}).toString().match(/\{[\s\S]*\}/)[0]),KEY=env.PUBLISHABLE_KEY||env.ANON_KEY,dist=path.join(__dirname,'../dist');
const TYPE={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0].replace(/^\/meta-map/,'').replace(/\/$/,'/index.html');if(u=='/config.js'){r.writeHead(200,{'content-type':'text/javascript'});return r.end(`const CONFIG=${JSON.stringify({url:env.API_URL,key:KEY})}`)}
  fs.readFile(path.join(dist,u),(e,b)=>{r.writeHead(e?404:200,{'content-type':TYPE[path.extname(u)]||'x/y'});r.end(b)})}).listen(0);
let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',m)};
(async()=>{const home=LIVE||`http://localhost:${srv.address().port}/meta-map/?sw`,b=await chromium.launch(),mail=`t${Date.now()}@${process.env.MAIL||'example.com'}`;
const device=async()=>{const c=await b.newContext({...devices['Pixel 7'],colorScheme:'dark',acceptDownloads:true}),p=await c.newPage();p.on('pageerror',e=>ok(0,'page error '+e.message));await p.goto(home);await p.waitForSelector('.ask-dock,.foot,h1');await p.waitForFunction(()=>Store.mode!='wait'&&document.querySelector('#panel button'));return p};
const png=fs.readFileSync(path.join(dist,'icon-192.png')).toString('base64');
const file=process.argv[2]||(()=>{const f='/tmp/meta-map-test.json';fs.writeFileSync(f,JSON.stringify({app:'meta-map',v:1,rows:{card:{own1:{id:'own1',t:'Test meta',a:['PE'],i:['pic1'],k:'Mine',y:'meta',n:'Peru'}},prog:{own1:{i:3,e:2.5,n:2,c:2,l:0}},reg:{},meta:{settings:{starter:true,perDay:7,maxDay:33}}},pics:{pic1:'data:image/png;base64,'+png}}));return f})();
const want=JSON.parse(fs.readFileSync(file)),nCards=Object.keys(want.rows.card).length,nPics=Object.keys(want.pics).length,pic=Object.keys(want.pics)[0];
const sign=async(p,make,m=mail)=>{await p.tap('#gear');await p.fill('#a-mail',m);await p.fill('#a-pass','secret-word-1');await p.tap(`#a-form [value=${make?'new':'in'}]`)};
const synced=p=>p.waitForFunction(()=>Store.mode=='db'&&!Store.pending&&Store.state=='ok',null,{timeout:60000});
// phone: move in, sign up
const A=await device();await A.tap('#gear');await A.setInputFiles('#a-file',file);await A.waitForFunction(()=>/^Loaded/.test(document.querySelector('#a-note').textContent),null,{timeout:60000});
ok((await A.evaluate(()=>Store.data.card.size))==nCards,`file loaded: ${await A.textContent('#a-note')}`);await A.screenshot({path:'/tmp/meta-map-settings.png'});await A.tap('#set .go');
ok(await A.evaluate(()=>Store.data.meta.get('settings').maxDay)==want.rows.meta.settings.maxDay,'settings from the file survive closing the box');
await A.reload();await A.waitForFunction(()=>Store.mode!='wait');ok((await A.evaluate(()=>Store.data.card.size))==nCards,'still there after a reload, without an account');
await sign(A,1);await synced(A);ok(1,'account made, everything sent');await A.tap('#set .go');
await A.touchscreen.tap(200,30+await A.evaluate(()=>document.querySelector('#panel').getBoundingClientRect().top));ok(/tap [A-Z]\S* \d+,\d+/.test(await A.evaluate(()=>localStorage.getItem('metamap-box'))),'a tap beside the buttons is recorded with its place');
// computer: sign in, gets everything
const B=await device();await sign(B,0,'wrong@example.com');await B.waitForFunction(()=>/don’t match/.test(document.querySelector('#a-form .err').textContent));ok(1,'wrong login is explained');await B.keyboard.press('Escape');
await sign(B,0);await synced(B);await B.tap('#set .go');const has=await B.evaluate(async()=>({c:Store.data.card.size,p:Store.data.prog.size,m:Store.data.meta.get('settings').maxDay}));
ok(has.c==nCards&&has.p==Object.keys(want.rows.prog).length&&has.m==want.rows.meta.settings.maxDay,'second device has it all '+JSON.stringify(has));
const same=await B.evaluate(async id=>{const u=await Store.imageURL(id),x=new Uint8Array(await(await fetch(u)).arrayBuffer());let s='';for(const c of x)s+=String.fromCharCode(c);return btoa(s)},pic);ok(want.pics[pic].endsWith(same),'pictures arrive unchanged');
// a change travels, a deletion too
await B.evaluate(()=>{Store.put('prog','zz1',{n:9});Store.put('prog','zz2',{n:1})});await synced(B);await A.evaluate(()=>Store.sync());await A.waitForFunction(()=>Store.data.prog.get('zz1')?.n==9);
await A.evaluate(()=>Store.put('prog','zz1',null));await synced(A);await B.evaluate(()=>Store.sync());await B.waitForFunction(()=>!Store.data.prog.has('zz1'));ok(1,'changes and deletions reach the other device');
// no connection: opens, answers are kept, sent later
await A.evaluate(()=>navigator.serviceWorker.ready.then(r=>r.active.state));await A.waitForTimeout(500);await A.context().setOffline(true);await A.reload();await A.waitForFunction(()=>Store.mode=='db'&&!/Loading|didn’t/.test(document.querySelector('#panel h1')?.parentNode.innerText||'')&&document.querySelector('#panel button'),null,{timeout:15000});ok(1,'opens without a connection: '+(await A.innerText('#panel')).replace(/\s+/g,' ').slice(0,90));
const n0=await A.evaluate(()=>Store.data.prog.size);const reg=await A.evaluate(async()=>{await Geo.regions('US');return Geo.r.size});ok(reg>40,'region maps work offline');ok(await A.evaluate(id=>Store.imageURL(id),pic),'pictures work offline');ok(await A.evaluate(()=>document.fonts.load('800 16px Overpass','abcї').then(l=>l.length>=2&&l.every(f=>f.status=='loaded'))),'its own font');
await A.evaluate(()=>Store.put('prog','off1',{n:5}));await A.reload();await A.waitForFunction(()=>Store.mode=='db');ok(await A.evaluate(()=>Store.data.prog.get('off1')?.n==5&&Store.pending>0&&!Store.error),'offline answer kept through a restart, no false alarm');
await A.context().setOffline(false);await synced(A);await B.evaluate(()=>Store.sync());await B.waitForFunction(()=>Store.data.prog.get('off1')?.n==5);ok(1,'sent once back online');
// file out equals what is here
await A.tap('#gear');const[d]=await Promise.all([A.waitForEvent('download'),A.tap('[data-a=backup]')]);const out=JSON.parse(fs.readFileSync(await d.path()));ok(Object.keys(out.pics).length==nPics&&Object.keys(out.rows.card).length==nCards,'saves everything to a file');
// another person sees nothing
const C=await device();await sign(C,1,'x'+mail);await synced(C);const peek=await C.evaluate(async([url,key,id,uid])=>{const s=JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>/^sb-.*auth-token$/.test(k)))),h={apikey:key,authorization:'Bearer '+s.access_token,'content-type':'application/json'};
  const rows=await(await fetch(url+'/rest/v1/items?select=*',{headers:h})).json(),pic=(await fetch(`${url}/storage/v1/object/pics/${uid}/${id}`,{headers:h})).status,put=(await fetch(url+'/rest/v1/items',{method:'POST',headers:h,body:JSON.stringify({user_id:uid,kind:'meta',id:'x',val:1})})).status,anon=(await fetch(url+'/rest/v1/items?select=*',{headers:{apikey:key}})).status,up=await(await fetch(`${url}/storage/v1/object/pics/${uid}/evil`,{method:'POST',headers:{...h,'content-type':'image/png'},body:new Uint8Array([137,80,78,71])})).text();
  return{rows:rows.filter(r=>r.user_id==uid).length,mine:rows.length,pic,put,anon,up}},[...await A.evaluate(()=>[CONFIG.url,CONFIG.key]),pic,await A.evaluate(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>/^sb-.*auth-token$/.test(k)))).user.id)]);
ok(peek.rows==0&&peek.pic>=400&&peek.put>=400&&peek.anon>=400&&/row-level security|Unauthorized/i.test(peek.up),'another account and a stranger get nothing '+JSON.stringify(peek));
// signing out empties the browser, the account keeps it
await A.tap('[data-a=leave]');await Promise.all([A.waitForNavigation(),A.tap('[data-a=leave]')]);await A.waitForFunction(()=>Store.mode=='local');ok(await A.evaluate(()=>Store.data.card.size)==0,'signing out clears this browser');await sign(A,0);await synced(A);ok(await A.evaluate(()=>Store.data.card.size)==nCards,'and signing in brings it back');
await b.close();srv.close();console.log(bad?bad+' failed':'all ok');process.exit(bad?1:0)})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
