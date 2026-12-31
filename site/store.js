// Saves cards, progress, settings and pictures. Everything is kept in this browser first (IndexedDB), so the app works
// without a connection. When signed in, changes are also sent to the database, and changes from other devices fetched.
//   rows: 'kind/id' -> {v: value, null when deleted, d: stamp while it still has to be sent}
//   img:  id -> picture     up: picture id -> 'up' or 'del', still to be sent     kv: who is signed in, how far we have fetched
const Store=(()=>{
  const KINDS=['card','prog','reg','meta'],data=Object.fromEntries(KINDS.map(k=>[k,new Map])),subs=new Set,urls=new Map,dirty=new Map,ups=new Map;
  let mode='wait',lastErr='',idb,sb=null,uid=null,cursor='',writes=0,wrote=[],timer=0,syncing=null,again=false,state='',wait=3000,stamp=Date.now();
  const tell=()=>subs.forEach(f=>f());
  const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};

  // ---- this browser
  const open=()=>idb??=new Promise((ok,no)=>{const r=indexedDB.open('meta-map',1);r.onupgradeneeded=()=>{for(const s of['rows','img','up','kv'])r.result.createObjectStore(s)};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const tx=async(names,m,f)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction(names,m);let q;t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error||Error('The browser stopped the save'));q=f(...[].concat(names).map(n=>t.objectStore(n)))})};
  const all=async(name,f)=>{const d=await open();return new Promise((ok,no)=>{const q=d.transaction(name).objectStore(name).openCursor();q.onsuccess=()=>{const c=q.result;if(!c)return ok();f(c.key,c.value);c.continue()};q.onerror=()=>no(q.error)})};
  const fail=e=>{lastErr=e?.name=='QuotaExceededError'?'This browser is out of storage space, so new changes aren’t saved.':'This browser can’t save right now. Reload the page.';console.error(e);tell()};
  // rows changed in the same moment are written together
  let batch=null;const write=(key,row)=>{if(!batch){const b=batch=new Map;writes++;queueMicrotask(()=>{batch=null;tx('rows','readwrite',s=>{for(const[k,r]of b)s.put(r,k)}).then(()=>{if(lastErr){lastErr='';tell()}},fail).finally(()=>{if(!--writes)wrote.splice(0).forEach(f=>f())})})}batch.set(key,row)};
  const saved=()=>writes?new Promise(r=>wrote.push(r)):Promise.resolve();
  function put(k,id,v){v===null?data[k].delete(id):data[k].set(id,v);const row={v,d:++stamp};dirty.set(k+'/'+id,row);write(k+'/'+id,row);later()}
  // resolves when everything so far is safe in this browser
  const idle=saved;

  // ---- pictures
  async function shrink(blob,max=1100){
    if(blob.type=='image/gif'&&blob.size<4e6)return blob;
    const u=URL.createObjectURL(blob);
    try{const im=new Image;im.src=u;await im.decode();
      const w0=im.naturalWidth||800,h0=im.naturalHeight||600,s=Math.min(1,max/Math.max(w0,h0));
      if(s==1&&blob.size<120e3&&/png|jpeg|webp/.test(blob.type))return blob;
      const c=document.createElement('canvas');c.width=Math.round(w0*s);c.height=Math.round(h0*s);
      const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
      let b=await new Promise(r=>c.toBlob(r,'image/webp',.82));if(!b||b.type!='image/webp')b=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));
      return b}finally{URL.revokeObjectURL(u)}}
  async function keep(id,blob){await tx(['img','up'],'readwrite',(i,u)=>{i.put(blob,id);u.put('up',id)});ups.set(id,'up');later()}
  async function saveImage(blob){const id=crypto.randomUUID();await keep(id,await shrink(blob));return id}
  const fetching=new Map,absent=new Set; // absent: pictures the account doesn't have, not asked for again until the next start
  function fetchImage(id){if(!fetching.has(id))fetching.set(id,(async()=>{const{data:b,error}=await sb.storage.from('pics').download(uid+'/'+id);if(error)throw error;await tx('img','readwrite',s=>s.put(b,id));return b})().finally(()=>fetching.delete(id)));return fetching.get(id)}
  async function imageURL(id){if(!urls.has(id)){const b=await tx('img','readonly',s=>s.get(id))||(uid&&await fetchImage(id));if(!b)return'';urls.set(id,URL.createObjectURL(b))}return urls.get(id)}
  async function dropImage(id){try{await tx(['img','up'],'readwrite',(i,u)=>{i.delete(id);u.put('del',id)});ups.set(id,'del');later()}catch{}}

  // ---- the database
  const later=(ms=600)=>{if(!uid)return;clearTimeout(timer);timer=setTimeout(sync,ms)};
  const timed=(p,ms=25000)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(Error('no answer')),ms)})]).finally(()=>clearTimeout(t))};
  const ask=async(q,ms)=>{const r=await timed(q,ms);if(r.error)throw r.error;return r.data};
  async function pushRows(){for(;;){const l=[...dirty].slice(0,300);if(!l.length)return;
      await ask(sb.from('items').upsert(l.map(([k,r])=>{const i=k.indexOf('/');return{kind:k.slice(0,i),id:k.slice(i+1),val:r.v}}),{onConflict:'user_id,kind,id'}));
      // a row changed again while it was being sent stays in line
      for(const[k,r]of l)if(dirty.get(k)===r){dirty.delete(k);write(k,{v:r.v})}}}
  // first: this browser was never in step with the account, so what the account already has wins over what is here
  async function pullRows(first){const from=cursor?new Date(new Date(cursor)-120e3).toISOString():'1970-01-01T00:00:00Z';let n=0,end=cursor;
    for(let at=0;;at+=1000){const l=await ask(sb.from('items').select('kind,id,val,at').gte('at',from).order('at').order('kind').order('id').range(at,at+999));
      for(const r of l){const k=r.kind+'/'+r.id;end=r.at;if(!data[r.kind]||dirty.has(k)&&!first)continue;dirty.delete(k);
        const old=data[r.kind].get(r.id);if(r.val===null?old===undefined:JSON.stringify(old)==JSON.stringify(r.val)&&!first)continue;
        r.val===null?data[r.kind].delete(r.id):data[r.kind].set(r.id,r.val);write(k,{v:r.val});n++}
      if(l.length<1000)break}
    await saved();if(end!=cursor){cursor=end;await tx('kv','readwrite',s=>s.put(end,'cursor'))}return n}
  async function pushPics(){const l=[...ups];await Promise.all([0,1,2,3].map(async()=>{for(let x;x=l.shift();){const[id,what]=x,b=what=='up'&&await tx('img','readonly',s=>s.get(id));
      if(b)await ask(sb.storage.from('pics').upload(uid+'/'+id,b,{contentType:b.type||'image/webp',upsert:true}),90000);else if(what=='del')await ask(sb.storage.from('pics').remove([uid+'/'+id]));
      if(ups.get(id)==what){ups.delete(id);await tx('up','readwrite',s=>s.delete(id))}}}))}
  // fetch pictures ahead, so that they show without a connection
  async function pullPics(){const want=new Set;for(const c of data.card.values())if(!c.x)for(const i of[...(c.i||[]),...(c.ni||[])])want.add(i);for(const k of await tx('img','readonly',s=>s.getAllKeys()))want.delete(k);for(const k of absent)want.delete(k);
    const l=[...want];await Promise.all([0,1,2,3].map(async()=>{for(let id;id=l.shift();)try{await timed(fetchImage(id),60000)}catch(e){if(navigator.onLine===false||/no answer|fetch/i.test(e?.message||''))throw e;absent.add(id)}}))}
  function sync(){if(!uid||mode=='wait')return Promise.resolve();if(syncing){again=true;return syncing}
    return syncing=(async()=>{state='busy';try{
        const{data:{session},error}=await timed(sb.auth.getSession());if(!session){if(error&&(error.name=='AuthRetryableFetchError'||!error.status))throw error; // no connection, still signed in
          state='out';lastErr='You’ve been signed out. Open Settings to sign in again. Your answers are kept in this browser until then.';return tell()}
        await pushRows();const n=await pullRows(false);await pushPics();await pullPics();state='ok';wait=3000;if(n||/signed out/.test(lastErr)){lastErr='';tell()}
      }catch(e){state=navigator.onLine===false?'offline':'fail';console.warn('sync',e?.message||e);clearTimeout(timer);timer=setTimeout(sync,wait=Math.min(wait*2,120000))}
      finally{syncing=null;if(again){again=false;later()}}})()}

  async function init(){
    try{await all('rows',(k,r)=>{const i=k.indexOf('/'),m=data[k.slice(0,i)],id=k.slice(i+1);if(!m)return;if(r.d){dirty.set(k,r);stamp=Math.max(stamp,r.d)}if(r.v!==null&&!m.has(id))m.set(id,r.v)});
      await all('up',(k,v)=>ups.set(k,v));await all('kv',(k,v)=>{if(k=='uid')uid=v;if(k=='cursor')cursor=v});navigator.storage?.persist?.().catch(()=>{})
    }catch(e){fail(e)}
    if(CONFIG.url)sb=supabase.createClient(CONFIG.url,CONFIG.key);else uid=null;
    mode=uid?'db':'local';tell();sync();
    addEventListener('online',()=>{wait=3000;sync()});document.addEventListener('visibilitychange',()=>{wait=3000;sync()});setInterval(()=>{if(!document.hidden&&state!='fail')sync()},60000)}

  // ---- account
  async function enter(make,email,password){const r=await timed(make?sb.auth.signUp({email,password}):sb.auth.signInWithPassword({email,password}));if(r.error)throw r.error;
    const u=r.data.session?.user;if(!u)throw Error('Check your email and open the link in it, then sign in here.');
    if(uid&&uid!=u.id){await sb.auth.signOut({scope:'local'});throw Error('This browser holds the cards of another account. Sign out first.')}
    if(!uid){uid=u.id;try{await pullRows(true)}catch(e){uid=null;cursor='';throw e}await tx('kv','readwrite',s=>s.put(u.id,'uid'))}mode='db';lastErr='';state='';tell();sync()}
  async function leave(){clearTimeout(timer);uid=null;try{await timed(sb.auth.signOut({scope:'local'}),5000)}catch{}await saved();await tx(['rows','img','up','kv'],'readwrite',(...l)=>{for(const s of l)s.clear()});location.reload()}

  // ---- everything in one file
  async function backup(){await saved();const pics={},ids=await tx('img','readonly',s=>s.getAllKeys());for(const id of ids){const b=await tx('img','readonly',s=>s.get(id));pics[id]=await new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(b)})}
    return new Blob([JSON.stringify({app:'meta-map',v:1,at:new Date().toISOString(),rows:Object.fromEntries(KINDS.map(k=>[k,Object.fromEntries(data[k])])),pics})],{type:'application/json'})}
  async function restore(file,progress=()=>{}){let o;try{o=JSON.parse(await file.text())}catch{}if(o?.app!='meta-map'||!o.rows)throw Error('That isn’t a file saved from Meta map.');
    const pics=Object.entries(o.pics||{});let n=0;
    for(const[id,u]of pics){const m=/^data:(image\/[\w.+-]+);base64,(.*)$/.exec(u);if(m)await keep(id,new Blob([Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0))],{type:m[1]}));if(++n%20==0)progress(n,pics.length)}
    let rows=0;for(const k of KINDS)for(const[id,v]of Object.entries(o.rows[k]||{}))if(v!==null){put(k,id,v);rows++}await saved();if(lastErr)throw Error(lastErr);return{rows,pics:pics.length}}

  return{init,put,idle,data,saveImage,imageURL,dropImage,hash,sync,enter,leave,backup,restore,on:f=>subs.add(f),get mode(){return mode},get error(){return lastErr},get account(){return!!CONFIG.url},get pending(){return dirty.size+ups.size},get state(){return state}}
})();
