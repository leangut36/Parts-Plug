const CACHE='partsplug-preview-shell-v91-marketplace';const SHELL=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./pwa.js','./cloud.js','./models.js','./visualizer.js'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('partsplug-preview-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;const u=new URL(r.url);if(r.mode==='navigate'){e.respondWith(fetch(r).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html'))));return;}if(SHELL.some(p=>new URL(p,self.registration.scope).href===(u.origin+u.pathname)))e.respondWith(fetch(r).catch(()=>caches.open(CACHE).then(c=>c.match(r,{ignoreSearch:true}))));});
async function openNotificationWindow(){const scope=self.registration.scope;let list=[];try{list=await clients.matchAll({type:'window',includeUncontrolled:true});}catch{} for(const client of list){if(!client.url.startsWith(scope))continue;try{const focused=await client.focus();if(focused)return focused;}catch{}}return clients.openWindow(scope);}
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(openNotificationWindow())});
function pushOptions(data){
 let payload={};try{payload=data?data.json():{};}catch{}
 if(!payload||typeof payload!=='object')payload={};
 const kind=payload.kind;
 const body=kind==='message'?'You have a new message.':kind==='order'?'You have an order update.':'You have a new marketplace update. Open PartsPlug to view it.';
 const id=typeof payload.id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(payload.id)?payload.id:null;
 return {body,icon:'./icon-192.png',tag:id?'partsplug-'+(kind==='message'||kind==='order'?kind:'update')+'-'+id:'partsplug-'+(kind==='message'||kind==='order'?kind:'update')};
}
self.addEventListener('push',event=>{event.waitUntil(self.registration.showNotification('PartsPlug',pushOptions(event.data)))});