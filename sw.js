const CACHE='recs-v17';
const FILES=['./','./index.html','./manifest.json','./icon7-180.png','./icon7-192.png','./icon7-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.all(FILES.map(f=>c.add(new Request(f,{cache:'reload'})).catch(()=>{})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^recs-v/.test(x)&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
async function tell(){const cs=await self.clients.matchAll({type:'window'});cs.forEach(c=>c.postMessage('recs-updated'));}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(/(^|\.)(github|githubusercontent)\.com$/.test(u.hostname))return; // shared photos: always the newest
  const root=new URL('./',self.location).pathname;
  if(u.origin===location.origin&&u.pathname.startsWith(root)&&u.pathname.slice(root.length).includes('/')&&!u.pathname.startsWith(root+'photos/'))return; // other people's RECS
  const page=e.request.mode==='navigate'||(u.origin===location.origin&&(u.pathname.endsWith('.html')||u.pathname.endsWith('/')));
  if(page){
    // Newest version first when online (gives up after 3 seconds), the copy on the phone when offline.
    e.respondWith((async()=>{
      const c=await caches.open(CACHE);
      const cached=(await c.match('./index.html'))||(await c.match(e.request));
      const net=fetch('./index.html',{cache:'no-store'}).then(async r=>{if(r&&r.ok){await c.put('./index.html',r.clone());}return r;});
      if(!cached)return net.catch(()=>new Response('slowRECS needs signal the first time it opens.',{headers:{'Content-Type':'text/plain'}}));
      const timer=new Promise(res=>setTimeout(()=>res(null),3000));
      const r=await Promise.race([net.catch(()=>null),timer]);
      if(r&&r.ok)return r;
      e.waitUntil(net.then(async r2=>{const old=await cached.clone().text();const t=await r2.clone().text();if(old!==t)tell();}).catch(()=>{}));
      return cached;
    })());
    return;
  }
  // Rec photos: saved once on the phone and kept, even when RECS updates or the link expires.
  if(u.hostname==='lh3.googleusercontent.com'){
    e.respondWith((async()=>{const c=await caches.open('recs-img'),h=await c.match(u.href);if(h)return h;
      try{const r=await fetch(u.href,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});if(r.ok)await c.put(u.href,r.clone()).catch(()=>{});return r;}catch(x){return fetch(e.request);}})());
    return;
  }
  // Everything else (fonts, map, photos): copy on the phone first, refreshed in the background.
  e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(h=>{const n=fetch(e.request).then(r=>{if(r&&(r.ok||r.type==='opaque')){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));}return r;}).catch(()=>h);return h||n;}));
});
