// Every sign must be possible to place from its letters or spelling, not only by knowing the word: node tests/signs.js
const fs=require('fs'),path=require('path'),read=f=>fs.readFileSync(path.join(__dirname,'../site',f),'utf8');
const{LANGS,POOLS,LANG_CARDS}=new Function(read('langs.js')+read('signs.js')+';return{LANGS,POOLS,LANG_CARDS}')();let bad=0,n=0;const B=(...m)=>{bad++;console.log('FAIL',...m)};
// words that are a pattern of their own, because they come back on sign after sign
const COMMON=new Set('iela gatvė katu tie Rue Carrer Rúa Praza kalea Triq Gymru Cymru Araf mobil'.split(' '));
// Indonesian and Malay differ only by words, so the other country counts as right
if(LANGS.hr.ok.includes('RS'))B('Serbia goes by Cyrillic');
const WORDS=new Set(['id','ms']);for(const[a,b]of[['id','MY'],['ms','ID'],['hr','BA']])if(!LANGS[a].ok.includes(b))B(a,'should accept',b);
for(const[k,P]of Object.entries(POOLS)){const l=LANGS[k.split('+')[0]],seen=new Set;for(let i=0;i<P.length;i++)seen.add((i*(P.length%7?7:5)+3)%P.length);if(seen.size!=P.length)B(k,'order skips signs');if(P.length<3&&!k.includes('+'))B(k,'only',P.length,'signs');
  for(const x of P){n++;if(!x.s||!x.tr)B(k,'incomplete',x.s);const hi=(x.hi||'').split(' ').filter(Boolean),words=x.s.split(/[\s’·-]+/);for(const h of hi)if(!x.s.includes(h))B(k,h,'is not in',x.s);
    if(k.includes('+')||WORDS.has(k)||!/[a-zа-я]/.test((l.w||[]).join('')))continue;
    const own=[...x.s.toLowerCase()].some(c=>(l.key||'').includes(c)&&/[^\x00-\x7f]/.test(c));
    if(!hi.length){if(!own)B(k,'no clue in',x.s);continue}
    // a clue is a letter or a piece of spelling; a whole word only if it has a letter of its own or is a common one
    if(hi.every(h=>h.length>3&&words.includes(h)&&!COMMON.has(h)&&![...h.toLowerCase()].some(c=>(l.key||'').includes(c))))B(k,'only the word gives it away:',x.s,'{'+x.hi+'}')}}
console.log(n,'signs,',bad?bad+' failed':'all ok');process.exit(bad?1:0);
