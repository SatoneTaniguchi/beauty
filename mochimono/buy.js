/* 買い物の記録: くらしログ(家計簿)の支払いを月ごとに出し、何を買ったかを持ち物と結びつける。
   支払いは家計簿の Worker から読むだけ(書きかえない)。
   結びつけは Notion の「好みの設定」の表に、支払い1件につき1行(アプリID = buy:支払いのID)で保存する */
(function(){
  const KAKEIBO='https://dry-shadow-b5c5.fituni19taniguchi.workers.dev';
  const DS='44261552-809a-810c-a104-000b3f87c047';
  const PASS='kk_passcode'; /* 家計簿と同じ場所(同じサイトなら合言葉の入力は1回) */
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const yen=n=>'¥'+Math.round(n).toLocaleString('ja-JP');
  const pid=id=>String(id).replace(/-/g,'');

  let api=null, redraw=()=>{}, months=null, links=null, loading=false, error='', needPass=false, loadedAt=0;
  let scope='goods', openMonth='', openTx='', word='', pending=0;
  const chain={};

  function monthList(){
    const t=new Date();let y=t.getFullYear(),m=t.getMonth()+1;
    if(t.getDate()>=26){m++;if(m>12){m=1;y++}} /* 家計簿と同じ26日締め */
    const out=[];for(let i=0;i<6;i++){out.push(`${y}-${String(m).padStart(2,'0')}`);m--;if(m<1){m=12;y--}}
    return out;
  }
  async function summary(month){
    let pass='';try{pass=localStorage.getItem(PASS)||''}catch(e){}
    const r=await fetch(`${KAKEIBO}/summary?month=${month}&t=${Date.now()}`,pass?{headers:{'X-App-Key':encodeURIComponent(pass)}}:undefined);
    if(r.status===401){needPass=true;throw new Error('家計簿の合言葉が必要です')}
    const j=await r.json().catch(()=>({}));
    if(!r.ok||j.ok===false)throw new Error('家計簿を読めませんでした('+(j.error||r.status)+')');
    return j;
  }
  async function loadLinks(){
    const out={};let start;
    for(let i=0;i<30;i++){
      const j=await api('notion-query-data-sources',{data:{data_source_url:'collection://'+DS,start_cursor:start}});
      for(const row of j.results){
        const key=String(row['アプリID']||'');if(!key.startsWith('buy:'))continue;
        let v={};try{v=JSON.parse(row['メモ']||'{}')}catch(e){}
        const m=String(row.url||'').match(/([0-9a-f]{32})(?:\?|$)/i);
        out[key.slice(4)]={page:m?m[1]:'',items:Array.isArray(v.items)?v.items.map(String):[]};
      }
      if(!j.has_more||!j.next_cursor)break;start=j.next_cursor;
    }
    return out;
  }
  async function load(force){
    if(loading||!api||pending||(!force&&(error||(months&&Date.now()-loadedAt<5*60e3))))return;
    loading=true;error='';needPass=false;
    try{
      const list=monthList(), [l,...sums]=await Promise.all([loadLinks(),...list.map(summary)]);
      links=l;
      months=list.map((m,i)=>({month:m,tx:(sums[i].transactions||[]).filter(t=>/支出|固定費/.test(t.kind||'')&&!/給与明細/.test(t.memo||'')&&t.amount>0)}));
      loadedAt=Date.now();
    }catch(e){error=e.message}
    loading=false;redraw();
  }

  /* 物を買った支払い(食費・固定費・交通・美容院などは除く) */
  const isGoods=t=>['日用雑貨','衣服'].includes(t.category)||(t.category==='美容'&&!/クリニック|美容院/.test(t.subcategory||''))||
    /家電・家具|趣味・ゲーム|本・マンガ|プレゼント|資格・本/.test(t.subcategory||'');
  const txs=m=>m.tx.filter(t=>scope==='all'||isGoods(t));
  const linked=t=>(links[pid(t.id)]||{items:[]}).items;

  function save(t,items){
    const key=pid(t.id), before=links[key]||{page:'',items:[]};
    links[key]={page:before.page,items};pending++;error='';redraw();
    chain[key]=(chain[key]||Promise.resolve()).then(async()=>{
      const now=links[key];
      const props={'名前':`買い物:${t.date.slice(0,10)} ${t.memo||t.category}`.slice(0,200),'アプリID':'buy:'+key,'メモ':JSON.stringify({items:now.items,amount:t.amount,store:t.memo||''})};
      try{
        if(now.page)await api('notion-update-page',{page_id:now.page,properties:props});
        else{const j=await api('notion-create-pages',{parent:{data_source_id:DS},pages:[{properties:props}]});links[key].page=pid(j.pages[0].id)}
      }catch(e){error='Notion に保存できませんでした: '+e.message;links[key]={page:(links[key]||before).page,items:before.items}}
      pending--;redraw();
    });
  }

  function payment(t,h,byId,used){
    const on=openTx===t.id, ids=linked(t), got=ids.map(i=>byId.get(i)).filter(Boolean);
    let s=`<button class="by-tx${on?' on':''}" data-bact="tx" data-v="${esc(t.id)}" aria-expanded="${on}"><span class="by-d">${esc(t.date.slice(5,10).replace('-','/'))}</span><span class="by-s">${esc(t.memo||t.subcategory||t.category)}<small>${esc(got.length?got.map(h.name).join('、'):[t.category,t.subcategory].filter(Boolean).join('・'))}</small></span><b>${yen(t.amount)}</b></button>`;
    if(!on)return s;
    const item=(r,act,label)=>`<div class="by-item">${h.thumb(r)}<span>${esc(h.name(r))}${r.price!=null?`<small>${yen(r.price)}</small>`:''}</span><button class="by-btn" data-bact="${act}" data-v="${esc(t.id)}" data-id="${pid(r.id)}">${label}</button></div>`;
    const free=[...byId.values()].filter(r=>!used.has(pid(r.id)));
    const guess=free.filter(r=>r.price!=null&&r.price*(r.qty||1)===t.amount).slice(0,5);
    const q=word.toLowerCase();
    const found=q?free.filter(r=>(h.name(r)+' '+h.brand(r)).toLowerCase().includes(q)).slice(0,8):[];
    s+=`<div class="by-detail"><p class="wr-sub">${esc([t.account,t.category,t.subcategory].filter(Boolean).join(' ・ '))}</p>
      ${got.length?got.map(r=>item(r,'remove','外す')).join(''):'<p class="wr-sub">何を買ったか、まだ登録されていません。</p>'}
      ${guess.length?`<p class="wr-sub">金額が同じ持ち物</p>${guess.map(r=>item(r,'add','これ')).join('')}`:''}
      <input type="search" class="ml-q" id="ml-buy-q" placeholder="持ち物の名前で探して追加" value="${esc(word)}" autocomplete="off">
      <div id="ml-buy-found">${found.map(r=>item(r,'add','追加')).join('')}</div></div>`;
    return s;
  }

  let helpers=null;
  /* h = {items, name, brand, thumb} */
  function view(h){
    helpers=h;setTimeout(()=>load(),0);
    if(needPass)return `<p class="wr-sub">家計簿の合言葉を入れてください(この端末に保存されます)。</p><input type="password" class="ml-q" id="ml-buy-pass" autocomplete="current-password" aria-label="家計簿の合言葉"><button class="btn primary" data-bact="pass">つなぐ</button>`;
    if(!months)return error?`<p class="msg bad">${esc(error)}</p><button class="btn small" data-bact="reload">もう一度</button>`:'<p class="muted">家計簿を読み込み中…</p>';
    const byId=new Map(h.items.map(r=>[pid(r.id),r]));
    const used=new Set();Object.values(links).forEach(l=>l.items.forEach(i=>used.add(i)));
    const sums=months.map(m=>txs(m).reduce((s,t)=>s+t.amount,0)), max=Math.max(1,...sums);
    if(!openMonth)openMonth=(months.find((m,i)=>sums[i])||months[0]).month;
    const cur=months.find(m=>m.month===openMonth)||months[0], list=txs(cur);
    const stores=new Map();list.forEach(t=>{const k=t.memo||t.subcategory||t.category;stores.set(k,(stores.get(k)||0)+t.amount)});
    return `${error?`<p class="msg bad">${esc(error)}</p>`:''}
      <div class="fcats multi cattabs">${[['goods','物の買い物'],['all','すべての支出']].map(([v,l])=>`<button data-bact="scope" data-v="${v}" aria-pressed="${scope===v}">${l}</button>`).join('')}</div>
      <div class="by-chart">${months.map((m,i)=>[m,sums[i]]).reverse().map(([m,v])=>`<button data-bact="month" data-v="${m.month}" aria-pressed="${m.month===cur.month}" aria-label="${+m.month.slice(5)}月分 ${yen(v)}"><small>${v?(v>=10000?(v/10000).toFixed(1)+'万':v.toLocaleString('ja-JP')):'0'}</small><i style="height:${Math.round(v/max*80)+2}px"></i><span>${+m.month.slice(5)}月</span></button>`).join('')}</div>
      <p class="wr-sub">月は家計簿と同じ26日締めです。支払いをタップすると、買った物を登録できます。</p>
      <h3 class="zone-h"><span>${+cur.month.slice(5)}月分 ${yen(list.reduce((s,t)=>s+t.amount,0))}</span><span class="num">${list.length}件</span></h3>
      ${stores.size>1?`<p class="wr-sub">多いお店: ${[...stores].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>esc(k)+' '+yen(v)).join(' / ')}</p>`:''}
      ${list.map(t=>payment(t,h,byId,used)).join('')||'<p class="muted">この月の支払いはありません。</p>'}`;
  }

  function init(o){
    api=o.api;redraw=o.redraw;
    document.addEventListener('click',e=>{
      const el=e.target.closest&&e.target.closest('[data-bact]');if(!el)return;
      const a=el.dataset.bact, v=el.dataset.v;
      const t=months&&months.flatMap(m=>m.tx).find(x=>x.id===v);
      if(a==='scope'){scope=v;openTx='';redraw()}
      else if(a==='month'){openMonth=v;openTx='';redraw()}
      else if(a==='tx'){openTx=openTx===v?'':v;word='';redraw()}
      else if(a==='add'&&t){word='';save(t,[...new Set([...linked(t),el.dataset.id])])}
      else if(a==='remove'&&t)save(t,linked(t).filter(i=>i!==el.dataset.id));
      else if(a==='pass'){const i=document.getElementById('ml-buy-pass'),p=((i&&i.value)||'').trim();if(p){try{localStorage.setItem(PASS,p)}catch(x){}needPass=false;i.blur();error='';load(true);redraw()}}
      else if(a==='reload'){error='';load(true)}
    });
    /* 検索は結果の欄だけ差し替える(入力欄を作り直すとキーボードが閉じる) */
    document.addEventListener('input',e=>{
      if(e.target.id!=='ml-buy-q'||!helpers)return;
      word=e.target.value.trim();
      const tmp=document.createElement('div');tmp.innerHTML=view(helpers);
      const from=tmp.querySelector('#ml-buy-found'), to=document.getElementById('ml-buy-found');if(from&&to)to.innerHTML=from.innerHTML;
    });
  }

  const style=document.createElement('style');
  style.textContent=`.by-chart{display:flex;gap:6px;align-items:flex-end;margin:8px 0}
.by-chart button{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;font:inherit;color:var(--ink);background:none;border:0;padding:0}
.by-chart i{width:70%;border-radius:6px;background:#cfe8f8}
.by-chart button[aria-pressed="true"] i{background:#7cc3ea}
.by-chart small{font-size:10px}.by-chart span{font-size:11px}
.by-chart button[aria-pressed="true"] span{font-weight:900}
.by-tx{display:flex;gap:8px;align-items:center;width:100%;font:inherit;font-size:12px;color:var(--ink);background:none;border:0;border-bottom:1px solid var(--line);padding:8px 2px;text-align:left}
.by-tx.on{background:var(--sunk)}
.by-d{flex:none;width:3em}
.by-s{flex:1;min-width:0;display:flex;flex-direction:column}
.by-s small{font-size:10px;opacity:.7;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.by-detail{padding:6px 8px 10px;background:var(--sunk);border-radius:0 0 12px 12px}
.by-item{display:flex;align-items:center;gap:8px;padding:3px 0;font-size:12px}
.by-item .ml-pic.ml-pic{flex:none;width:40px;height:40px;font-size:18px;background:var(--surface)}
.by-item span:not(.ml-pic){flex:1;min-width:0;display:flex;flex-direction:column}
.by-item small{font-size:10px}
.by-btn{flex:none;font:inherit;font-size:11px;padding:5px 12px;border-radius:99px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}`;
  document.head.appendChild(style);
  window.MochiBuy={init,view};
})();
