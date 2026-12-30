/* 写真の登録と表示(食材・調味料・レシピ・持ち物で共通)。写真は Notion のページの本文に保存し、端末には残さない */
(function(){
  const API='https://mochimono-api.fituni19taniguchi.workers.dev/';
  const token=()=>{try{return localStorage.getItem('mochimono-token')||''}catch(e){return''}};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function api(tool,input){
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','x-app-token':encodeURIComponent(token())},body:JSON.stringify({tool,input})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error||('エラー '+r.status));
    return j;
  }
  async function shrink(file){
    const img=await createImageBitmap(file),k=Math.min(1,1400/Math.max(img.width,img.height));
    const cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);return cv.toDataURL('image/jpeg',.82);
  }
  const why=e=>/unknown tool|不明|unknown/i.test(e.message)?'サーバー側のコードの貼り替えが必要です。':e.message;
  const toast=t=>{if(window.mochiToast)window.mochiToast(t)};
  /* 1枚ずつ送る(まとめると大きすぎて失敗するため) */
  async function upload(page,files,step){
    for(let i=0;i<files.length&&i<12;i++){
      if(step)step(i+1,files.length);
      await api('photo-add',{page_id:page,images:[await shrink(files[i])]});
    }
    delete memo[page];
  }
  /* 追加した直後は Notion のページがまだ無いので、できるまで待つ */
  async function pageOf(c,id){
    for(let i=0;i<60;i++){
      const p=window.mochiPageOf&&window.mochiPageOf(c,id);if(p)return p;
      if(i%10===0&&window.mochiNsQueue)window.mochiNsQueue();
      await new Promise(s=>setTimeout(s,1000));
    }
    throw new Error('Notion への登録がまだ終わっていません。少し後で、詳細から写真を足してください。');
  }
  async function queue(c,id,files){
    files=[...files];if(!files.length)return;
    toast('写真を保存しています…');
    try{const p=await pageOf(c,id);await upload(p,files);toast(`写真を${files.length}枚保存しました。`);fill()}
    catch(e){toast('写真を保存できませんでした: '+why(e))}
  }
  const memo={};
  async function fill(){
    for(const box of document.querySelectorAll('.ph-box')){
      const p=window.mochiPageOf&&window.mochiPageOf(box.dataset.c,box.dataset.id);if(!p)continue;
      try{
        let m=memo[p];if(!m||Date.now()-m.t>30*60e3)m=memo[p]={t:Date.now(),l:(await api('photo-list',{page_id:p})).photos};
        const list=box.querySelector('.ph-list');
        if(list)list.innerHTML=m.l.map((x,i)=>`<button type="button" data-mact="zoom" data-v="${esc(x.u)}" aria-label="写真${i+1}を拡大"><img src="${esc(x.u)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('');
      }catch(e){}
    }
  }
  function box(c,id){
    setTimeout(fill,0);
    const p=window.mochiPageOf&&window.mochiPageOf(c,id);
    return `<div class="ph-box" data-c="${esc(c)}" data-id="${esc(id)}"><div class="ph-list"></div>
      <label class="btn small">写真を足す<input type="file" accept="image/*" multiple data-phadd="1" hidden></label>
      ${p?`<a class="nslink" href="https://app.notion.com/p/${esc(p)}" target="_blank" rel="noopener noreferrer">Notionで開く</a>`:''}<p class="muted ph-msg" role="status"></p></div>`;
  }
  document.addEventListener('change',async e=>{
    const t=e.target;if(!t.dataset||!t.dataset.phadd||!t.files.length)return;
    const b=t.closest('.ph-box'),msg=b.querySelector('.ph-msg'),files=[...t.files];t.value='';
    try{
      msg.textContent='写真を保存しています…';
      await upload(await pageOf(b.dataset.c,b.dataset.id),files,(i,n)=>{msg.textContent=`写真を保存しています… ${i}/${n}`});
      msg.textContent='保存しました';fill();
    }catch(x){msg.textContent='保存できませんでした: '+why(x)}
  });
  const st=document.createElement('style');
  st.textContent='.ph-box{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0}.ph-list{display:flex;gap:6px;overflow-x:auto;width:100%}.ph-list:empty{display:none}.ph-list button{flex:none;padding:0;border:0;background:none}.ph-list img{display:block;width:84px;height:84px;object-fit:cover;border-radius:10px}.ph-msg{width:100%;margin:0}.ph-msg:empty{display:none}';
  document.head.appendChild(st);
  window.MochiPhotos={box,queue,upload,shrink};
})();
