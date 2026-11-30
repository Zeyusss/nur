const V='nur-v1';
const SHELL=['./','15-icon-192.png','16-icon-512.png','17-icon-180.png','manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const u=new URL(r.url);
 if(r.mode==='navigate'){
  e.respondWith(fetch(r).then(x=>{const y=x.clone();caches.open(V).then(c=>c.put('./',y));return x}).catch(()=>caches.match('./')));return}
 if(u.hostname==='api.alquran.cloud'||u.hostname==='cdn.islamic.network'){
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(x=>{if(x.ok||x.type==='opaque'){const y=x.clone();caches.open(V).then(c=>c.put(r,y))}return x})));return}
 if(u.origin===location.origin){
  e.respondWith(caches.match(r).then(m=>{const f=fetch(r).then(x=>{if(x.ok){const y=x.clone();caches.open(V).then(c=>c.put(r,y))}return x}).catch(()=>m);return m||f}))}
});
