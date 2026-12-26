/* Notion の「want to ＆ property list」をそのまま表示・更新する画面(持ち物・メイク・洋服・欲しい物)。
   データの本体は Notion。端末には表示を速くするための写しだけを持つ。 */
(function(){
  const API='https://mochimono-api.fituni19taniguchi.workers.dev/', CACHE='mochimono-list', IMG='mochimono-listimg2';
  const BIG={1:'食べもの',2:'キッチン用品',3:'メイク',4:'スキンケア',5:'ヘア・ボディ',6:'服・身につける',7:'日用品',8:'家具・家電',9:'未分類'};
  const ICON={1:'🍚',2:'🍳',3:'💄',4:'🧴',5:'🛁',6:'👗',7:'🧻',8:'🛋️',9:'📦'};
  const FREQS=['1軍','たまに','使ってない'];
  const SUBS={
    'メイク用品':['ベースメイク','アイブロウ','マスカラ','カラコン','アイシャドウ','アイライナー','ハイライト・チーク・シェーディング','リップ','スペシャルケア','メイク道具','ネイル','香水'],
    '洋服':['Tシャツ・ロンT','インナー','その他','ボトムス','アクセサリー','靴','バック','ヘアアクセサリー','靴下','ルームウェア','スウェット','ニット','スカート','カーディガン','ワンピース','ジャケット','アウター','洋服用小物'],
    'バス用品':['洗顔・クレンジング','化粧水・美容液','乳液・バーム','スペシャルケア','ヘアオイル・ワックス','シャンプー・トリートメント・ボディソープ','美容グッズ','バスルーム日用品','ヘアカラー'],
    'キッチン':['調味料','インスタント・レトルト','冷凍食品','惣菜','だし汁・スープの素','生物','野菜','乾物','粉物','おやつ','飲み物','料理したもの','調理器具','食器','キッチン日用品'],
    '日用品':['収納用のもの','掃除用品','生活用品','医用品','電化製品'],
    'インテリア':['家具','寝具','リメイク']};
  const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
  const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const data=read(CACHE,{});           // {状態:{rows,t}}
  let imgs=read(IMG,{});               // {ページID:{u,t,temp}}
  const loading={}, errors={};
  let sel=null, q='', freq='', adding=false, cur='all', note='';
  const token=()=>{try{return localStorage.getItem('mochimono-token')||''}catch(e){return''}};
  async function api(tool,input){
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','x-app-token':encodeURIComponent(token())},body:JSON.stringify({tool,input})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error||('エラー '+r.status));
    return j;
  }
  const redraw=()=>{const a=document.activeElement;if(a&&/^ml-/.test(a.id)&&/^(INPUT|SELECT)$/.test(a.tagName)){paint();return}if(window.mochiRender)window.mochiRender()};
  /* 入力中は画面全体を描き直さず、一覧だけ差し替える */
  const paint=()=>{const el=document.getElementById('ml-body');if(el){el.innerHTML=body(cur);watch()}};

  async function load(status,force){
    const c=data[status];
    if(loading[status]||!token()||(!force&&(errors[status]||(c&&Date.now()-c.t<5*60e3))))return;
    loading[status]=true;errors[status]='';
    try{
      let rows=[],start;
      for(let i=0;i<30;i++){
        const j=await api('list-query',{status,start_cursor:start});
        rows=rows.concat(j.results);
        if(!j.has_more||!j.next_cursor)break;start=j.next_cursor;
      }
      data[status]={rows,t:Date.now()};keep(CACHE,data);
    }catch(e){errors[status]=e.message}
    loading[status]=false;redraw();
  }
  const statusOf=k=>k==='want'?'欲しい！':'持ち物リスト';
  const nameOf=r=>(r.short||r.name||'').trim()||'(名前なし)';
  const big=r=>Number(String(r.cat||'9')[0])||9;
  const subName=r=>String(r.cat||'').split('｜')[1]||'その他';
  function rowsFor(k){
    let rows=((data[statusOf(k)]||{}).rows||[]);
    if(k==='makeup')rows=rows.filter(r=>big(r)===3);
    if(k==='clothes')rows=rows.filter(r=>big(r)===6);
    if(freq&&k==='makeup')rows=rows.filter(r=>(r.freq||'未設定')===freq);
    if(q){const n=q.toLowerCase();rows=rows.filter(r=>(r.name+' '+r.cat+' '+r.places.join(' ')).toLowerCase().includes(n))}
    return rows;
  }

  /* 画像: Notion のページに貼ってある画像 → 無ければ商品検索(images.js) → 絵文字 */
  const fresh=c=>c&&Date.now()-c.t<(c.temp?50*60e3:7*864e5);
  function pic(r){
    const glyph=`<span class="ml-pic glyph" aria-hidden="true">${ICON[big(r)]}</span>`;
    if(big(r)===1)return glyph;   // 食べ物は写真を出さない
    if(/^https:\/\//.test(r.cover||''))return `<img class="ml-pic" src="${esc(r.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
    const c=imgs[r.id];
    if(!fresh(c))return `<span class="ml-pic glyph" data-mimg="${esc(r.id)}" aria-hidden="true">${ICON[big(r)]}</span>`;
    if(c.u)return `<img class="ml-pic" data-mbroken="${esc(r.id)}" src="${esc(c.u)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
    const b=big(r);
    if(window.MochiImg&&(b===3||b===4||b===6)){const h=window.MochiImg.show(nameOf(r).slice(0,40),b===6?'clothes':'makeup',glyph);return h===glyph?glyph:`<span class="ml-pic">${h}</span>`}
    return glyph;
  }
  let io=null, queue=new Set(), busy=false, wait=null;
  function watch(){
    const els=document.querySelectorAll('[data-mimg]');if(!els.length)return;
    if(!('IntersectionObserver'in window))return;
    if(io)io.disconnect();
    io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){queue.add(e.target.dataset.mimg);io.unobserve(e.target)}});clearTimeout(wait);wait=setTimeout(fetchImgs,200)},{rootMargin:'200px'});
    els.forEach(el=>io.observe(el));
  }
  async function fetchImgs(){
    if(busy||!queue.size||!token())return;busy=true;
    const ids=[...queue].slice(0,5);
    try{
      const j=await api('list-images',{ids});
      Object.entries(j.images||{}).forEach(([id,v])=>imgs[id]={u:v.u,temp:v.temp,t:Date.now()});
      const n=Object.keys(imgs);if(n.length>1500)n.slice(0,500).forEach(k=>delete imgs[k]);
      keep(IMG,imgs);ids.forEach(i=>queue.delete(i));busy=false;paint();if(queue.size)fetchImgs();
    }catch(e){ids.forEach(i=>queue.delete(i));busy=false}
  }

  function itemH(r){
    const on=sel===r.id;
    let h=`<button class="ml-cell${on?' on':''}" data-mact="sel" data-id="${esc(r.id)}" aria-expanded="${on}">${pic(r)}<span class="ml-name">${esc(nameOf(r))}</span></button>`;
    if(on){
      const link=/^https?:\/\//.test(r.link)?`<a class="nslink" href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">商品ページ</a>`:'';
      const meta=[r.freq,r.qty>1?'×'+r.qty:'',r.places.join('・'),r.price?r.price.toLocaleString('ja-JP')+'円':''].filter(Boolean).join(' ・ ');
      h+=`<div class="ml-panel"><b class="ml-full">${esc(nameOf(r))}</b>${meta?`<span class="ml-meta">${esc(meta)}</span>`:''}`;
      if(r.status==='持ち物リスト'){
        h+=`<span class="lbl">使用頻度</span><div class="fcats multi">${FREQS.map(f=>`<button data-mact="freq" data-id="${esc(r.id)}" data-v="${f}" aria-pressed="${r.freq===f}">${f}</button>`).join('')}</div>
        <span class="lbl">個数</span><div class="stepper"><button data-mact="qty" data-id="${esc(r.id)}" data-v="-1" aria-label="1つ減らす">−</button><span class="num">${r.qty==null?1:r.qty}</span><button data-mact="qty" data-id="${esc(r.id)}" data-v="1" aria-label="1つ増やす">+</button></div>
        <button class="btn small crit" data-mact="status" data-id="${esc(r.id)}" data-v="捨てた">捨てた</button>`;
      }else h+=`<div class="two"><button class="btn small ok" data-mact="status" data-id="${esc(r.id)}" data-v="持ち物リスト">買った</button><button class="btn small" data-mact="status" data-id="${esc(r.id)}" data-v="捨てた">やめた(捨てたへ)</button></div>`;
      h+=`<div class="ml-links"><a class="nslink" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Notionで開く</a>${link}</div></div>`;
    }
    return h;
  }
  function group(key,title,rows,inner){
    return `<section class="ml-group"><h3 class="ml-head"><span>${esc(title)}</span><span class="num">${rows.length}</span></h3>${inner()}</section>`;
  }
  const list=rows=>rows.slice().sort((a,b)=>(a.freq==='1軍'?0:1)-(b.freq==='1軍'?0:1)||nameOf(a).localeCompare(nameOf(b),'ja')).map(itemH).join('');
  const grid=rows=>`<div class="ml-grid">${list(rows)}</div>`;
  const bySub=rows=>{const m=new Map();rows.slice().sort((a,b)=>String(a.cat).localeCompare(String(b.cat),'ja')).forEach(r=>{const s=subName(r);if(!m.has(s))m.set(s,[]);m.get(s).push(r)});return [...m]};
  function body(k){
    const s=statusOf(k), rows=rowsFor(k);
    let h='';
    if(note)h+=`<p class="msg bad">${esc(note)}</p>`;
    if(errors[s])h+=`<p class="msg bad">読み込めませんでした: ${esc(errors[s])}</p><button class="btn small" data-mact="reload">もう一度</button>`;
    if(!data[s])return h+(loading[s]?'<p class="muted">Notionから読み込み中…</p>':'');
    if(!rows.length)return h+'<p class="muted">ありません。</p>';
    if(k==='makeup'||k==='clothes')return h+bySub(rows).map(([name,l])=>group(k+name,name,l,()=>grid(l))).join('');
    const m=new Map();rows.forEach(r=>{const b=big(r);if(!m.has(b))m.set(b,[]);m.get(b).push(r)});
    return h+[...m.keys()].sort().map(b=>{const l=m.get(b);return group(k+b,ICON[b]+' '+BIG[b],l,()=>bySub(l).map(([name,x])=>`<h3 class="zone-h"><span>${esc(name)}</span><span class="num">${x.length}</span></h3>${grid(x)}`).join(''))}).join('');
  }
  function addForm(){
    const def=cur==='makeup'?'メイク用品':cur==='clothes'?'洋服':'';
    const opts=Object.entries(SUBS).map(([t,l])=>`<optgroup label="${t}">${l.map(x=>`<option value="${t}|${x}">${x}</option>`).join('')}</optgroup>`).join('');
    return `<div class="card ml-add"><div class="field"><label for="ml-name">名前</label><input type="text" id="ml-name" autocomplete="off"></div>
      <div class="field"><label for="ml-sub">種類</label><select id="ml-sub"><option value="">あとで決める</option>${def?opts.replace(`value="${def}|`,`selected value="${def}|`):opts}</select></div>
      <div class="field"><label for="ml-url">商品ページのURL(任意)</label><input type="url" id="ml-url" autocomplete="off"></div>
      <div class="two"><button class="btn" data-mact="add">やめる</button><button class="btn primary" data-mact="save">追加する</button></div></div>`;
  }
  function view(k){
    if(k!==cur){cur=k;sel=null;adding=false;note='';q='';freq=''}
    const s=statusOf(k);
    setTimeout(()=>{load(s);watch()},0);
    if(!token())return `<div class="card"><h2>Notionとつなぎます</h2><button class="btn primary" data-mact="token">合言葉を入力</button></div>`;
    const title={all:'持ち物',makeup:'メイク',clothes:'洋服',want:'欲しい物'}[k];
    let h=`<div class="head2"><h2>${title} <span class="num">${data[s]?rowsFor(k).length:'…'}</span> 点</h2><button class="btn primary small" data-mact="add">+ 追加</button></div>`;
    if(adding)h+=addForm();
    h+=`<input type="search" id="ml-q" class="ml-q" placeholder="名前・場所で検索" value="${esc(q)}" autocomplete="off">`;
    if(k==='makeup')h+=`<div class="fcats multi">${['',...FREQS,'未設定'].map(f=>`<button data-mact="filter" data-v="${f}" aria-pressed="${freq===f}">${f||'すべて'}</button>`).join('')}</div>`;
    return h+`<div id="ml-body">${body(k)}</div><button class="btn small wide" data-mact="reload">Notionから読み直す</button>`;
  }
  window.MochiList={view};

  const find=id=>{for(const s in data){const r=data[s].rows.find(x=>x.id===id);if(r)return r}return null};
  async function update(r,change){
    const before=Object.assign({},r);
    Object.assign(r,change);note='';
    if(change.status){
      data[before.status].rows=data[before.status].rows.filter(x=>x!==r);
      if(data[change.status])data[change.status].rows.push(r);
      sel=null;
    }
    keep(CACHE,data);redraw();
    try{await api('list-update',Object.assign({page_id:r.id},change))}
    catch(e){note='保存できませんでした: '+e.message;await load(before.status,true)}
  }
  document.addEventListener('click',async e=>{
    const el=e.target.closest('[data-mact]');if(!el)return;
    const a=el.dataset.mact, id=el.dataset.id, v=el.dataset.v, r=id&&find(id);
    if(a==='sel'){sel=sel===id?null:id;paint()}
    else if(a==='filter'){freq=v;redraw()}
    else if(a==='freq'&&r)update(r,{freq:r.freq===v?'':v});
    else if(a==='qty'&&r)update(r,{qty:Math.max(1,(r.qty==null?1:r.qty)+Number(v))});
    else if(a==='status'&&r){if(v==='捨てた'&&!window.confirm(`「${nameOf(r)}」を「捨てた」に移しますか?`))return;update(r,{status:v})}
    else if(a==='reload'){imgs={};keep(IMG,imgs);load(statusOf(cur),true);redraw()}
    else if(a==='add'){adding=!adding;redraw()}
    else if(a==='token'){const t=(window.prompt('合言葉を入力してください')||'').trim();if(t){try{localStorage.setItem('mochimono-token',t)}catch(x){}redraw()}}
    else if(a==='save'){
      const name=document.getElementById('ml-name').value.trim();if(!name)return;
      const [type,sub]=document.getElementById('ml-sub').value.split('|');
      const status=statusOf(cur);el.disabled=true;note='';
      try{
        const j=await api('list-create',{name,status,type,sub,url:document.getElementById('ml-url').value.trim()});
        if(data[status]){data[status].rows.push(j.row);keep(CACHE,data)}
        adding=false;q=name;
      }catch(x){el.disabled=false;note='追加できませんでした: '+x.message;paint();return}
      redraw();
    }
  });
  document.addEventListener('input',e=>{if(e.target.id==='ml-q'){q=e.target.value.trim();paint()}});
  /* 期限切れなどで読めない画像は、取り直す */
  document.addEventListener('error',e=>{const id=e.target&&e.target.dataset&&e.target.dataset.mbroken;if(id){imgs[id]={u:'',t:Date.now()};keep(IMG,imgs);paint()}},true);

  /* 画像が無い時に返る 1px の画像は、絵文字に戻す */
  document.addEventListener('load',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mbroken&&t.naturalWidth<=1){imgs[t.dataset.mbroken]={u:'',t:Date.now()};keep(IMG,imgs);paint()}},true);

  const style=document.createElement('style');
  style.textContent=`.ml-q{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 14px;border-radius:99px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);margin:6px 0}
.ml-group{margin:4px 0}
.ml-head{display:flex;justify-content:space-between;margin:12px 2px 6px;font-size:.8rem;font-weight:900;color:var(--ink)}
.ml-group .zone-h{font-size:.75rem;margin:8px 2px 4px}
.ml-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:8px 6px;grid-auto-flow:row dense}
.ml-cell{display:flex;flex-direction:column;gap:2px;min-width:0;font:inherit;color:var(--ink);background:none;border:0;padding:0;text-align:center}
.ml-cell.on .ml-pic{outline:2px solid var(--ink)}
.ml-pic{width:100%;aspect-ratio:1;border-radius:10px;object-fit:cover;background:var(--sunk);display:flex;align-items:center;justify-content:center;font-size:24px;overflow:hidden}
.ml-pic .pimg{width:100%;height:100%}
.ml-name{font-size:10px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-all}
.ml-meta{font-size:.75rem;color:var(--ink-2)}
.ml-full{font-size:.85rem}
.ml-panel{grid-column:1/-1;display:flex;flex-direction:column;gap:8px;padding:10px;background:var(--surface);border:1.5px solid var(--line);border-radius:14px}
.ml-links{display:flex;gap:8px;flex-wrap:wrap}
.ml-add select,.ml-add input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:8px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink)}`;
  document.head.appendChild(style);
})();
