const CACHE='summer-learning-v8';
const ASSETS=['./index.html','./style.css?v=8','./questions.js?v=2','./adaptive.js?v=4','./sync-config.js?v=8','./qr.js?v=8','./sync.js?v=8','./reader.js?v=8','./rewards.js?v=8','./app.js?v=8','./manifest.webmanifest','./icon.png','./icon-512.png'];
const assetURLs=new Set(ASSETS.map(a=>new URL(a,self.location.href).href));
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('summer-learning-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));return}
 if(assetURLs.has(e.request.url))e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
