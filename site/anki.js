// Reads Anki files in the browser and works out where each card belongs on the map.
const Match=(()=>{
  const norm=s=>s.replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu,m=>' flag'+[...m].map(c=>String.fromCharCode(c.codePointAt(0)-0x1F1E6+97)).join('')+' ')
    .replace(/\bU\.?S\.?(A\.?)?(?![a-z])/g,'united states').replace(/\bU\.?K\.?(?![a-z])/g,'united kingdom').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/ı/g,'i').replace(/ł/g,'l').replace(/ø/g,'o').replace(/đ/g,'d').replace(/ß/g,'ss').replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const ALIAS={US:'united states of america|america|usa',GB:'united kingdom|great britain|britain|england|scotland|wales|northern ireland|uk',TR:'turkey|turkiye',CZ:'czech republic|czechia',NL:'holland|netherlands|the netherlands',KR:'south korea|korea|republic of korea',KP:'north korea',RU:'russian federation|russia',AE:'uae|united arab emirates|emirates|dubai',SZ:'swaziland|eswatini',MK:'macedonia|north macedonia',CD:'democratic republic of the congo|drc|dr congo|congo kinshasa',CG:'congo|republic of the congo|congo brazzaville',CI:'cote d ivoire|ivory coast',MM:'burma|myanmar',BA:'bosnia|bosnia and herzegovina|bosnia herzegovina|bih',CV:'cabo verde|cape verde',ST:'sao tome|sao tome and principe|sao tome principe',TL:'east timor|timor leste',LA:'laos|lao',VN:'vietnam|viet nam',PS:'palestine|west bank',FO:'faroe islands|faroes|faeroe islands',MO:'macao|macau',HK:'hong kong',DO:'dominican republic|dominican rep',CW:'curacao',RE:'reunion|reunion island',IM:'isle of man',SJ:'svalbard',VA:'vatican|vatican city',BN:'brunei',TW:'taiwan',IE:'ireland|republic of ireland',GE:'georgia',GL:'greenland',AX:'aland',VI:'us virgin islands|united states virgin islands',MP:'northern mariana islands|northern marianas',FK:'falkland islands|falklands',CX:'christmas island',CC:'cocos islands|keeling islands|cocos keeling islands',WF:'wallis and futuna',HM:'heard and mcdonald islands|heard island and mcdonald islands|heard island',UM:'united states outlying islands|united states minor outlying islands|wake island|midway',TF:'french southern territories|french southern and antarctic lands|kerguelen',SX:'sint maarten',MF:'saint martin|st martin',BL:'saint barthelemy|st barthelemy|st barts',KN:'saint kitts and nevis|st kitts and nevis',LC:'saint lucia|st lucia',VC:'saint vincent and the grenadines|st vincent and the grenadines|st vincent',SH:'saint helena|st helena|ascension island|tristan da cunha',VG:'british virgin islands',GS:'south georgia|south georgia and the south sandwich islands',GI:'gibraltar',PM:'saint pierre and miquelon|st pierre and miquelon',BQ:'bonaire|caribbean netherlands',GF:'french guiana',LK:'sri lanka',ZA:'south africa|rsa',NZ:'new zealand|nz',SA:'saudi arabia|saudi',KG:'kyrgyzstan|kirgizstan|kyrgyz republic',GM:'gambia|the gambia',PG:'papua new guinea|png'};
  const DEMO={TH:'thai',KH:'khmer|cambodian',BR:'brazilian',AR:'argentinian|argentine',CL:'chilean',PE:'peruvian',CO:'colombian',MX:'mexican',JP:'japanese',KR:'korean',ID:'indonesian',MY:'malaysian',PH:'filipino|philippine',VN:'vietnamese',PL:'polish',CZ:'czech',SK:'slovak|slovakian',HU:'hungarian',RO:'romanian',BG:'bulgarian',GR:'greek',TR:'turkish',UA:'ukrainian',RU:'russian',FI:'finnish',SE:'swedish',NO:'norwegian',DK:'danish',IS:'icelandic',NL:'dutch',DE:'german',FR:'french',ES:'spanish',PT:'portuguese',IT:'italian',CH:'swiss',AT:'austrian',HR:'croatian',SI:'slovenian|slovene',RS:'serbian',AL:'albanian',EE:'estonian',LV:'latvian',LT:'lithuanian',IE:'irish',ZA:'south african',KE:'kenyan',GH:'ghanaian',NG:'nigerian',SN:'senegalese',UG:'ugandan',MN:'mongolian',KZ:'kazakh',KG:'kyrgyz',IN:'indian',BD:'bangladeshi',LK:'sri lankan',IL:'israeli',AU:'australian',CA:'canadian',EC:'ecuadorian',BO:'bolivian',UY:'uruguayan',PY:'paraguayan',GT:'guatemalan'};
  // names that aren't in the region data under that spelling
  const EXTRA={'RU-karachay-cherkess-republic':'karachay cherkessia','RU-chuvash-republic':'chuvashia','RU-udmurt-republic':'udmurtia','RU-chechen-republic':'chechnya','RU-sakha-republic':'yakutia|sakha','RU-altai-republic':'altai republic|altai','RU-saint-petersburg':'saint petersburg|st petersburg','RU-moscow-city':'moscow','ES-valencia':'valencian community|valencia'};
  // the UK's nations: England is several regions on this map, any of them counts
  const NATION={england:'GB-north-east GB-north-west GB-yorkshire-and-the-humber GB-east-midlands GB-west-midlands GB-east-of-england GB-london GB-south-east GB-south-west',scotland:'GB-scotland',wales:'GB-wales','northern ireland':'GB-northern-ireland'};
  const names=new Map,demo=new Map,regs=new Map;let maxW=1;
  function build(){names.clear();demo.clear();regs.clear();
    for(const f of Geo.c.values()){names.set(norm(f.n),f.id);names.set('flag'+f.id.toLowerCase(),f.id)}
    for(const[id,l]of Object.entries(ALIAS))if(Geo.c.has(id))for(const a of l.split('|'))names.set(a,id);
    for(const[k,id]of[...names])if(/^saint /.test(k))names.set(k.replace('saint','st'),id);
    for(const[id,l]of Object.entries(DEMO))for(const a of l.split('|'))demo.set(a,id);
    for(const b of['new mexico','new jersey','new england','new south wales','gulf of mexico'])names.set(b,null);
    // a region's own name counts before another region's old or foreign name
    for(const[id,l]of Object.entries(EXTRA))if(Geo.names[id])for(const n of l.split('|'))regs.set(n,[id]);
    for(const[id,l]of Object.entries(Geo.names)){const k=norm(l[0]);if(!regs.has(k))regs.set(k,[]);if(!regs.get(k).some(x=>x.slice(0,2)==id.slice(0,2)))regs.get(k).push(id)}
    for(const[id,l]of Object.entries(Geo.names))for(const n of l){const k=norm(n);if(k.length<3&&!/[^\x00-\x7f]/.test(k))continue;if(!regs.has(k))regs.set(k,[]);if(!regs.get(k).some(x=>x.slice(0,2)==id.slice(0,2)))regs.get(k).push(id)}
    for(const k of[...names.keys(),...demo.keys()])maxW=Math.max(maxW,k.split(' ').length)}
  function scan(text,dict){const w=norm(text).split(' '),out=[];for(let i=0;i<w.length;){let n=Math.min(maxW,w.length-i);for(;n>0;n--){const k=w.slice(i,i+n).join(' ');if(dict.has(k)){const v=dict.get(k);if(v&&!out.includes(v))out.push(v);break}}i+=Math.max(1,n)}return out}
  const countries=t=>scan(t,names);
  // misspelt names: one slip (two in long names), and only when a single country is closest
  function slips(a,b){const n=a.length,m=b.length,d=Array.from({length:n+1},(_,i)=>[i,...Array(m).fill(0)]);for(let j=0;j<=m;j++)d[0][j]=j;
    for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!=b[j-1]));if(i>1&&j>1&&a[i-1]==b[j-2]&&a[i-2]==b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[n][m]}
  function fuzzy(line){for(const p of new Set([norm(line),...line.split(/[,;/()\n:|–—-]/).map(norm)])){if(p.length<6||regs.has(p))continue;let best=null,tie=false;
      for(const[k,id]of names){if(!id||k.length<6||Math.abs(k.length-p.length)>2)continue;const d=slips(p,k);if(d>(k.length>=8?2:1))continue;if(!best||d<best.d){best={id,d};tie=false}else if(d==best.d&&id!=best.id)tie=true}
      if(best&&!tie)return best}return null}
  // answer text + where it came from (deck, tags, other fields) -> {a: places, sure}
  function place(text,context=''){
    const line=(text.split('\n').find(l=>l.trim())||'').trim();if(!line)return{a:[],sure:false};
    const short=line.length<=70,inLine=countries(line),ctx=new Set([...countries(context),...inLine]);
    const nat=NATION[norm(line)];if(nat)return{a:nat.split(' '),sure:true,l:line};
    const whole=names.get(norm(line));if(whole&&!regs.has(norm(line)))return{a:[whole],sure:true};
    if(short){
      const pieces=line.split(/[,;/()\n\-–—:|&]| and | or | og | y | e /i).map(norm).filter(Boolean),got=[];let left=0;
      for(const p of[norm(line),...pieces]){
        const plain=p.replace(/^(?:the |(?:state|province|region|canton|community|autonomous community|principality|republic|region) of (?:the )?)/,'').replace(/ (state|province|region|oblast|prefecture|county|department|district|voivodeship|canton|territory|governorate|krai)$/,'');
        const c=(regs.get(p)||regs.get(plain)||[]);if(!c.length){if(p!=norm(line)&&!names.has(p))left++;continue}
        let ok=c.filter(id=>ctx.has(id.slice(0,2)));
        if(names.get(p)){const cc=names.get(p);ok=ok.filter(id=>id.slice(0,2)!=cc&&(countries(context).includes(id.slice(0,2))||inLine.some(x=>x!=cc&&x==id.slice(0,2))))}
        else if(!ok.length&&c.length==1&&p==norm(line)&&!inLine.length)ok=c;
        for(const id of ok.slice(0,1))if(!got.includes(id))got.push(id);if(p==norm(line)&&got.length)return{a:got,sure:true}}
      if(got.length)return{a:got,sure:!left||got.length>0&&pieces.length<=got.length+1}}
    if(inLine.length)return{a:inLine.slice(0,40),sure:short||inLine.length==1&&line.length<120};
    if(short){const z=fuzzy(line);if(z)return{a:[z.id],sure:z.d==1}}
    const d=short?scan(line,demo):[];if(d.length)return{a:d,sure:false};
    const all=countries(text);return{a:all.slice(0,12),sure:false}}
  // don't let the question give the answer away
  function hide(text,ids){let t=text;for(const id of ids){const ns=[Geo.name(id),...(Geo.names[id]||[]),...(ALIAS[id]?.split('|')||[])];if(id.includes('-'))continue;for(const n of ns)if(n.length>3)t=t.replace(new RegExp('(?<![\\p{L}])'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+')+'(?![\\p{L}])','giu'),'…')}return t}
  return{norm,build,NATION,countries,place,hide}
})();

const Anki=(()=>{
  const dec=new TextDecoder;
  async function zip(blob){
    const tail=new Uint8Array(await blob.slice(Math.max(0,blob.size-66000)).arrayBuffer());let e=-1;
    for(let i=tail.length-22;i>=0;i--)if(tail[i]==80&&tail[i+1]==75&&tail[i+2]==5&&tail[i+3]==6){e=i;break}
    if(e<0)throw Error('This isn’t a complete Anki package. Export it again and try once more.');
    const v=new DataView(tail.buffer,e),n=v.getUint16(10,true),size=v.getUint32(12,true),at=v.getUint32(16,true);
    if(at==0xffffffff)throw Error('This file is over 4 GB. Export one deck at a time.');
    const cd=new Uint8Array(await blob.slice(at,at+size).arrayBuffer()),dv=new DataView(cd.buffer),files=new Map;
    for(let p=0;p+46<=cd.length&&dv.getUint32(p,true)==0x02014b50;){const nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true);
      files.set(dec.decode(cd.subarray(p+46,p+46+nl)),{m:dv.getUint16(p+10,true),c:dv.getUint32(p+20,true),o:dv.getUint32(p+42,true)});p+=46+nl+xl+cl}
    return{has:k=>files.has(k),async read(k){const f=files.get(k);if(!f)return null;const h=new DataView(await blob.slice(f.o,f.o+30).arrayBuffer()),s=f.o+30+h.getUint16(26,true)+h.getUint16(28,true),b=blob.slice(s,s+f.c);
      return new Uint8Array(await(f.m==8?new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))):b).arrayBuffer())}}}
  const isZstd=b=>b.length>4&&b[0]==0x28&&b[1]==0xb5&&b[2]==0x2f&&b[3]==0xfd;
  const unz=b=>isZstd(b)?fzstd.decompress(b):b;
  const libs={};const lib=src=>libs[src]??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error('Couldn’t load the Anki reader. Check your connection.'));document.head.append(s)});
  function mediaList(b){ // newer packages list pictures as protobuf, older ones as JSON
    const map=new Map;if(b[0]==0x7b){for(const[k,v]of Object.entries(JSON.parse(dec.decode(b))))map.set(v,k);return map}
    let p=0,i=0;const vi=()=>{let r=0,s=1,x;do{x=b[p++];r+=(x&127)*s;s*=128}while(x&128);return r};
    while(p<b.length){const tag=vi();if((tag&7)!=2)break;const len=vi(),end=p+len;let name='',alt=null;
      while(p<end){const t=vi(),w=t&7;if(w==2){const l=vi();if(t>>3==1)name=dec.decode(b.subarray(p,p+l));p+=l}else if(w==0){const x=vi();if(t>>3==255)alt=x}else break}
      p=end;map.set(name,String(alt??i));i++}
    return map}
  const MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',svg:'image/svg+xml',avif:'image/avif',bmp:'image/bmp'};
  const mime=n=>MIME[n.split('.').pop().toLowerCase()];
  async function apkg(file){
    await Promise.all([lib('lib/sql-asm.js'),lib('lib/fzstd.js')]);
    const z=await zip(file),name=['collection.anki21b','collection.anki21','collection.anki2'].find(z.has);if(!name)throw Error('There is no Anki collection in this file.');
    const SQL=await initSqlJs(),db=new SQL.Database(unz(await z.read(name)));
    const q=s=>{const r=[],st=db.prepare(s);while(st.step())r.push(st.get());st.free();return r};
    try{
      const tabs=q("select name from sqlite_master where type='table'").map(r=>r[0]),types=new Map,decks=new Map;
      if(tabs.includes('notetypes')){for(const[id,n]of q('select cast(id as text),name from notetypes not indexed'))types.set(id,{name:n,fields:[]});for(const[t,o,n]of q('select cast(ntid as text),ord,name from fields not indexed'))if(types.has(t))types.get(t).fields[o]=n}
      else for(const m of Object.values(JSON.parse(q('select models from col')[0][0])))types.set(String(m.id),{name:m.name,fields:m.flds.map(f=>f.name)});
      if(tabs.includes('decks'))for(const[id,n]of q('select cast(id as text),name from decks not indexed'))decks.set(id,n.replaceAll('\x1f','::'));
      else for(const d of Object.values(JSON.parse(q('select decks from col')[0][0])))decks.set(String(d.id),d.name);
      const did=new Map(q('select cast(nid as text),cast(min(case when odid!=0 then odid else did end) as text) from cards not indexed group by nid'));
      const notes=q('select cast(id as text),guid,cast(mid as text),tags,flds from notes not indexed').map(([id,g,mid,tags,f])=>({id:'a'+Store.hash(g).toString(36)+Store.hash(g+'x').toString(36),type:mid,deck:decks.get(did.get(id))||'Imported',tags:tags.trim().split(/\s+/).filter(Boolean),f:f.split('\x1f')}))
        .filter(n=>!/^Please update to the latest Anki version/.test(n.f[0]));
      const m=z.has('media')?mediaList(unz(await z.read('media'))):new Map;
      return{types,notes,async media(n){const k=m.get(n)??m.get(n.normalize('NFC'))??m.get(n.normalize('NFD'));if(k==null||!mime(n))return null;const b=await z.read(k);return b&&new Blob([unz(b)],{type:mime(n)})}}
    }finally{db.close()}}
  async function text(file){
    let t=(await file.text()).replace(/^\ufeff/,'');const h={};t=t.replace(/^(?:#[^\n]*\n)+/,m=>{for(const l of m.trim().split('\n')){const i=l.indexOf(':');h[l.slice(1,i).toLowerCase()]=l.slice(i+1).trim()}return''});
    const named={tab:'\t',comma:',',semicolon:';',pipe:'|',space:' ',colon:':'},sep=named[h.separator?.toLowerCase()]||h.separator||(t.split('\n')[0].includes('\t')?'\t':t.split('\n')[0].includes(';')?';':',');
    const rows=d3.dsvFormat(sep).parseRows(t).filter(r=>r.some(c=>c.trim()));if(!rows.length)throw Error('There are no cards in this file.');
    const col=k=>+h[k+' column']-1,skip=new Set(['guid','notetype','deck','tags'].map(col).filter(i=>i>=0)),w=Math.max(...rows.map(r=>r.length)),use=d3.range(w).filter(i=>!skip.has(i));
    const base=file.name.replace(/\.\w+$/,'');
    return{types:new Map([['t',{name:base,fields:use.map((_,i)=>'Column '+(i+1))}]]),notes:rows.map(r=>({id:'x'+Store.hash(r[col('guid')]||base+use.map(i=>r[i]).join('\x1f')).toString(36),type:'t',deck:r[col('deck')]||h.deck||base,tags:(r[col('tags')]||'').split(/\s+/).filter(Boolean),f:use.map(i=>r[i]||'')})),media:async()=>null}}
  function images(files){const by=new Map(files.map(f=>[f.name,f]));
    return{types:new Map([['i',{name:'Pictures',fields:['File name','Picture']}]]),notes:files.map(f=>({id:'p'+Store.hash(f.name+f.size).toString(36),type:'i',deck:'My pictures',tags:[],f:[f.name.replace(/\.\w+$/,'').replace(/[_]+/g,' ').replace(/\s*\(?\d+\)?$/,''),`<img src="${encodeURIComponent(f.name)}">`]})),media:async n=>by.get(n)||null}}
  async function open(files){const pics=files.filter(f=>f.type.startsWith('image/')||mime(f.name)),rest=files.filter(f=>!pics.includes(f)),out=[];
    for(const f of rest){if(/\.(apkg|colpkg)$/i.test(f.name))out.push(await apkg(f));else if(/\.(txt|csv|tsv)$/i.test(f.name))out.push(await text(f));else throw Error(`${f.name} isn’t an Anki package, text file or picture.`)}
    if(pics.length)out.push(images(pics));return out}
  const parser=new DOMParser;
  function field(html){ // -> {t: text, i: [picture names]}
    const i=[];html=html.replace(/\[sound:[^\]]*\]/g,'').replace(/\{\{c\d+::([\s\S]*?)(?:::[^}]*)?\}\}/g,'$1');
    if(!/[<&]/.test(html))return{t:html.trim(),i};
    const d=parser.parseFromString(html,'text/html');d.querySelectorAll('script,style').forEach(e=>e.remove());
    d.querySelectorAll('img').forEach(e=>{const s=e.getAttribute('src');if(s&&!/^(https?|data):/i.test(s))try{i.push(decodeURIComponent(s))}catch{i.push(s)}});
    d.querySelectorAll('br').forEach(e=>e.replaceWith('\n'));d.querySelectorAll('div,p,li,tr,h1,h2,h3').forEach(e=>e.append('\n'));
    return{t:d.body.textContent.replace(/\u00a0/g,' ').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{2,}/g,'\n').trim(),i}}
  // guess what each field is for: answer = names a place most often, question = pictures and the first text
  function roles(type,notes){const s=notes.length>300?notes.filter((_,i)=>i%Math.ceil(notes.length/300)==0):notes,n=type.fields.length;
    const st=d3.range(n).map(k=>{let hit=0,pic=0,txt=0,sum=0;for(const x of s){const f=field(x.f[k]||'');if(f.i.length)pic++;if(f.t){txt++;const p=Match.place(f.t,x.deck+' '+x.tags.join(' '));if(p.a.length){hit+=p.sure?1:.35}}}return{hit:hit/s.length,pic:pic/s.length,txt:txt/s.length}});
    let ans=-1,best=.08;st.forEach((x,k)=>{const v=x.hit-(/note|extra|source|comment|header|footer/i.test(type.fields[k])?.25:0)+(/country|answer|back|region|location|name/i.test(type.fields[k])?.05:0);if(v>best){best=v;ans=k}});
    const pics=st.some((x,k)=>k!=ans&&x.pic>.3);let q=false;
    const r=st.map((x,k)=>{if(k==ans)return'answer';if(!x.txt&&!x.pic)return'skip';if(pics?x.pic>.3:!q&&x.txt>.3){q=true;return'question'}if(pics&&k==0&&x.txt>.5&&!/id$/i.test(type.fields[k])){return'question'}return/^(id|guid|sort|occlusion|header)$/i.test(type.fields[k])?'skip':'note'});
    if(!r.includes('question')){const k=ans==0?1:0;if(k<n)r[k]=r[k]=='answer'?'answer':'question'}
    return r}
  function convert(note,type,r){const q={t:[],i:[]},b={t:[],i:[]};let ans='';
    note.f.forEach((h,k)=>{const f=field(h);if(r[k]=='question'){if(f.t)q.t.push(f.t);q.i.push(...f.i)}else if(r[k]=='note'){if(f.t)b.t.push(f.t);b.i.push(...f.i)}else if(r[k]=='answer'){ans=f.t;b.i.push(...f.i)}});
    const from=note.deck.replaceAll('::',' , ')+' , '+note.tags.join(' , ').replace(/[_:]+/g,' ');
    let p=Match.place(ans,from+' , '+type.name);if(!p.a.length){const t=Match.place(note.tags.join(', ').replace(/[_:]+/g,' '));if(t.a.length)p={a:t.a,sure:false}}
    if(!q.i.length&&!q.t.length&&b.i.length){q.i=b.i;b.i=[]}
    const lines=ans.split('\n');if(ans&&(lines.length>1||ans.length>70||!p.a.length||!p.sure))b.t.unshift(ans);
    return{id:note.id,k:note.deck.split('::').pop(),t:Match.hide(q.t.join('\n'),p.a),pi:q.i,n:b.t.join('\n').slice(0,3000),pni:b.i,a:p.a,l:p.l,q:p.a.length&&!p.sure?1:0,g:note.tags}}
  return{open,roles,convert,field}
})();
