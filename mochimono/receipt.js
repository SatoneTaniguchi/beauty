/* スーパーで支払ったのに食材が未登録のもの。食べ物の「確認」画面に出す。照らし合わせはサーバー(worker.js)がする */
(function(){
  const API='https://mochimono-api.fituni19taniguchi.workers.dev/';
  const token=()=>{try{return localStorage.getItem('mochimono-token')||''}catch(e){return ''}};
  async function api(tool,input){
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','x-app-token':encodeURIComponent(token())},body:JSON.stringify({tool,input})});
    const j=await r.json();
    if(!r.ok)throw new Error(j.error||('エラー '+r.status));
    return j;
  }
  let list=[], error='', last=0;
  const h=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  async function load(force){
    if(!token()||(!force&&Date.now()-last<60e3))return;
    last=Date.now();
    const before=JSON.stringify([list,error]);
    try{const j=await api('receipt-check',{});list=j.list||[];error=j.error||''}catch(e){return} // ワーカーが古い間は何も出さない
    if(JSON.stringify([list,error])!==before&&typeof render==='function')render();
  }
  function view(){
    if(error)return '<div class="rc-day"><b>レシート未登録</b><p class="muted">家計簿を読めませんでした: '+h(error)+'</p></div>';
    if(!list.length)return '';
    return '<div class="rc-day"><b>レシート未登録('+list.length+')</b><p class="muted">支払いはあるのに食材が登録されていません。</p>'
      +list.map(p=>'<div class="rc-row"><span>'+Number(p.date.slice(5,7))+'/'+Number(p.date.slice(8))+' '+h(p.store||'スーパー')+' ¥'+Number(p.yen).toLocaleString('ja-JP')
      +'</span><button class="btn small" data-receipt-skip="'+h(p.id)+'">登録しない</button></div>').join('')+'</div>';
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest&&e.target.closest('[data-receipt-skip]');
    if(e.target.closest&&e.target.closest('#sortbtn'))load(true);
    if(!b)return;
    const id=b.dataset.receiptSkip;b.disabled=true;
    try{await api('receipt-skip',{id});list=list.filter(p=>p.id!==id);render()}catch(x){b.disabled=false}
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
  window.addEventListener('load',()=>load());
  window.MochiReceipt={view,count:()=>list.length};
})();
