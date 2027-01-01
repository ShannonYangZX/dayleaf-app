'use strict';
const VERSION='dayleaf-shell-1.0.0';
const paths=['./','./index.html','./leaf.css','./leaf.js','./manifest.webmanifest','./leaf192.png','./leaf512.png'];
const allowed=new Set(paths.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(VERSION);
 await c.addAll(paths.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})))
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('dayleaf-shell-')&&k!==VERSION).map(k=>caches.delete(k)));
 await self.clients.claim()
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!allowed.has(e.request.url))return;
 e.respondWith(caches.open(VERSION).then(c=>c.match(e.request).then(r=>r||fetch(e.request))))
});
