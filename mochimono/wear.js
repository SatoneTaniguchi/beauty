/* 服の着用記録と分析。記録は Notion の「好みの設定」の表に、1着1行(アプリID = wear:ページID)で保存する。
   端末の中だけに残る記録は作らない(Notion に保存できなかった変更は画面も元に戻す) */
(function(){
  const DS='44261552-809a-810c-a104-000b3f87c047';
  const COLORS=[
    ['ホワイト','#ffffff',/ホワイト|オフホワイト|アイボリー|生成り?|白(?!湯)|white|ivory/i],
    ['ブラック','#222222',/ブラック|黒|black/i],
    ['グレー','#a9adb2',/グレー|グレイ|チャコール|灰色|gr[ae]y/i],
    ['ベージュ','#dcc7a5',/ベージュ|キャメル|beige/i],
    ['ブラウン','#8a5a3b',/ブラウン|茶色|モカ|brown/i],
    ['ブルー','#5b8fd1',/ブルー|青(?!木|山|葉)|デニム|サックス|水色|blue|denim/i],
    ['ネイビー','#263a66',/ネイビー|紺|navy/i],
    ['グリーン','#5f9b6e',/グリーン|緑(?!茶)|カーキ|オリーブ|green|khaki/i],
    ['イエロー','#f2d35b',/イエロー|黄色?|マスタード|yellow/i],
    ['オレンジ','#ee9a4d',/オレンジ|orange/i],
    ['ピンク','#efa8bb',/ピンク|pink/i],
    ['レッド','#cf4a4a',/レッド|赤|ボルドー|ワインレッド|red/i],
    ['パープル','#9b7fc0',/パープル|紫|ラベンダー|purple/i],
    ['マルチ・柄','linear-gradient(135deg,#efa8bb 33%,#f2d35b 33% 66%,#5b8fd1 66%)',/マルチ|柄物|花柄|multi/i],
  ];
  const HEX=Object.fromEntries(COLORS.map(c=>[c[0],c[1]]));
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const yen=n=>'¥'+Math.round(n).toLocaleString('ja-JP');
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const pid=id=>String(id).replace(/-/g,'');

  let api=null, redraw=()=>{}, recs=null, loading=false, error='', loadedAt=0;
  const chain={}; /* 同じ服の保存は順番に(二重に行を作らない) */
  let pending=0;

  async function load(force){
    if(loading||!api||pending||(!force&&(error||(recs&&Date.now()-loadedAt<5*60e3))))return;
    loading=true;error='';
    try{
      const out={};let start;
      for(let i=0;i<30;i++){
        const j=await api('notion-query-data-sources',{data:{data_source_url:'collection://'+DS,start_cursor:start}});
        for(const row of j.results){
          const key=String(row['アプリID']||'');if(!key.startsWith('wear:'))continue;
          let v={};try{v=JSON.parse(row['メモ']||'{}')}catch(e){}
          const m=String(row.url||'').match(/([0-9a-f]{32})(?:\?|$)/i);
          out[key.slice(5)]={page:m?m[1]:'',base:Math.max(0,Number(v.base)||0),dates:Array.isArray(v.dates)?v.dates.filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)):[],color:HEX[v.color]?v.color:''};
        }
        if(!j.has_more||!j.next_cursor)break;start=j.next_cursor;
      }
      if(!pending){recs=out;loadedAt=Date.now()}
    }catch(e){error=e.message}
    loading=false;redraw();
  }

  const rec=r=>(recs&&recs[pid(r.id)])||{page:'',base:0,dates:[],color:''};
  const total=r=>rec(r).base+rec(r).dates.length;
  function colorOf(r){
    if(rec(r).color)return rec(r).color;
    const hit=COLORS.find(c=>c[2].test(r.name||''));return hit?hit[0]:'';
  }

  /* 変更を画面に出してから Notion に書き、失敗したら元に戻す */
  function save(r,change){
    if(!recs)return;
    const key=pid(r.id), before=rec(r), next=Object.assign({},before,{dates:before.dates.slice()});
    change(next);recs[key]=next;pending++;error='';redraw();
    chain[key]=(chain[key]||Promise.resolve()).then(async()=>{
      const now=recs[key];
      const props={'名前':('着用:'+(r.name||'')).slice(0,200),'アプリID':'wear:'+key,'メモ':JSON.stringify({base:now.base,dates:now.dates,color:now.color})};
      try{
        if(now.page)await api('notion-update-page',{page_id:now.page,properties:props});
        else{
          const j=await api('notion-create-pages',{parent:{data_source_id:DS},pages:[{properties:props}]});
          const page=pid(j.pages[0].id);if(recs[key])recs[key].page=page;
        }
      }catch(e){error='Notion に保存できませんでした: '+e.message;recs[key]=Object.assign({},before,{page:(recs[key]||before).page})}
      pending--;redraw();
    });
  }

  const sw=c=>`<i class="wr-sw" style="background:${HEX[c]||'#eef3f7'}" aria-hidden="true"></i>`;
  const status=()=>error?`<p class="msg bad">${esc(error)}</p><button class="btn small" data-wact="reload">もう一度</button>`:'<p class="muted">着用記録を読み込み中…</p>';

  /* 服の詳細に出す欄 */
  function detail(r){
    setTimeout(()=>load(),0);
    if(!recs)return `<div class="wr-box">${status()}</div>`;
    const x=rec(r), n=total(r), t=today(), month=x.dates.filter(d=>d.slice(0,7)===t.slice(0,7)).length, year=x.dates.filter(d=>d.slice(0,4)===t.slice(0,4)).length;
    const last=x.dates.slice().sort().pop();
    return `<div class="wr-box">${error?`<p class="msg bad">${esc(error)}</p>`:''}
      <div class="wr-nums"><span>今月<b>${month}回</b></span><span>今年<b>${year}回</b></span><span>トータル<b>${n}回</b></span><span>1回あたり<b>${r.price&&n?yen(r.price/n):'−'}</b></span></div>
      <p class="wr-sub">購入金額 ${r.price!=null?yen(r.price):'未入力(「画像・内容を編集」で入れる)'}${last?' ・ 最後に着た日 '+esc(last.replace(/-/g,'/')):''}</p>
      <div class="two"><button class="btn small primary" data-wact="wear" data-id="${esc(r.id)}">今日着た</button><button class="btn small" data-wact="undo" data-id="${esc(r.id)}"${n?'':' disabled'}>1回取り消す</button></div>
      <div class="wr-row"><label>色 <select data-wcolor="${esc(r.id)}"><option value="">${!x.color&&colorOf(r)?'自動: '+esc(colorOf(r)):'未設定'}</option>${COLORS.map(c=>`<option${x.color===c[0]?' selected':''}>${c[0]}</option>`).join('')}</select></label>
      <label>合計回数 <input type="number" min="0" inputmode="numeric" data-wtotal="${esc(r.id)}" value="${n}"></label></div></div>`;
  }

  /* 分析画面。h は一覧側の部品 {name, sub, thumb} */
  let allSleep=false;
  let pick=null; /* {kind:'color'|'sub', v} 選んだ色・アイテムの持ち物を出す */
  function analysis(rows,h){
    setTimeout(()=>load(),0);
    if(!recs)return status();
    const count=f=>{const m=new Map();rows.forEach(r=>{const k=f(r);m.set(k,(m.get(k)||0)+1)});return [...m].sort((a,b)=>b[1]-a[1])};
    const bars=(kind,list,icon)=>{const max=Math.max(1,...list.map(x=>x[1]));return list.map(([k,n])=>{
      const on=pick&&pick.kind===kind&&pick.v===k;
      return `<button class="wr-bar${on?' on':''}" data-wact="pick" data-k="${kind}" data-v="${esc(k)}" aria-expanded="${!!on}">${icon?sw(k):''}<span class="wr-k">${esc(k||'色が未設定')}</span><span class="wr-track"><span style="width:${n/max*100}%"></span></span><b>${n}</b></button>`+
        (on?`<div class="ml-grid wr-grid">${rows.filter(r=>(kind==='color'?colorOf(r):h.sub(r))===k).map(h.cell).join('')}</div>`:'');
    }).join('')};
    const rank=(list,value)=>list.length?`<ol class="wr-rank">${list.slice(0,10).map((r,i)=>`<li><button data-wact="open" data-id="${esc(r.id)}"><b class="wr-no">${i+1}</b>${h.thumb(r)}<span class="wr-k">${esc(h.name(r))}</span><span class="wr-v">${value(r)}</span></button></li>`).join('')}</ol>`:'<p class="muted">「今日着た」を押すと、ここに順位が出ます。</p>';
    const worn=rows.filter(r=>total(r)>0).sort((a,b)=>total(b)-total(a));
    const cheap=rows.filter(r=>total(r)>0&&r.price).sort((a,b)=>a.price/total(a)-b.price/total(b));
    const priced=rows.filter(r=>r.price!=null), sum=priced.reduce((s,r)=>s+r.price,0);
    const cells=list=>`<div class="ml-grid wr-grid">${list.map(h.cell).join('')}</div>`;
    const lastOf=r=>rec(r).dates.slice().sort().pop()||'';
    /* 眠っている服: 3か月着た記録が無い。持ち始めて3か月たっていない服は入れない */
    const d=new Date();d.setMonth(d.getMonth()-3);
    const from=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const sleeping=rows.filter(r=>lastOf(r)<from&&!(r.added&&new Date(r.added)>d)).sort((a,b)=>lastOf(a).localeCompare(lastOf(b))||(b.price||0)-(a.price||0));
    const sleep=sleeping.length?`<p class="wr-sub">3か月着た記録が無い服です(記録を始めたばかりの間は多めに出ます)。</p>
      <div class="ml-grid wr-grid">${(allSleep?sleeping:sleeping.slice(0,10)).map(r=>`<div class="wr-sleep">${h.cell(r)}<button class="wr-let" data-wact="letgo" data-id="${esc(r.id)}" aria-pressed="${r.freq==='手放し候補'}">手放し候補</button></div>`).join('')}</div>
      ${sleeping.length>10?`<button class="btn small wide" data-wact="allsleep">${allSleep?'少なく表示':'すべて見る('+sleeping.length+'点)'}</button>`:''}`:'<p class="muted">ありません。</p>';
    /* 色×アイテム */
    const cols=count(colorOf).map(x=>x[0]), subs=count(h.sub).map(x=>x[0]);
    const at=(sub,c)=>rows.filter(r=>h.sub(r)===sub&&colorOf(r)===c);
    let top=null;subs.forEach(sb=>cols.forEach(c=>{const n=at(sb,c).length;if(c&&n>1&&(!top||n>top.n))top={sb,c,n}}));
    const cross=pick&&pick.kind==='cross'?JSON.parse(pick.v):null;
    const table=`${top?`<p class="wr-sub">一番かぶっているのは「${esc(top.c)}の${esc(top.sb)}」で${top.n}点です。</p>`:''}
      <div class="wr-scroll"><table class="wr-table"><tr><th></th>${cols.map(c=>`<th>${sw(c)}<small>${esc(c||'未設定')}</small></th>`).join('')}</tr>
      ${subs.map(sb=>`<tr><th class="wr-th">${esc(sb)}</th>${cols.map(c=>{const n=at(sb,c).length,v=JSON.stringify([sb,c]);return `<td>${n?`<button data-wact="pick" data-k="cross" data-v="${esc(v)}" aria-pressed="${!!cross&&cross[0]===sb&&cross[1]===c}" aria-label="${esc(sb+' '+(c||'色が未設定')+' '+n+'点')}">${n}</button>`:''}</td>`}).join('')}</tr>`).join('')}</table></div>
      ${cross?`<p class="wr-sub">${esc((cross[1]||'色が未設定')+' × '+cross[0])}</p>${cells(at(cross[0],cross[1]))}`:''}`;
    /* ブランド別 */
    const brands=count(h.brand).sort((a,b)=>(!a[0])-(!b[0])||b[1]-a[1]).map(([k,n])=>{
      const l=rows.filter(r=>h.brand(r)===k), money=l.reduce((s,r)=>s+(r.price||0),0), wears=l.reduce((s,r)=>s+total(r),0);
      const on=pick&&pick.kind==='brand'&&pick.v===k;
      return `<button class="wr-brand${on?' on':''}" data-wact="pick" data-k="brand" data-v="${esc(k)}" aria-expanded="${!!on}"><span class="wr-k">${esc(k||'ブランド未入力')}</span><span>${n}点</span><span>${money?yen(money):'−'}</span><span>${wears}回</span></button>${on?cells(l):''}`;
    }).join('');
    return `${error?`<p class="msg bad">${esc(error)}</p>`:''}
      <div class="wr-nums"><span>持っている数<b>${rows.length}</b></span><span>購入金額の合計<b>${yen(sum)}</b></span><span>着ていない<b>${rows.length-worn.length}</b></span></div>
      ${priced.length<rows.length?`<p class="wr-sub">金額が未入力の ${rows.length-priced.length} 点は、合計と「1回あたり」に入っていません。</p>`:''}
      <h3 class="zone-h"><span>眠っている服</span><span class="num">${sleeping.length}</span></h3>${sleep}
      <h3 class="zone-h"><span>着た回数ランキング</span></h3>${rank(worn,r=>total(r)+'回')}
      <h3 class="zone-h"><span>1回あたりが安いランキング</span></h3>${rank(cheap,r=>yen(r.price/total(r))+'<small>/回</small>')}
      <h3 class="zone-h"><span>色×アイテム</span></h3>${table}
      <h3 class="zone-h"><span>ブランド別</span></h3><div class="wr-brand wr-head"><span class="wr-k">ブランド</span><span>数</span><span>金額</span><span>着た回数</span></div>${brands}
      <h3 class="zone-h"><span>色別の数</span></h3>${bars('color',count(colorOf),true)}
      <h3 class="zone-h"><span>アイテム別の数</span></h3>${bars('sub',count(h.sub),false)}`;
  }

  /* 一覧側から呼ぶ: find は ID から服の行を返す。open は詳細を開く */
  function init(o){
    api=o.api;redraw=o.redraw;
    document.addEventListener('click',e=>{
      const el=e.target.closest&&e.target.closest('[data-wact]');if(!el)return;
      const a=el.dataset.wact, r=el.dataset.id&&o.find(el.dataset.id);
      if(a==='wear'&&r)save(r,x=>x.dates.push(today()));
      else if(a==='undo'&&r)save(r,x=>{if(x.dates.length){x.dates.sort();x.dates.pop()}else x.base=Math.max(0,x.base-1)});
      else if(a==='pick'){const k=el.dataset.k,v=el.dataset.v;pick=pick&&pick.kind===k&&pick.v===v?null:{kind:k,v};redraw()}
      else if(a==='open'&&r)o.open(r);
      else if(a==='letgo'&&r)o.letgo(r);
      else if(a==='allsleep'){allSleep=!allSleep;redraw()}
      else if(a==='reload'){error='';load(true)}
    });
    document.addEventListener('change',e=>{
      const d=e.target.dataset||{};
      if(d.wcolor){const r=o.find(d.wcolor);if(r)save(r,x=>x.color=e.target.value)}
      else if(d.wtotal){const r=o.find(d.wtotal),n=Math.max(0,Math.min(9999,Math.round(Number(e.target.value))||0));if(r)save(r,x=>{x.dates.sort();if(n<x.dates.length)x.dates=x.dates.slice(x.dates.length-n);x.base=n-x.dates.length})}
    });
  }

  const style=document.createElement('style');
  style.textContent=`.wr-box{margin:8px 0;padding:10px;border-radius:12px;background:var(--sunk)}
.wr-nums{display:flex;gap:6px;margin:4px 0}
.wr-nums span{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10px;padding:8px 2px;border-radius:10px;background:var(--surface)}
.wr-nums b{font-size:15px}
.wr-sub{font-size:11px;margin:4px 2px}
.wr-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;font-size:12px}
.wr-row select,.wr-row input{font:inherit;font-size:16px;padding:4px 8px;border-radius:8px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink)}
.wr-row input{width:4.5em}
.wr-bar{display:flex;align-items:center;gap:8px;width:100%;font:inherit;font-size:12px;color:var(--ink);background:none;border:0;padding:5px 2px;text-align:left}
.wr-bar.on{font-weight:800}
.wr-sw{flex:none;width:16px;height:16px;border-radius:5px;border:1px solid var(--line)}
.wr-bar .wr-k{flex:none;width:8.5em;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.wr-track{flex:1;height:8px;border-radius:99px;background:var(--sunk);overflow:hidden}
.wr-track span{display:block;height:100%;border-radius:99px;background:#9fd0ee}
.wr-grid{margin:4px 0 8px}
.wr-rank{list-style:none;margin:0;padding:0}
.wr-rank button{display:flex;align-items:center;gap:8px;width:100%;font:inherit;font-size:12px;color:var(--ink);background:none;border:0;padding:4px 2px;text-align:left}
.wr-no{flex:none;width:1.6em;text-align:center}
.wr-rank button .ml-pic.ml-pic{flex:none;width:40px;height:40px;font-size:18px}
.wr-rank .wr-k{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.wr-v{flex:none;font-weight:800}
.wr-sleep{display:flex;flex-direction:column;gap:3px;min-width:0}
.wr-let{font:inherit;font-size:9px;padding:3px 0;border-radius:99px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}
.wr-let[aria-pressed="true"]{background:#9fd0ee;font-weight:800}
.wr-scroll{overflow-x:auto}
.wr-table{border-collapse:collapse;font-size:11px}
.wr-table th{font-weight:600;padding:3px;text-align:center;vertical-align:bottom}
.wr-table th .wr-sw{display:block;margin:0 auto 2px}
.wr-table th small{display:block;font-size:8px;width:4.6em;margin:0 auto;line-height:1.2}
.wr-table .wr-th{text-align:left;vertical-align:middle;white-space:nowrap;position:sticky;left:0;background:var(--surface)}
.wr-table td{text-align:center;padding:2px;border-top:1px solid var(--line)}
.wr-table td button{font:inherit;font-weight:800;width:32px;height:28px;border:0;border-radius:8px;background:var(--sunk);color:var(--ink)}
.wr-table td button[aria-pressed="true"]{background:#9fd0ee}
.wr-brand{display:flex;gap:6px;width:100%;font:inherit;font-size:12px;color:var(--ink);background:none;border:0;border-bottom:1px solid var(--line);padding:7px 2px;text-align:left}
.wr-brand span{flex:none;width:4.6em;text-align:right}
.wr-brand .wr-k{flex:1;min-width:0;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.wr-brand.on{font-weight:800}
.wr-head{font-size:10px;font-weight:700}`;
  document.head.appendChild(style);
  window.MochiWear={init,detail,analysis};
})();
