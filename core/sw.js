const C='core-casa-v1',F=['./','manifest.webmanifest','icon-192.png','icon-512.png',...['curl','plank','bird','bridge','bug','bug2','hip'].map(k=>'img/'+k+'.webp')];
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('core-casa')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(h=>h||fetch(e.request).then(r=>{if(r.ok&&/fonts\.g/.test(e.request.url)){const q=r.clone();caches.open(C).then(c=>c.put(e.request,q))}return r})))});
