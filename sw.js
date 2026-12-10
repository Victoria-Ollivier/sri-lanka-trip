const CACHE='recs-v9';
const FILES=['./','./index.html','./manifest.json','./icon6-180.png','./icon6-192.png','./icon6-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.all(FILES.map(f=>c.add(new Request(f,{cache:'reload'})).catch(()=>{})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
async function tell(){const cs=await self.clients.matchAll({type:'window'});cs.forEach(c=>c.postMessage('recs-updated'));}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  const page=e.request.mode==='navigate'||(u.origin===location.origin&&(u.pathname.endsWith('.html')||u.pathname.endsWith('/')));
  if(page){
    // Open instantly from the copy on the phone, then fetch the newest version in the background.
    e.respondWith((async()=>{
      const c=await caches.open(CACHE);
      const cached=(await c.match('./index.html'))||(await c.match(e.request));
      const fresh=fetch('./index.html',{cache:'no-store'}).then(async r=>{
        if(r&&r.ok){const t=await r.clone().text();const old=cached?await cached.clone().text():null;await c.put('./index.html',r.clone());if(old!==null&&old!==t)tell();}
        return r;});
      if(cached){e.waitUntil(fresh.catch(()=>{}));return cached;}
      return fresh.catch(()=>new Response('Recs needs signal the first time it opens.',{headers:{'Content-Type':'text/plain'}}));
    })());
    return;
  }
  // Everything else (fonts, map, photos): copy on the phone first, refreshed in the background.
  e.respondWith(caches.match(e.request).then(h=>{const n=fetch(e.request).then(r=>{if(r&&(r.ok||r.type==='opaque')){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));}return r;}).catch(()=>h);return h||n;}));
});
