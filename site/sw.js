// Keeps the whole app in the browser, so it opens at once and without a connection. VERSION and FILES are filled in by
// tools/build.sh; a new version is fetched whole before it is used, so old and new files never mix.
const VERSION='dev',FILES=[];
const NAME='meta-map-'+VERSION;
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k.startsWith('meta-map-')&&k!=NAME).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
  e.respondWith(caches.open(NAME).then(c=>c.match(e.request.mode=='navigate'?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
