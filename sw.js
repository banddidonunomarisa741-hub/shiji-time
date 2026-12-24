const cacheName='shiji-offline-02';
const files=['./','index.html','app.js','ledger.js','sync.js','ui.css','icon-192.png','icon-512.png','app.webmanifest','vendor/mqtt.min.js','vendor/qr.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(x=>x.startsWith('shiji-offline-')&&x!==cacheName).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(cacheName).then(async c=>{
    const local=await c.match(e.request,{ignoreSearch:true});
    if(local)return local;
    return fetch(e.request)
 }))
});
