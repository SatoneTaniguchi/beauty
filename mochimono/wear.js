/* 服の着用記録と分析。記録は Notion の「好みの設定」の表に、1着1行(アプリID = wear:ページID)で保存する。
   端末の中だけに残る記録は作らない(Notion に保存できなかった変更は画面も元に戻す) */
(function(){
  const DS='44261552-809a-810c-a104-000b3f87c047';
  /* 「好みの設定」の表は着用・買い物・棚卸しで共通なので、読むのは1回にまとめる(buy.js と shelf.js も使う) */
  let shared=null, sharedAt=0;
  window.MochiRows=(api,force)=>{
    if(shared&&!force&&Date.now()-sharedAt<5*60e3)return shared;
    sharedAt=Date.now();
    const job=(async()=>{
      let rows=[],start;
      for(let i=0;i<30;i++){
        const j=await api('notion-query-data-sources',{data:{data_source_url:'collection://'+DS,start_cursor:start}});
        rows=rows.concat(j.results);
        if(!j.has_more||!j.next_cursor)break;start=j.next_cursor;
      }
      return rows;
    })();
    shared=job;job.catch(()=>{if(shared===job)shared=null});
    return job;
  };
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
      const out={};
        for(const row of await window.MochiRows(api,force)){
          const key=String(row['アプリID']||'');if(!key.startsWith('wear:'))continue;
          let v={};try{v=JSON.parse(row['メモ']||'{}')}catch(e){}
          const m=String(row.url||'').match(/([0-9a-f]{32})(?:\?|$)/i);
          out[key.slice(5)]={page:m?m[1]:'',base:Math.max(0,Number(v.base)||0),dates:Array.isArray(v.dates)?v.dates.filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)):[],color:HEX[v.color]?v.color:'',season:SEASONS.includes(v.season)?v.season:'',rep:v.rep===true,repN:Math.max(0,Math.round(Number(v.repN))||0)};
        }
      if(!pending){recs=out;loadedAt=Date.now()}
    }catch(e){error=e.message}
    loading=false;redraw();
  }

  const rec=r=>(recs&&recs[pid(r.id)])||{page:'',base:0,dates:[],color:'',season:''};
  /* 季節: 手で選んだもの → 無ければ名前と種類から。春夏は10〜3月、秋冬は4〜9月に服選びから隠す */
  const SEASONS=['春夏','秋冬','通年'];
  function autoSeason(r){
    const n=(r.name||'')+' '+(r.cat||'');
    if(/半袖|ノースリーブ|タンクトップ|サマー|リネン|サンダル|水着|シアー|冷感|麦わら|かごバッグ|ハーフパンツ|ショートパンツ|ショーパン/.test(n))return '春夏';
    if(/裏起毛|裏ボア|裏フリース|ボア|ファー(?!ス)|中綿|ダウン|(?<!ペチ)コート(?!ン)|ニット|セーター|マフラー|手袋|ブーツ|ヒートテック|フリース|もこもこ|ウール|カシミヤ|ムートン|ベロア|コーデュロイ|ツイード|発熱/.test(n))return '秋冬';
    return '通年';
  }
  const seasonOf=r=>rec(r).season||autoSeason(r);
  const off=r=>{const m=new Date().getMonth()+1, warm=m>=4&&m<=9;return seasonOf(r)===(warm?'秋冬':'春夏')};
  let showOff=false;
  /* 服を選ぶ一覧用。選択中の服は季節外れでも残す */
  function inSeason(rows,chosen){
    setTimeout(()=>load(),0);
    const hidden=rows.filter(r=>off(r)&&!chosen.has(r.id));
    if(!hidden.length)return {list:rows,toggle:''};
    return {list:showOff?rows:rows.filter(r=>!hidden.includes(r)),
      toggle:`<button class="btn small wide" data-wact="season" aria-pressed="${showOff}">${showOff?'シーズンオフの服を隠す':`シーズンオフの服 ${hidden.length}点を隠しています(タップで表示)`}</button>`};
  }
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
      const props={'名前':((now.dates.length||now.base?'着用:':'記録:')+(r.name||'')).slice(0,200),'アプリID':'wear:'+key,'メモ':JSON.stringify({base:now.base,dates:now.dates,color:now.color,season:now.season,rep:!!now.rep,repN:now.repN||0})};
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
      <div class="wr-row wr-count"><label>これまでに着た回数(手で入力) <input type="number" min="0" inputmode="numeric" data-wtotal="${esc(r.id)}" value="${n}" onfocus="this.select()"> 回</label></div>
      <p class="wr-sub">購入金額 ${r.price!=null?yen(r.price):'未入力(「画像・内容を編集」で入れる)'}${last?' ・ 最後に着た日 '+esc(last.replace(/-/g,'/')):''}</p>
      <div class="two"><button class="btn small primary" data-wact="wear" data-id="${esc(r.id)}">今日着た</button><button class="btn small" data-wact="undo" data-id="${esc(r.id)}"${n?'':' disabled'}>1回取り消す</button></div>
      <div class="wr-row"><label>ほかの日に着た <input type="date" class="wr-date" data-wdate="${esc(r.id)}" max="${t}"></label></div>
      <div class="wr-row"><label>色 <select data-wcolor="${esc(r.id)}"><option value="">${!x.color&&colorOf(r)?'自動: '+esc(colorOf(r)):'未設定'}</option>${COLORS.map(c=>`<option${x.color===c[0]?' selected':''}>${c[0]}</option>`).join('')}</select></label><label>季節 <select data-wseason="${esc(r.id)}"><option value="">自動: ${autoSeason(r)}</option>${SEASONS.map(v=>`<option${x.season===v?' selected':''}>${v}</option>`).join('')}</select></label></div></div>`;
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

  /* ===== カテゴリでしぼる(一覧・コーデ・分析で共通) ===== */
  const GROUPS=['アウター','トップス','ワンピース','セットアップ','ボトムス','靴','下着・靴下','その他','バッグ','小物'];
  const BYSUB={'アウター':'アウター','ジャケット':'アウター','Tシャツ・ロンT':'トップス','ニット':'トップス','スウェット':'トップス','カーディガン':'トップス','ワンピース':'ワンピース','ボトムス':'ボトムス','スカート':'ボトムス','靴':'靴','バック':'バッグ','洋服用小物':'小物','アクセサリー':'小物','ヘアアクセサリー':'小物','インナー':'下着・靴下','靴下':'下着・靴下',
    'セットアップ':'セットアップ','ワンピース・袴':'ワンピース','ボトムス・スカート':'ボトムス','靴・中敷き':'靴','靴下・タイツ':'下着・靴下','下着・部屋着':'下着・靴下','バッグ・小物':'小物'};
  let group='', subOf=()=>'';
  const groupOf=r=>{const s=subOf(r);return BYSUB[s]||(/ブラウス|シャツ/.test(r.name||'')?'トップス':'その他')};
  const match=r=>!group||(group.startsWith('s:')?subOf(r)===group.slice(2):groupOf(r)===group);
  function chips(rows,sub){
    subOf=sub;
    const tree=new Map(GROUPS.map(g=>[g,new Set()]));
    rows.forEach(r=>tree.get(groupOf(r)).add(subOf(r)));
    const has=rows.length>0;
    if(group&&has&&!rows.some(match))group='';
    const opt=(v,t)=>`<option value="${v}"${group===v?' selected':''}>${t}</option>`;
    const used=new Set(rows.map(groupOf));
    return `<label class="ml-dd">${group?group.replace(/^s:/,''):'カテゴリ'}<select data-wsel="group" aria-label="カテゴリ">${opt('','すべて')}${GROUPS.filter(g=>used.has(g)).map(g=>`<optgroup label="${g}">${opt(g,g+'ぜんぶ')}${[...tree.get(g)].filter(s=>s&&s!==g).map(s=>opt('s:'+s,s)).join('')}</optgroup>`).join('')}</select></label>`;
  }

  /* ===== コーデのカレンダー =====
     その日に着た服 = 着用記録にその日付がある服。詳細の「今日着た」で足した分もカレンダーに出る */
  let cal=null, edit=null; /* cal={y,m} 表示中の月, edit={date,ids:Set} 組み合わせ中の日 */
  const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const ORDER=['アウター','ジャケット','カーディガン','ワンピース','ワンピース・袴','セットアップ','ニット','トップス','スウェット','Tシャツ・ロンT','その他','インナー','ボトムス','スカート','靴下','靴','バック','洋服用小物','アクセサリー','ヘアアクセサリー','ルームウェア'];
  const jpDay=s=>{const [y,m,d]=s.split('-').map(Number);return `${m}月${d}日(${'日月火水木金土'[new Date(y,m-1,d).getDay()]})`};
  function byDay(list){
    const m=new Map();
    list.forEach(r=>new Set(rec(r).dates).forEach(d=>{if(!m.has(d))m.set(d,[]);m.get(d).push(r)}));
    return m;
  }
  function openDay(date,days){
    edit={date,ids:new Set((days.get(date)||[]).map(r=>r.id))};
    const [y,m]=date.split('-').map(Number);cal={y,m};
  }
  let want=''; /* 記録の読み込み後に開く日 */
  function openToday(){want=today();edit=null}
  /* h = {sub,name,thumb, past:手放した服} */
  function coord(rows,h){
    setTimeout(()=>load(),0);
    if(!recs)return status();
    lastView={rows,h};
    const all=rows.concat(h.past), days=byDay(all), now=today();
    const order=r=>{const i=ORDER.indexOf(h.sub(r));return i<0?99:i};
    if(want){openDay(want,days);want=''}
    if(!cal){const t=new Date();cal={y:t.getFullYear(),m:t.getMonth()+1}}
    const err=error?`<p class="msg bad">${esc(error)}</p>`:'';
    const strip=list=>list.slice().sort((a,b)=>order(a)-order(b)).map(r=>`<span class="co-mini" title="${esc(h.name(r))}">${h.thumb(r)}</span>`).join('');
    if(edit){
      const chosen=all.filter(r=>edit.ids.has(r.id)).sort((a,b)=>order(a)-order(b));
      /* 最近着た組み合わせ(同じ組は1つ)。手放した服を含む組は出さない */
      const seen=new Set(), recent=[];
      [...days.keys()].filter(d=>d!==edit.date).sort().reverse().forEach(d=>{
        const list=days.get(d).filter(r=>rows.includes(r)), key=list.map(r=>r.id).sort().join();
        if(list.length<2||list.length<days.get(d).length||seen.has(key)||recent.length>=6)return;
        seen.add(key);recent.push({d,list});
      });
      const lastWorn=r=>rec(r).dates.slice().sort().pop()||'';
      const bar=chips(rows,h.sub);
      const season=inSeason(rows.filter(match),edit.ids);
      const pool=season.list.sort((a,b)=>lastWorn(b).localeCompare(lastWorn(a))||order(a)-order(b));
      return `${err}<div class="co-top"><button class="btn small" data-wact="co-back">← カレンダー</button><label>日付 <input type="date" id="ml-co-date" value="${edit.date}" max="${now}"></label></div>
        <div class="co-board">${chosen.length?chosen.map(r=>`<button data-wact="co-pick" data-id="${esc(r.id)}" aria-label="${esc(h.name(r))}を外す">${h.thumb(r)}<span>${esc(h.name(r))}</span></button>`).join(''):'<p class="muted">下から服を選んでください。</p>'}</div>
        <button class="btn primary wide" data-wact="co-save">${jpDay(edit.date)}のコーデを保存</button>
        ${recent.length?`<h3 class="zone-h"><span>最近着た組み合わせ</span></h3><div class="co-recent">${recent.map(x=>`<button data-wact="co-use" data-v="${x.d}"><small>${jpDay(x.d)}</small><span class="co-strip">${strip(x.list)}</span></button>`).join('')}</div>`:''}
        <h3 class="zone-h"><span>服を選ぶ</span><span class="num">${chosen.length}点選択中</span></h3>
        ${bar}${season.toggle}
        <div class="ml-grid">${pool.map(r=>`<button class="ml-cell co-cell${edit.ids.has(r.id)?' on':''}" data-wact="co-pick" data-id="${esc(r.id)}" aria-pressed="${edit.ids.has(r.id)}">${h.thumb(r)}<span class="ml-name">${esc(h.name(r))}</span></button>`).join('')}</div>`;
    }
    const bar=chips(all,h.sub);
    const first=new Date(cal.y,cal.m-1,1).getDay(), last=new Date(cal.y,cal.m,0).getDate();
    let grid='日月火水木金土'.split('').map(w=>`<b>${w}</b>`).join('')+'<i></i>'.repeat(first);
    for(let d=1;d<=last;d++){
      const date=ymd(new Date(cal.y,cal.m-1,d)), list=(days.get(date)||[]).filter(match);
      grid+=`<button data-wact="co-day" data-v="${date}" class="${date===now?'now':''}"${date>now?' disabled':''} aria-label="${jpDay(date)} ${list.length}点"><small>${d}</small><span class="co-thumbs">${strip(list.slice(0,4))}</span></button>`;
    }
    return `${err}<button class="btn primary wide" data-wact="co-day" data-v="${now}">今日のコーデを作る</button>${bar}
      <div class="co-month"><button class="btn small" data-wact="co-prev" aria-label="前の月">‹</button><b>${cal.y}年${cal.m}月</b><button class="btn small" data-wact="co-next" aria-label="次の月">›</button></div>
      <div class="co-cal">${grid}</div><p class="wr-sub">日付をタップすると、その日の組み合わせを登録・変更できます。</p>`;
  }
  let lastView=null;
  function coordAct(a,el){
    if(!lastView||!recs)return false;
    const {rows,h}=lastView, days=byDay(rows.concat(h.past)), v=el.dataset.v, id=el.dataset.id;
    if(a==='co-day')openDay(v,days);
    else if(a==='co-back')edit=null;
    else if(a==='co-prev'||a==='co-next'){const t=new Date(cal.y,cal.m-1+(a==='co-next'?1:-1),1);cal={y:t.getFullYear(),m:t.getMonth()+1}}
    else if(a==='co-pick'&&edit)edit.ids.has(id)?edit.ids.delete(id):edit.ids.add(id);
    else if(a==='co-use'&&edit)edit.ids=new Set(days.get(v).map(r=>r.id));
    else if(a==='co-save'&&edit){
      const {date,ids}=edit;edit=null;
      rows.concat(h.past).forEach(r=>{
        const had=rec(r).dates.includes(date), now=ids.has(r.id);
        if(had!==now)save(r,x=>{if(now)x.dates.push(date);else x.dates=x.dates.filter(d=>d!==date)});
      });
    }else return false;
    redraw();return true;
  }

  /* 直近の日数で着た服(新しい順)。[{r, last}] */
  function recent(rows,n){
    setTimeout(()=>load(),0);
    if(!recs)return [];
    const d=new Date();d.setDate(d.getDate()-n+1);
    const from=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    return rows.map(r=>({r,last:rec(r).dates.slice().sort().pop()||''})).filter(x=>x.last>=from).sort((a,b)=>b.last.localeCompare(a.last));
  }

  /* 一覧側から呼ぶ: find は ID から服の行を返す。open は詳細を開く */
  function init(o){
    api=o.api;redraw=o.redraw;
    document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.wsel==='group'){group=e.target.value;redraw()}});
    document.addEventListener('click',e=>{
      const el=e.target.closest&&e.target.closest('[data-wact]');if(!el)return;
      const a=el.dataset.wact, r=el.dataset.id&&o.find(el.dataset.id);
      if(a.startsWith('co-')){coordAct(a,el);return}
      if(a==='rep'){if(r&&recs)save(r,x=>x.rep=!x.rep);return}
      if(a==='rep+'||a==='rep-'){if(r&&recs)save(r,x=>{x.repN=Math.max(0,(x.repN||0)+(a==='rep+'?1:-1));if(a==='rep+')x.rep=true});return}
      if(a==='season'){showOff=!showOff;redraw();return}
      if(a==='wear'&&r)save(r,x=>x.dates.push(today()));
      else if(a==='undo'&&r)save(r,x=>{if(x.dates.length){x.dates.sort();x.dates.pop()}else x.base=Math.max(0,x.base-1)});
      else if(a==='group'){group=el.dataset.v;redraw()}
      else if(a==='pick'){const k=el.dataset.k,v=el.dataset.v;pick=pick&&pick.kind===k&&pick.v===v?null:{kind:k,v};redraw()}
      else if(a==='open'&&r)o.open(r);
      else if(a==='letgo'&&r)o.letgo(r);
      else if(a==='allsleep'){allSleep=!allSleep;redraw()}
      else if(a==='reload'){error='';load(true)}
    });
    document.addEventListener('change',e=>{
      const d=e.target.dataset||{};
      if(e.target.id==='ml-co-date'){const v=e.target.value;if(edit&&v&&v<=today()&&lastView){openDay(v,byDay(lastView.rows.concat(lastView.h.past)));redraw()}return}
      if(d.wdate){const r=o.find(d.wdate),v=e.target.value;if(r&&v&&v<=today())save(r,x=>{if(!x.dates.includes(v))x.dates.push(v)});return}
      if(d.wseason){const r=o.find(d.wseason);if(r)save(r,x=>x.season=e.target.value)}
      else if(d.wcolor){const r=o.find(d.wcolor);if(r)save(r,x=>x.color=e.target.value)}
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
.wr-row input[type=number]{width:5em;min-height:40px;text-align:center}
.wr-count label{display:flex;align-items:center;gap:6px}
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
.wr-row input.wr-date{width:auto}
.co-month{display:flex;justify-content:space-between;align-items:center;margin:10px 0 6px}
.co-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}
.co-cal>b{font-size:10px;text-align:center}
.co-cal>button{display:flex;flex-direction:column;align-items:stretch;gap:1px;min-height:58px;padding:2px;font:inherit;color:var(--ink);background:var(--sunk);border:1.5px solid transparent;border-radius:8px}
.co-cal>button.now{border-color:#7cc3ea}
.co-cal>button:disabled{opacity:.35}
.co-cal small{font-size:9px;text-align:left}
.co-thumbs{display:grid;grid-template-columns:1fr 1fr;gap:1px}
.co-mini{display:block;min-width:0}
.co-mini .ml-pic.ml-pic{width:100%;height:auto;aspect-ratio:1;border-radius:4px;font-size:10px}
.co-mini svg{width:80%;height:80%}
.co-top{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px}
.co-top input{font:inherit;font-size:16px;padding:4px 8px;border-radius:8px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink)}
.co-board{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;min-height:90px;margin:8px 0;padding:10px;border-radius:14px;background:var(--sunk)}
.co-board button{width:84px;font:inherit;font-size:10px;color:var(--ink);background:none;border:0;padding:0}
.co-board .ml-pic.ml-pic{width:84px;height:84px;background:var(--surface)}
.co-board span:not(.ml-pic){display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.co-recent{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}
.co-recent button{flex:none;font:inherit;color:var(--ink);background:var(--sunk);border:0;border-radius:10px;padding:6px}
.co-recent small{display:block;font-size:10px;text-align:left}
.co-strip{display:flex;gap:3px}.co-strip .co-mini{width:38px}
.co-cell.on .ml-pic{outline:2px solid #3198d2;outline-offset:-2px}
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
  window.MochiWear={rep:r=>!!rec(r).rep,
    /* 詳細の「リピあり」ボタン(服以外の物でも使う) */
    repN:r=>rec(r).repN||0,
    /* 持ち物に戻した(買い直した)時に1回足す */
    repeated:r=>{if(recs)save(r,x=>{x.rep=true;x.repN=(x.repN||0)+1})},
    repButton:r=>{setTimeout(()=>load(),0);const on=!!rec(r).rep, n=rec(r).repN||0, off_=recs?'':' disabled';return `<div class="ml-reprow"><button class="btn small${on?' primary':''}" data-wact="rep" data-id="${esc(r.id)}" aria-pressed="${on}"${off_}>${on?'✓ リピあり':'リピあり'}</button><span class="lbl">リピ回数</span><div class="stepper"><button data-wact="rep-" data-id="${esc(r.id)}" aria-label="1回減らす"${n?off_:' disabled'}>−</button><span class="num">${n}</span><button data-wact="rep+" data-id="${esc(r.id)}" aria-label="1回増やす"${off_}>+</button></div></div>`},picked:()=>group.replace(/^s:/,''),clear:()=>{group=''},inSeason,init,detail,analysis,coord,openToday,chips,match,recent};
})();
