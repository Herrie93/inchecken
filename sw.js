/* Inchecken: works offline. The app opens at once from its cache and refreshes that cache in the background;
   a gym's brand file is fetched fresh when there is a connection. Change CACHE to force a full refresh. */
const CACHE='inchecken-v2';
const SHELL=['./','manifest.webmanifest','icon-192.png','icon-512.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys()
    .then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;
  if(req.mode==='navigate'){e.respondWith(cached(self.registration.scope,req,e));return}
  if(/\/gym-[a-z0-9-]+\.json$/.test(url.pathname)){
    e.respondWith(fetch(req).then(res=>{
      if(res.ok){const copy=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(url.pathname,copy)))}
      return res;
    }).catch(()=>caches.match(url.pathname).then(r=>r||Response.error())));
    return;
  }
  e.respondWith(cached(req,req,e));
});
/* answer from the cache when possible and update it from the network */
async function cached(key,req,e){
  const c=await caches.open(CACHE);
  const hit=await c.match(key,{ignoreSearch:true});
  const net=fetch(req).then(res=>{
    if(res.ok&&res.type==='basic'&&!res.redirected)return c.put(key,res.clone()).then(()=>res);
    return res;
  });
  if(hit){e.waitUntil(net.catch(()=>{}));return hit}
  return net;
}
