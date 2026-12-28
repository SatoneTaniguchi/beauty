/* 通知を受けて表示するだけ(画面の控えはしない) */
const API='https://mochimono-api.fituni19taniguchi.workers.dev/';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>e.waitUntil((async()=>{
  let m={};
  try{
    const sub=await self.registration.pushManager.getSubscription();
    const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sub.endpoint));
    const r=await fetch(API+'push-msg?e='+[...new Uint8Array(h)].slice(0,12).map(b=>b.toString(16).padStart(2,'0')).join(''));
    if(r.ok)m=await r.json();
  }catch(_){}
  await self.registration.showNotification(m.title||'持ち物チェック',{body:m.body||'お知らせがあります。アプリを開いて確認してください。',icon:'icon6-192.png',tag:'mochimono'});
})()));
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>l[0]?l[0].focus():self.clients.openWindow('./')));
});
