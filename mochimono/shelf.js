/* コスメの棚卸し提案。買った日(追加した日)か開けた日から、使用期限の目安を逆算する。
   「開けた日」と「あとで」の記録は Notion の「好みの設定」の表に1点1行(アプリID = chk:ページID)で保存する */
(function(){
  const DS='44261552-809a-810c-a104-000b3f87c047';
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pid=id=>String(id).replace(/-/g,'');
  const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const addMonths=(s,n)=>{const [y,m,d]=s.split('-').map(Number), t=new Date(y,m-1+n,1);t.setDate(Math.min(d,new Date(t.getFullYear(),t.getMonth()+1,0).getDate()));return ymd(t)};

  /* 期限が無いもの(道具・器具・日用品) */
  const SKIP=/道具|グッズ|日用品|ブラシ|パフ|スポンジ|カーラー|ミラー|鏡|ドライヤー|アイロン(?!で)|ケース|コットン|楊枝|タオル|バスマット|クリップ|ローラー|美顔器|ピーリング.*超音波|超音波|器具|はずし|シールド|入浴剤|カラコン|コンタクト|マンスリー|1day|ワンデー/i;
  /* 開けてからの目安(月、このあと2倍する)。上から順に当てる。美的.comの目安に合わせ、載っていない髪・体・爪・香水は長めの仮の値 */
  const RULES=[
    [/マスカラ(?!.*下地)|まつ毛|まつげ|リキッド.*ライナー|ラッシュジェリー/i,3],
    [/ペンシル|アイブロウ|眉/i,12],
    [/ライナー/i,3],
    [/(クリーム|リキッド|ジェル).*(シャドウ|チーク)/i,6],
    [/アイシャドウ|アイカラー|パレット|チーク|ハイライト|シェーディング|パウダー/i,12],
    [/下地|コンシーラー|ファンデ|クッション|UV|日焼け止め|リップ|ティント|グロス|口紅|プライマー|ベース/i,6],
    [/ネイル/i,12],
    [/香水|コロン|トワレ/i,36],
    [/ヘアカラー|イルミナカラー|カラースプレー|ヘアスプレー|ケープ/i,36],
    [/シャンプー|トリートメント|ヘア|ボディ|ハンド|石鹸|ソープ/i,12],
    [/化粧水|ローション|乳液|美容液|エッセンス|セラム|クリーム|バーム|ジェル|オイル|ミスト|洗顔|クレンジング|化粧液|スキン/i,6],
  ];
  const monthsFor=(r,sub)=>{
    const text=sub+' '+(r.name||'');
    if(SKIP.test(text))return 0;
    const hit=RULES.find(x=>x[0].test(r.name||''))||RULES.find(x=>x[0].test(sub));
    return (hit?hit[1]:12)*2; /* 本人の希望で2倍(2026-12-27) */
  };

  let api=null, redraw=()=>{}, recs=null, loading=false, error='', loadedAt=0, pending=0, open=false;
  const chain={};

  async function load(force){
    if(loading||!api||pending||(!force&&(error||(recs&&Date.now()-loadedAt<5*60e3))))return;
    loading=true;error='';
    try{
      const out={};let start;
      for(let i=0;i<30;i++){
        const j=await api('notion-query-data-sources',{data:{data_source_url:'collection://'+DS,start_cursor:start}});
        for(const row of j.results){
          const key=String(row['アプリID']||'');if(!key.startsWith('chk:'))continue;
          let v={};try{v=JSON.parse(row['メモ']||'{}')}catch(e){}
          const m=String(row.url||'').match(/([0-9a-f]{32})(?:\?|$)/i), day=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?s:'';
          out[key.slice(4)]={page:m?m[1]:'',start:day(v.start),snooze:day(v.snooze)};
        }
        if(!j.has_more||!j.next_cursor)break;start=j.next_cursor;
      }
      if(!pending){recs=out;loadedAt=Date.now()}
    }catch(e){error=e.message}
    loading=false;redraw();
  }

  const rec=r=>(recs&&recs[pid(r.id)])||{page:'',start:'',snooze:''};
  function info(r,sub){
    const n=monthsFor(r,sub);
    const added=r.added?ymd(new Date(r.added)):'';
    const from=rec(r).start||added;
    /* Notion の「期限」が入っていれば、それを使う */
    const due=r.exp?String(r.exp).slice(0,10):n&&from?addMonths(from,n):'';
    return {months:n,from,opened:!!rec(r).start,due};
  }

  function save(r,change){
    if(!recs)return;
    const key=pid(r.id), before=rec(r), next=Object.assign({},before,change);
    recs[key]=next;pending++;error='';redraw();
    chain[key]=(chain[key]||Promise.resolve()).then(async()=>{
      const now=recs[key];
      const props={'名前':('棚卸し:'+(r.name||'')).slice(0,200),'アプリID':'chk:'+key,'メモ':JSON.stringify({start:now.start,snooze:now.snooze})};
      try{
        if(now.page)await api('notion-update-page',{page_id:now.page,properties:props});
        else{const j=await api('notion-create-pages',{parent:{data_source_id:DS},pages:[{properties:props}]});recs[key].page=pid(j.pages[0].id)}
      }catch(e){error='Notion に保存できませんでした: '+e.message;recs[key]=Object.assign({},before,{page:(recs[key]||before).page})}
      pending--;redraw();
    });
  }

  const jp=s=>{const [y,m]=s.split('-');return `${y}年${+m}月`};
  /* 一覧の上に出す提案。h = {sub, name, thumb} */
  function banner(rows,h){
    setTimeout(()=>load(),0);
    if(!recs)return error?`<p class="msg bad">棚卸しの記録を読めませんでした: ${esc(error)}</p>`:'';
    const today=ymd(new Date());
    const due=rows.map(r=>({r,i:info(r,h.sub(r))})).filter(x=>x.i.due&&x.i.due<today&&!(rec(x.r).snooze>today)).sort((a,b)=>a.i.due.localeCompare(b.i.due));
    if(!due.length)return error?`<p class="msg bad">${esc(error)}</p>`:'';
    return `<div class="sf-box"><button class="sf-head" data-sact="open" aria-expanded="${open}"><span>棚卸ししませんか？ 期限の目安を過ぎたコスメ <b>${due.length}点</b></span><span>${open?'閉じる':'見る'}</span></button>
      ${error?`<p class="msg bad">${esc(error)}</p>`:''}
      ${open?`<p class="wr-sub">古い順に5点ずつ出します。目安なので、色・におい・使い心地も見て決めてください。</p>${due.slice(0,5).map(({r,i})=>`<div class="sf-item">${h.thumb(r)}<div class="sf-text"><span>${esc(h.name(r))}</span><small>${r.exp?'期限':i.opened?'開けた日から':'追加した日から'} ${jp(i.due)}ごろまで</small></div></div>
        <div class="sf-btns"><button data-sact="keep" data-id="${esc(r.id)}">まだ使える</button><button data-sact="done" data-id="${esc(r.id)}">使い切った・捨てる</button></div>`).join('')}`:''}</div>`;
  }
  /* 詳細に出す欄 */
  function detail(r,sub){
    setTimeout(()=>load(),0);
    if(!recs)return '';
    const i=info(r,sub);
    if(!i.months&&!r.exp)return '';
    return `<div class="sf-detail">${i.due?`<span>使用期限の目安: <b>${jp(i.due)}ごろ</b>${i.months&&!r.exp?`(${i.months}か月)`:''}</span>`:''}
      <label>開けた日 <input type="date" data-sstart="${esc(r.id)}" value="${esc(rec(r).start)}" max="${ymd(new Date())}"></label></div>`;
  }

  function init(o){
    api=o.api;redraw=o.redraw;
    document.addEventListener('click',e=>{
      const el=e.target.closest&&e.target.closest('[data-sact]');if(!el)return;
      const a=el.dataset.sact, r=el.dataset.id&&o.find(el.dataset.id);
      if(a==='open'){open=!open;redraw()}
      else if(a==='keep'&&r)save(r,{snooze:addMonths(ymd(new Date()),3)});
      else if(a==='done'&&r)o.discard(r);
    });
    document.addEventListener('change',e=>{
      const id=e.target.dataset&&e.target.dataset.sstart,r=id&&o.find(id);
      if(r)save(r,{start:e.target.value,snooze:''});
    });
  }

  const style=document.createElement('style');
  style.textContent=`.sf-box{margin:8px 0;padding:8px 10px;border-radius:12px;background:var(--sunk)}
.sf-head{display:flex;justify-content:space-between;gap:8px;width:100%;font:inherit;font-size:12px;color:var(--ink);background:none;border:0;padding:4px 0;text-align:left}
.sf-item{display:flex;align-items:center;gap:8px;margin-top:8px}
.sf-item .ml-pic.ml-pic{flex:none;width:40px;height:40px;font-size:18px;background:var(--surface)}
.sf-text{flex:1;min-width:0;display:flex;flex-direction:column;font-size:12px}
.sf-text small{font-size:10px}
.sf-btns{display:flex;gap:6px;justify-content:flex-end;margin-top:4px}
.sf-btns button{font:inherit;font-size:11px;padding:5px 12px;border-radius:99px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}
.sf-detail{display:flex;flex-direction:column;gap:4px;font-size:12px;margin:6px 0}
.sf-detail input{font:inherit;font-size:16px;padding:4px 8px;border-radius:8px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink)}`;
  document.head.appendChild(style);
  window.MochiShelf={init,banner,detail};
})();
