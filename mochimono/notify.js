/* 通知のオン・オフ(右上のベル)。宛先はサーバーに保存し、毎朝の通知はサーバーが送る */
(function(){
  const API='https://mochimono-api.fituni19taniguchi.workers.dev/';
  const token=()=>{try{return localStorage.getItem('mochimono-token')||''}catch(e){return ''}};
  async function api(tool,input){
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','x-app-token':encodeURIComponent(token())},body:JSON.stringify({tool,input})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error==='unknown tool'?'サーバー(ワーカー)の更新がまだです':j.error||('エラー '+r.status));
    if(j.unset)throw new Error('サーバーの保存場所(KV)が未設定です');
    return j;
  }
  const can=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
  const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
  let key='', sub=null, msg='', busy=false, reg=null;
  async function prepare(){
    if(!can()){msg='この画面では通知を使えません。iPhoneはホーム画面に追加したアプリから開いてください。';return draw()}
    if(!token()){msg='先に合言葉を入力してください。';return draw()}
    try{
      reg=reg||await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
      sub=await reg.pushManager.getSubscription();
      key=(await api('push-key',{})).key;msg='';
    }catch(e){msg=e.message}
    draw();
  }
  /* 通知の許可は、ボタンを押したその場で聞く */
  async function on(){
    const p=await Notification.requestPermission();
    if(p!=='granted')throw new Error('通知が許可されませんでした。iPhoneの「設定」→「通知」→「持ち物」で許可してください。');
    sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(key)});
    await api('push-subscribe',{endpoint:sub.endpoint});
  }
  async function run(fn,done){
    if(busy)return;busy=true;msg='';draw();
    try{await fn();msg=done}catch(e){msg=e.message}
    busy=false;draw();
  }
  const el=()=>document.getElementById('nt-panel');
  function draw(){
    const p=el();if(!p)return;
    const live=sub&&Notification.permission==='granted';
    p.innerHTML=`<div class="nt-box"><h2>通知</h2>
      <p>毎朝8時ごろ、お知らせがある日だけ届きます。<br>期限が近いもの・新しく追加された物(毎日)、棚卸しと仕分け確認(月曜)。</p>
      ${msg?`<p class="nt-msg">${msg.replace(/</g,'&lt;')}</p>`:''}
      ${key?(live?'<button data-nt="test">テスト通知を送る</button><button data-nt="off" class="sub">通知をオフにする</button>':'<button data-nt="on">通知をオンにする</button>'):''}
      <button data-nt="close" class="sub">閉じる</button></div>`;
  }
  document.addEventListener('click',e=>{
    if(!e.target.closest)return;
    if(e.target.closest('#bellbtn')){
      let p=el();if(!p){p=document.createElement('div');p.id='nt-panel';document.body.appendChild(p)}
      draw();prepare();return}
    const p=el();if(!p)return;
    const b=e.target.closest('[data-nt]'), a=b&&b.dataset.nt;
    if(a==='close'||e.target===p){p.remove();return}
    if(a==='on')run(on,'通知をオンにしました。テスト通知で確認してください。');
    else if(a==='test')run(async()=>{await api('push-subscribe',{endpoint:sub.endpoint});const j=await api('push-test',{});if(!j.sent)throw new Error('送れませんでした '+(j.errors||[]).join(','))},'送りました。数秒で届きます。');
    else if(a==='off')run(async()=>{await api('push-subscribe',{endpoint:sub.endpoint,remove:true});await sub.unsubscribe();sub=null},'通知をオフにしました。');
  });
})();
