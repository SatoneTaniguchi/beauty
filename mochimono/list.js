/* Notion の「want to ＆ property list」をそのまま表示・更新する画面(持ち物・メイク・洋服・欲しい物)。
   データの本体は Notion。端末には表示を速くするための写しだけを持つ。 */
(function(){
  const API='https://mochimono-api.fituni19taniguchi.workers.dev/', CACHE='mochimono-list', IMG='mochimono-listimg3';
  /* Amazon の画像は URL が商品番号で決まるので、サーバーに聞かずに出せる */
  const amazon=u=>{const m=/^https?:\/\/(?:www\.)?amazon\.co\.jp\/.*?(?:dp|gp\/product)\/([A-Z0-9]{10})/.exec(u||'');return m?`https://images-na.ssl-images-amazon.com/images/P/${m[1]}.09.LZZZZZZZ.jpg`:''};
  const BIG={1:'食べもの',2:'キッチン用品',3:'メイク',4:'スキンケア',5:'ヘア・ボディ',6:'服・身につける',7:'日用品',8:'インテリア',9:'未分類',99:'趣味・その他'};
  const ICON={1:'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M8 20h8"/><path d="M9 4v3M13 3v4"/></svg>',2:'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><path d="M2 12h3M19 12h3M8 10a4 3 0 0 1 8 0"/></svg>',3:'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 13h6v8H9z"/><path d="M10 13V7l4-3v9"/></svg>',4:'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v4H9z"/><rect x="6" y="7" width="12" height="14" rx="3"/></svg>',5:'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 10h8v9a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z"/><path d="M12 10V5h-3M12 5h3"/></svg>',6:'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4L3 7l2 4 2-1v10h10V10l2 1 2-4-6-3a3 3 0 0 1-6 0z"/></svg>',7:'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="9" cy="7" rx="5" ry="3"/><path d="M4 7v10c0 1.7 2.2 3 5 3s5-1.3 5-3V7M14 17h6V7"/></svg>',8:'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3"/><path d="M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v6H3z"/><path d="M6 18v2M18 18v2"/></svg>',9:'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>'};
  const FREQS=['1軍','2軍','ストック','手放し候補'];
  /* カテゴリは 大きな枠 → 細かい枠 の順に選ぶ。[表示名, Notionの種類, 細かい種類(省略時は表示名)] */
  const PICK=Object.entries({
    'メイク':['メイク用品',['ベースメイク','アイブロウ','マスカラ','カラコン','アイシャドウ','アイライナー','ハイライト・チーク・シェーディング','リップ',['まつ毛美容液・目元ケア','スペシャルケア'],'メイク道具','ネイル',['香水・フレグランス','香水']]],
    'スキンケア':['バス用品',['洗顔・クレンジング','化粧水・美容液','乳液・バーム',['パック・角質ケア','スペシャルケア']]],
    'ヘア・ボディ':['バス用品',['ヘアオイル・ワックス',['シャンプー・ボディソープ','シャンプー・トリートメント・ボディソープ'],'ヘアカラー',['美容家電・グッズ','美容グッズ'],['お風呂・タオル','バスルーム日用品']]],
    '服':['洋服',['Tシャツ・ロンT','ニット','スウェット','カーディガン','ジャケット','アウター','ワンピース','セットアップ','スカート','ボトムス','インナー','ルームウェア','靴下','靴',['バッグ','バック'],'アクセサリー','ヘアアクセサリー',['服の小物','洋服用小物'],'その他']],
    'キッチン用品':['キッチン',['調理器具','食器',['消耗品・保存','キッチン日用品']]],
    '食べもの':['キッチン',['調味料','インスタント・レトルト','冷凍食品','惣菜','だし汁・スープの素','生物','野菜','乾物','粉物','おやつ','飲み物','料理したもの']],
    '日用品':['日用品',[['収納','収納用のもの'],'掃除用品','生活用品',['衛生・くすり','医用品'],'文具・DIY',['その他','その他日用品']]],
    'インテリア':['インテリア',['家具','寝具','ラグ・カーテン',['ルームフレグランス・アロマ','ルームフレグランス'],['家電','電化製品','日用品'],['スマホ・ガジェット','スマホ・ガジェット','日用品'],'リメイク']],
    '趣味・その他':['日用品',['趣味・その他']]
  }).map(([g,[type,l]])=>[g,l.map(x=>{const [label,v,t]=Array.isArray(x)?x:[x];return [label,(t||type)+'|'+(v||label)]})]);
  const DEFBIG={makeup:'メイク',skin:'スキンケア',clothes:'服',kitchen:'キッチン用品',daily:'日用品',home:'インテリア',other:'趣味・その他'};
  const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
  const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const data=read(CACHE,{});           // {状態:{rows,t}}
  let imgs=read(IMG,{});               // {ページID:{u,t,temp}}
  const loading={}, errors={};
  let picking2=null, draft=null, saving=false, sel=null, selSpot='', q='', freq='', adding=false, cur='all', note='';
  const token=()=>{try{return localStorage.getItem('mochimono-token')||''}catch(e){return''}};
  async function api(tool,input){
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','x-app-token':encodeURIComponent(token())},body:JSON.stringify({tool,input})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error||('エラー '+r.status));
    return j;
  }
  const redraw=()=>{const a=document.activeElement;if(a&&/^ml-/.test(a.id)&&/^(INPUT|SELECT)$/.test(a.tagName)){if(document.getElementById('ml-body'))paint();return}if(window.mochiRender)window.mochiRender()};
  /* 入力中は画面全体を描き直さず、一覧だけ差し替える */
  const paint=()=>{const el=document.getElementById('ml-body');if(el){el.innerHTML=body(cur);watch()}else if(window.mochiRender)window.mochiRender()};

  /* 「捨てた」物の印。サーバーは持ち物リストの行を消さないので、Notion の保管場所にこの印を付けて過去へ移し、
     アプリでは出さない(Notion で印を外せば戻る) */
  const GONE='削除';
  async function load(status,force){
    const c=data[status];
    if(loading[status]||!token()||(!force&&(errors[status]||(c&&Date.now()-c.t<5*60e3&&!c.rows.some(r=>r.created===undefined)))))return;
    loading[status]=true;errors[status]='';
    try{
      let rows=[],start;const began=Date.now();
      for(let i=0;i<30;i++){
        const j=await api('list-query',{status,start_cursor:start});
        rows=rows.concat(j.results.filter(r=>!(r.places||[]).includes(GONE)));
        if(!j.has_more||!j.next_cursor)break;start=j.next_cursor;
      }
      /* 読み込みの間(と直前)にアプリで変えた内容は、取ってきた古い内容より優先する */
      rows=rows.map(r=>{const m=moved[r.id];return m&&m.t>began-60e3?Object.assign(r,m.v):r}).filter(r=>!r.status||r.status===status);
      data[status]={rows,t:Date.now()};keep(CACHE,data);
    }catch(e){errors[status]=e.message}
    loading[status]=false;redraw();
  }
  const moved={};
  const touch=(r,keys)=>{const v=(moved[r.id]&&moved[r.id].v)||{};keys.forEach(k=>v[k]=Array.isArray(r[k])?r[k].slice():r[k]);moved[r.id]={t:Date.now(),v}};
  let past=false; /* 過去フォルダ(Notion のステータス「捨てた」)を見ている */
  const statusOf=k=>k==='want'?'欲しい！':past?'捨てた':'持ち物リスト';
  const nameOf=r=>(r.short||r.name||'').trim()||'(名前なし)';
  /* タブと大分類の番号。'all' はすべて */
  const CATS={makeup:[3],skin:[4,5],clothes:[6],kitchen:[2],daily:[7],home:[8],other:[99],sort:[9]};
  const TITLE={all:'持ち物',makeup:'メイク',skin:'スキン・ヘア',clothes:'服',kitchen:'キッチン用品',daily:'日用品',home:'インテリア',want:'欲しい物',other:'趣味・その他',sort:'仕分け確認',where:'所在一覧'};
  const hasFreq=k=>k==='makeup'||k==='skin';
  const big=r=>parseInt(r.cat,10)||9;
  const subName=r=>String(r.cat||'').split('｜')[1]||'その他';
  function rowsFor(k){
    let rows=((data[statusOf(k)]||{}).rows||[]).filter(r=>!(r.places||[]).includes('削除')&&(!r.status||r.status===statusOf(k)));
    if(CATS[k])rows=rows.filter(r=>CATS[k].includes(big(r)));
    if((k==='all'||k==='where')&&!past)rows=rows.filter(r=>big(r)!==1||(k==='where'&&(r.places||[]).some(p=>/^ラック収納箱/.test(p)))); /* 食べものは食材タブに出す。収納箱に入れた物は所在一覧にも出す */
    if(k==='clothes'&&!past&&!report&&loc)rows=rows.filter(r=>homeOf(r)===(loc==='here'?'':loc));
    if(freq&&hasFreq(k))rows=rows.filter(r=>(r.freq||'未設定')===freq);
    if(q){const n=q.toLowerCase();rows=rows.filter(r=>(r.name+' '+brandOf(r)+' '+r.cat+' '+r.places.join(' ')).toLowerCase().includes(n))}
    return rows;
  }

  /* 画像: Notion のページに貼ってある画像 → 無ければ商品検索(images.js) → 絵文字 */
  const fresh=c=>c&&Date.now()-c.t<(c.temp?50*60e3:c.u?7*864e5:10*60e3);
  function pic(r){
    /* 食べ物で写真が無い時はイラスト。注文の履歴から入った物(購入日がある)だけ写真を出す */
    const food=big(r)===1&&window.MochiFoodIcon&&window.MochiFoodIcon(nameOf(r));
    const glyph=`<span class="ml-pic glyph${food?' food':''}" aria-hidden="true">${food||ICON[big(r)]||ICON[9]}</span>`;
    if(r.thumb)return `<img class="ml-pic" data-mthumb="${esc(r.id)}" src="${esc(API+r.thumb)}" alt="" loading="lazy">`;
    if(/^https:\/\//.test(r.cover||''))return `<img class="ml-pic" data-mcover="${esc(r.id)}" src="${esc(r.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
    if(big(r)===1&&!r.bought)return glyph;
    const c=imgs[r.id];
    const az=!(c&&c.skip)&&amazon(r.link);
    if(az&&!fresh(c))return `<img class="ml-pic" data-maz="${esc(r.id)}" src="${esc(az)}" alt="" loading="lazy">`;
    if(!fresh(c))return glyph.replace('<span ',`<span data-mimg="${esc(r.id)}" `);
    if(c.u)return `<img class="ml-pic" data-mbroken="${esc(r.id)}" src="${esc(c.u)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
    const b=big(r);
    if(window.MochiImg&&(b===3||b===4||b===6)){const h=window.MochiImg.show(nameOf(r).slice(0,40),b===6?'clothes':'makeup',glyph);return h===glyph?glyph:`<span class="ml-pic">${h}</span>`}
    return glyph;
  }
  let io=null, wait=null, running=0;
  const queue=new Set(), inflight=new Set();
  /* 表示できた画像を小さくして Cloudflare に保存し、次からはそれを出す */
  const thumbQueue=[], thumbTried=new Set(); let thumbBusy=false, thumbOff=false;
  function wantThumb(img){
    const d=img&&img.dataset, id=d&&(d.mcover||d.mbroken||d.maz);
    if(!id||thumbOff||thumbTried.has(id)||img.naturalWidth<=1)return;
    thumbTried.add(id);thumbQueue.push(id);pumpThumbs();
  }
  const small=(data,type,lips)=>new Promise((ok,ng)=>{
    const im=new Image();
    im.onload=()=>{
      /* LIPS の横長の画像は、左の商品の所だけにする */
      const w=lips&&im.width>=im.height*1.6?im.height:im.width, k=Math.min(1,160/Math.max(w,im.height));
      const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(im.height*k));
      const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,w,im.height,0,0,c.width,c.height);
      ok(c.toDataURL('image/jpeg',.78).split(',')[1]);
    };
    im.onerror=()=>ng(new Error('画像を開けません'));
    im.src=`data:${type};base64,${data}`;
  });
  async function pumpThumbs(){
    if(thumbBusy)return;thumbBusy=true;
    while(thumbQueue.length&&!thumbOff&&token()){
      if(saving){await new Promise(s=>setTimeout(s,1000));continue}
      const id=thumbQueue.shift(), r=find(id);if(!r)continue;
      try{
        const a=await api('thumb-source',{page_id:id,noLink:!!(imgs[id]&&imgs[id].skip)});
        if(a.unset){thumbOff=true;break}
        if(!a.data)continue;
        const b=await api('thumb-put',{page_id:id,data:await small(a.data,a.type,/lipscosme\.com\//.test(r.link)),src:a.src});
        if(b.thumb){r.thumb=b.thumb;keep(CACHE,data)}
      }catch(e){if(/unknown tool/.test(e.message))thumbOff=true}
    }
    thumbBusy=false;
  }
  document.addEventListener('load',e=>wantThumb(e.target),true);
  document.addEventListener('error',e=>{const id=e.target&&e.target.dataset&&e.target.dataset.mthumb;if(!id)return;const r=find(id);if(r){delete r.thumb;keep(CACHE,data);paint()}},true);
  function watch(){
    const els=document.querySelectorAll('[data-mimg]');if(!els.length)return;
    if(!('IntersectionObserver'in window))return;
    if(io)io.disconnect();
    /* 画面の少し先まで、早めに取っておく */
    io=new IntersectionObserver(es=>{es.forEach(e=>{const id=e.target.dataset.mimg;if(e.isIntersecting&&!inflight.has(id)){queue.add(id);io.unobserve(e.target)}});clearTimeout(wait);wait=setTimeout(pump,50)},{rootMargin:'1500px'});
    els.forEach(el=>io.observe(el));
  }
  function pump(){while(running<3&&queue.size&&token())fetchImgs()}
  async function fetchImgs(){
    running++;
    const ids=[...queue].slice(0,5);ids.forEach(i=>{queue.delete(i);inflight.add(i)});
    try{
      const items=ids.map(id=>{const r=find(id);return {id,link:r&&!(imgs[id]&&imgs[id].skip)?r.link:''}});
      /* ids は更新前の中継サーバー向け。お店の商品ページがある物だけを頼む */
      const old=items.filter(x=>/^https?:\/\/[^/]*(amazon\.co\.jp|shopping\.yahoo\.co\.jp|lohaco\.yahoo\.co\.jp|rakuten\.co\.jp|lipscosme\.com|cosme\.(net|com)|muji\.com|daisonet\.com|shein\.com|ikea\.com|zozo\.jp)[/?]/.test(x.link||'')).map(x=>x.id);
      const j=await api('list-images',{items,ids:old});
      Object.entries(j.images||{}).forEach(([id,v])=>{
        imgs[id]={u:v.u,temp:v.temp,t:Date.now()};
        const r=find(id);if(r)document.querySelectorAll(`[data-mimg="${id}"]`).forEach(el=>el.outerHTML=pic(r));
        if(r&&r.thumb&&sel===id&&!draft)paint();
      });
      const n=Object.keys(imgs);if(n.length>1500)n.slice(0,500).forEach(k=>delete imgs[k]);
      keep(IMG,imgs);
    }catch(e){}
    ids.forEach(i=>inflight.delete(i));running--;pump();
  }

  /* 詳細に出す大きい画像 */
  function src(r){
    if(/^https:\/\//.test(r.cover||''))return r.cover;
    if(big(r)===1&&!r.bought)return '';
    const c=imgs[r.id];
    return (c&&fresh(c)&&c.u)||(!(c&&c.skip)&&amazon(r.link))||(r.thumb?API+r.thumb:'');
  }
  const bigPic=u=>u?`<button class="ml-big" data-mact="zoom" data-v="${esc(u)}" aria-label="画像を拡大"><img src="${esc(u)}" alt="" referrerpolicy="no-referrer"><span>タップで拡大</span></button>`:'';
  /* 本文の写真(2枚目以降のスウォッチなど)。Notion の画像URLは1時間で切れるので、30分で読み直す */
  const gallery={};let tidy='';
  function loadPhotos(id){
    const g=gallery[id];
    if(g&&(g.loading||Date.now()-g.t<30*60e3))return;
    gallery[id]={list:(g&&g.list)||[],t:Date.now(),loading:true};
    api('list-photos',{page_id:id}).then(j=>{gallery[id]={list:j.photos||[],t:Date.now()};if((gallery[id].list.length))redraw()})
      .catch(()=>{gallery[id]={list:[],t:Date.now()-29*60e3}}); /* 読めない時は1分後にまた試せる */
  }
  function photosH(r){
    setTimeout(()=>loadPhotos(r.id),0);
    const l=(gallery[r.id]||{}).list||[];
    if(!l.length||(l.length<2&&tidy!==r.id))return '';
    const on=tidy===r.id;
    return `<div class="ml-photos">${l.map((p,i)=>`<span class="ml-photo"><button data-mact="zoom" data-v="${esc(p.u)}" aria-label="写真${i+1}を拡大"><img src="${esc(p.u)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>${on?`<button class="ml-photo-x" data-mact="photodel" data-id="${esc(r.id)}" data-v="${esc(p.block)}" aria-label="写真${i+1}を消す">×</button>`:''}</span>`).join('')}</div>
      <button class="btn small" data-mact="phototidy" data-id="${esc(r.id)}" aria-pressed="${on}">${on?'整理を終わる':`写真を整理(${l.length}枚)`}</button>`;
  }
  async function photoDel(r,block){
    if(!confirm('この写真を消しますか?(Notion のページからも消えます)'))return;
    const g=gallery[r.id];if(!g)return;
    const before=g.list;g.list=before.filter(p=>p.block!==block);redraw();
    try{
      await api('list-photo-remove',{page_id:r.id,block});
      /* 一覧の小さい画像が、消した写真のままにならないように取り直す */
      delete imgs[r.id];keep(IMG,imgs);redraw();
    }catch(e){g.list=before;redraw();window.MochiToast&&MochiToast('消せませんでした: '+e.message)}
  }
  /* 写真の拡大: 2本指で広げる・なぞって動かす・タップで拡大と元の大きさを切り替える */
  function zoom(u){
    const d=document.createElement('div');d.className='ml-zoom';
    d.innerHTML=`<img src="${esc(u)}" alt="" referrerpolicy="no-referrer" draggable="false"><p>2本指で拡大 ・ タップで切り替え</p><button type="button">閉じる</button>`;
    const img=d.querySelector('img'), at=new Map();let k=1,x=0,y=0,moved=0,start=0;
    const mid=()=>{const l=[...at.values()];return {x:l.reduce((a,p)=>a+p.x,0)/l.length,y:l.reduce((a,p)=>a+p.y,0)/l.length}};
    const span=()=>{const [a,b]=[...at.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
    /* 画面の点 c を動かさずに n 倍にする。写真が画面の外へ行きすぎないようにする */
    const to=(n,c)=>{n=Math.max(1,Math.min(8,n));const cx=c.x-innerWidth/2,cy=c.y-innerHeight/2;x=cx-(cx-x)*n/k;y=cy-(cy-y)*n/k;k=n;draw()};
    const draw=()=>{
      const mx=Math.max(0,(img.offsetWidth*k-innerWidth)/2), my=Math.max(0,(img.offsetHeight*k-innerHeight)/2);
      x=Math.max(-mx,Math.min(mx,x));y=Math.max(-my,Math.min(my,y));
      img.style.transform=`translate(${x}px,${y}px) scale(${k})`};
    d.addEventListener('pointerdown',e=>{if(e.target.tagName==='BUTTON')return;e.preventDefault();if(!at.size){moved=0;start=Date.now()}at.set(e.pointerId,{x:e.clientX,y:e.clientY});try{d.setPointerCapture(e.pointerId)}catch(z){}});
    d.addEventListener('pointermove',e=>{if(!at.has(e.pointerId))return;
      const m=mid(), w=at.size>1?span():0;
      at.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const n=mid();x+=n.x-m.x;y+=n.y-m.y;moved+=Math.hypot(n.x-m.x,n.y-m.y);
      if(w){moved+=99;to(k*span()/w,n)}else draw()});
    const outside=e=>{const r=img.getBoundingClientRect();return e.clientY<r.top||e.clientY>r.bottom};
    const up=e=>{if(!at.delete(e.pointerId)||at.size)return;
      if(e.type==='pointerup'&&moved<8&&Date.now()-start<500){if(k===1&&outside(e))return;if(k>1){k=1;x=y=0;draw()}else to(3,{x:e.clientX,y:e.clientY})}};
    d.addEventListener('pointerup',up);d.addEventListener('pointercancel',up);
    ['touchmove','gesturestart','gesturechange'].forEach(t=>d.addEventListener(t,e=>e.preventDefault(),{passive:false}));
    d.querySelector('button').onclick=()=>d.remove();
    /* 写真の外の黒い所を押しても閉じる */
    d.addEventListener('click',e=>{e.stopPropagation();if(e.target.tagName!=='BUTTON'&&k===1&&moved<8&&outside(e))d.remove()});
    document.body.appendChild(d);
  }
  const smallOpts=(g,cur,empty)=>`<option value="">${g?empty:'先に大きな枠を選ぶ'}</option>`+((PICK.find(x=>x[0]===g)||[0,[]])[1]).map(([l,v])=>`<option value="${v}"${cur===v?' selected':''}>${l}</option>`).join('');
  const pick2=(id,attr,cur,empty,def)=>{const g=(PICK.find(x=>x[1].some(y=>y[1]===cur))||[def||''])[0];
    return `<select data-mbig="${id}" data-empty="${empty}" aria-label="大きな枠"><option value="">${empty}</option>${PICK.map(([n])=>`<option${n===g?' selected':''}>${n}</option>`).join('')}</select><select id="${id}" ${attr} aria-label="細かい枠">${smallOpts(g,cur,'細かい枠を選ぶ')}</select>`};
  function editForm(r){
    const f=(k,label,type,extra='')=>`<div class="field"><label for="ml-e-${k}">${label}</label><input type="${type}" id="ml-e-${k}" data-mf="${k}" value="${esc(draft[k])}" autocomplete="off"${extra}></div>`;
    const preview=draft.photo?'data:image/jpeg;base64,'+draft.photo:draft.imageUrl&&/^https:\/\//.test(draft.imageUrl)?draft.imageUrl:'';
    return `<div class="ml-edit">
      ${f('name','名前','text')}
      ${f('brand','ブランド','text')}
      <div class="field"><label for="ml-e-kind">種類(いま: ${esc(subName(r))})</label>${pick2('ml-e-kind','data-mf="kind"',draft.kind,'変えない')}</div>
      ${f('price','価格','number',' inputmode="numeric" min="0"')}
      ${r.shop!==undefined?f('shop','購入元','text',' list="ml-shops" placeholder="例: 楽天市場、無印良品"')+`<datalist id="ml-shops">${shopList().map(s=>`<option value="${esc(s)}">`).join('')}</datalist>`:''}
      ${f('url','商品ページのURL','url')}
      ${r.bought!==undefined?f('bought','購入日','date'):''}
      <span class="lbl">写真</span>${preview?bigPic(preview):''}
      <div class="field"><label for="ml-e-photo">写真を選ぶ(撮る)</label><input type="file" id="ml-e-photo" accept="image/*"></div>
      <button class="btn small" data-mact="ysearch"${draft.searching?' disabled':''}>${draft.searching?'探しています…':'Yahooで探す'}</button>
      ${draft.found?(draft.found.length?`<div class="ml-found">${draft.found.map(u=>`<button data-mact="ypick" data-v="${esc(u)}" aria-pressed="${draft.imageUrl===u}" aria-label="この画像を使う"><img src="${esc(u)}" alt="" referrerpolicy="no-referrer"></button>`).join('')}</div><a class="ml-credit" href="https://developer.yahoo.co.jp/attribution/" target="_blank" rel="noopener">Web Services by Yahoo! JAPAN</a>`:`<p class="msg">見つかりませんでした。名前やブランドを直して、もう一度探せます。</p>`):''}
      ${f('imageUrl','または画像のURL','url')}
      ${r.cover&&!draft.removeImage?`<button class="btn small" data-mact="noimg">付けた画像を外す</button>`:''}
      ${note?`<p class="msg bad">${esc(note)}</p>`:''}
      <div class="two"><button class="btn" data-mact="cancel"${saving?' disabled':''}>やめる</button><button class="btn primary" data-mact="apply" data-id="${esc(r.id)}"${saving?' disabled':''}>${saving?'保存中…':'保存する'}</button></div></div>`;
  }
  const startDraft=r=>({id:r.id,name:r.name,brand:r.brand||'',kind:'',places:r.places.join('、'),price:r.price==null?'':String(r.price),url:r.link,imageUrl:'',photo:'',removeImage:false,shop:r.shop||'',bought:r.bought?String(r.added).slice(0,10):''});
  const SHOPLIST=['Amazon','楽天市場','Yahoo!ショッピング','Qoo10','ZOZOTOWN','ドラッグストア','100均'];
  const shopList=()=>[...new Set(Object.values(data).flatMap(x=>x.rows.map(r=>r.shop)).filter(Boolean).concat(SHOPLIST))];
  const todayStr=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  /* サーバーが購入日に対応している時だけ、入力欄を出す */
  const canBuy=()=>Object.values(data).some(x=>x.rows.some(r=>r.bought!==undefined));
  /* 手で選ぶための Yahoo!ショッピング検索(勝手には付けない) */
  async function ysearch(){
    const d=draft;d.searching=true;note='';paint();
    try{
      const j=await api('yahoo-image-search',{query:[d.brand,d.name].join(' ').trim(),genre:(d.kind?d.kind.startsWith('メイク用品'):big(find(d.id)||{})===3)?'makeup':'',hits:8});
      if(j.unset)note='Yahoo の ID がサーバーに登録されていません';
      else d.found=j.images||[];
    }catch(e){note='検索できませんでした: '+e.message}
    d.searching=false;if(draft===d)paint();
  }
  /* 写真は長い辺 1200px の JPEG に縮めて送る */
  function shrink(file){
    return new Promise((ok,ng)=>{
      const u=URL.createObjectURL(file), im=new Image();
      im.onload=()=>{const k=Math.min(1,1200/Math.max(im.width,im.height)), c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
        const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.82).split(',')[1])};
      im.onerror=()=>{URL.revokeObjectURL(u);ng(new Error('この写真は読み込めませんでした'))};
      im.src=u;
    });
  }
  async function apply(r){
    const d=draft, before=startDraft(r), body={page_id:r.id};
    ['name','brand','price','url','shop'].forEach(k=>{if(d[k].trim()!==before[k])body[k]=d[k].trim()});
    if(d.bought!==before.bought)body.bought=d.bought;
    if(d.kind){const [type,sub]=d.kind.split('|');body.type=type;body.sub=sub}
    if(d.photo)body.photo=d.photo;else if(d.imageUrl.trim())body.imageUrl=d.imageUrl.trim();else if(d.removeImage)body.removeImage=true;
    if(Object.keys(body).length===1){draft=null;more='';paint();return}
    saving=true;note='';paint();
    try{
      /* Notion が混み合っている時(429)は、少し待って自動でやり直す */
      let j;
      for(let n=0;;n++){
        try{j=await api('list-edit',body);break}
        catch(e){
          if(n>=4||!/429|rate.?limit/i.test(e.message))throw e;
          note='混み合っているので、自動でやり直しています…';paint();
          await new Promise(s=>setTimeout(s,[3,6,12,20][n]*1000));
        }
      }
      note='';
      const rows=data[r.status].rows, i=rows.findIndex(x=>x.id===r.id);
      if(i>=0)rows[i]=j.row;
      if(body.url!==undefined||body.removeImage){delete imgs[r.id];keep(IMG,imgs)}
      keep(CACHE,data);draft=null;more='';
    }catch(e){note='保存できませんでした: '+e.message}
    saving=false;redraw();
  }
  const HEART='<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-8-4.8-8-10.6A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.4C20 15.2 12 20 12 20z"/></svg>';
  const rateH=r=>`<span class="lbl">評価</span><div class="ml-rate">${[1,2,3,4,5].map(n=>`<button data-mact="rate" data-id="${esc(r.id)}" data-v="${n}" class="${n<=(r.rating||0)?'on':''}" aria-label="評価${n}" aria-pressed="${r.rating===n}">${HEART}</button>`).join('')}</div>
    <textarea class="ml-q ml-memo" data-mmemo="${esc(r.id)}" rows="2" placeholder="感想(また買う? 使い心地など)" aria-label="感想">${esc(r.memo||'')}</textarea>`;
  /* 食べ物のレビュー: ブランドがある物・注文の履歴から入った物は、3つから選ぶ(保存は評価のハート 5・3・1) */
  const TASTE=[[5,'また買う'],[3,'ふつう'],[1,'もういい']];
  const reviewable=r=>!!(r.bought||brandOf(r)||r.rating||r.memo);
  const tasteOf=r=>!r.rating?'未評価':r.rating>=4?'また買う':r.rating>=2?'ふつう':'もういい';
  const tasteH=r=>`<span class="lbl">評価</span><div class="fcats multi">${TASTE.map(([n,l])=>`<button data-mact="rate" data-id="${esc(r.id)}" data-v="${n}" aria-pressed="${r.rating===n}">${l}</button>`).join('')}</div>
    <textarea class="ml-q ml-memo" data-mmemo="${esc(r.id)}" rows="2" placeholder="感想(味・また買う? など)" aria-label="感想">${esc(r.memo||'')}</textarea>`;
  /* ブランド: 欄に書いてあればそれ、無ければ「商品名／ブランド」「ブランド / 商品名」の形から読む */
  function brandOf(r){
    if(r.brand)return r.brand;
    const n=String(r.name||''),i=n.lastIndexOf('／');
    if(i>0)return n.slice(i+1).trim();
    const m=n.match(/^([^\/]{1,30}?) \/ /);return m?m[1].trim():'';
  }
  /* ブランドを別に出すので、名前からは外す */
  function itemName(r){
    const b=brandOf(r);let n=nameOf(r);
    if(b){n=n.split('／'+b).join('');if(n.startsWith(b+' / '))n=n.slice(b.length+3);else if(n.startsWith(b+' '))n=n.slice(b.length+1)}
    return n.trim()||nameOf(r);
  }
  /* コスメ・スキンケア・ヘアボディだけに、成分の欄を出す */
  const ingH=r=>window.MochiCosme&&[3,4,5].includes(big(r))?`<span class="lbl">成分</span><textarea class="ml-q ml-memo" data-ming="${esc(r.id)}" rows="2" placeholder="全成分を貼り付ける(箱の写真から文字をコピー)" aria-label="全成分">${esc(r.ingredients||'')}</textarea>${MochiCosme.html(r.ingredients)}`:'';
  /* 比較サイトの評価。1行に「サイト名 点数 URL」 */
  const extH=r=>{const l=String(r.ext||'').split('\n').map(x=>x.trim().match(/^(.+?)\s+(https:\/\/\S+)$/)).filter(Boolean);
    return l.length?`<span class="lbl">比較サイトの評価</span><div class="ml-links">${l.map(m=>`<a class="nslink" href="${esc(m[2])}" target="_blank" rel="noopener noreferrer">${esc(m[1])}</a>`).join('')}</div>`:''};
  /* 追加した日と期限(賞味期限・使用期限) */
  let part=''; /* カテゴリの絞り込み(服以外) */
  /* 外出用ポーチ: Notion の「保管場所」の「持ち運びメイクポーチ」を使う(使用頻度とは別) */
  /* ①は今までの「持ち運びメイクポーチ」。②は別の印を付ける */
  const POUCHES={'1':'持ち運びメイクポーチ','2':'持ち運びメイクポーチ②'}, MARK={'1':'①','2':'②'};
  let pouch='', picking=false;
  const inPouch=(r,n)=>(r.places||[]).includes(POUCHES[n]);
  const cosmetics=()=>((data['持ち物リスト']||{}).rows||[]).filter(r=>[3,4,5].includes(big(r)));
  const pouchChain={};
  function setPouch(r,n,on){
    const before=r.places.slice();
    r.places=on?[...before.filter(p=>p!==POUCHES[n]),POUCHES[n]]:before.filter(p=>p!==POUCHES[n]);touch(r,['places']);
    note='';keep(CACHE,data);redraw();
    const places=r.places.slice();
    pouchChain[r.id]=(pouchChain[r.id]||Promise.resolve()).then(async()=>{
      try{await api('list-edit',{page_id:r.id,places})}
      catch(e){r.places=before;delete moved[r.id];keep(CACHE,data);note='保存できませんでした: '+e.message;redraw()}
    });
  }
  /* スキン・ヘアの「イレギュラー要員」(2027-01-02): ポーチと同じく、Notion の「保管場所」の印で覚える */
  const IRR='イレギュラー要員', isIrr=r=>(r.places||[]).includes(IRR);
  function setIrr(r,on){
    const before=r.places.slice();
    r.places=on?[...before.filter(p=>p!==IRR),IRR]:before.filter(p=>p!==IRR);touch(r,['places']);
    note='';keep(CACHE,data);redraw();
    const places=r.places.slice();
    pouchChain[r.id]=(pouchChain[r.id]||Promise.resolve()).then(async()=>{
      try{await api('list-edit',{page_id:r.id,places})}
      catch(e){r.places=before;delete moved[r.id];keep(CACHE,data);note='保存できませんでした: '+e.message;redraw()}
    });
  }
  /* 服の置き場所: Notion の「保管場所」の「〇〇の実家」を使う。付いていなければ今の家 */
  const HOMES=['宮崎の実家','福岡の実家'];
  const isHome=p=>/実家|宮崎|福岡/.test(p);
  const homeName=p=>/宮崎/.test(p)?'宮崎の実家':/福岡/.test(p)?'福岡の実家':p;
  const homeOf=r=>homeName((r.places||[]).find(isHome)||'');
  /* 実家にある物は、写真に「宮崎」などの枠を付ける */
  const framed=(r,h)=>{const v=homeOf(r);return v?`<span class="ml-frame${/福岡/.test(v)?' f':''}">${h}<em>${esc(v.replace(/の?実家$/,'')||'実家')}</em></span>`:h};
  /* 実家にある物は、種類ごとの一覧とは別に一番下へ */
  const awayH=rows=>homes().map(v=>{const l=rows.filter(r=>homeOf(r)===v);return l.length?group('home'+v,v,l,()=>grid(l)):''}).join('');
  const clothes=()=>((data['持ち物リスト']||{}).rows||[]).filter(r=>big(r)===6);
  const homes=()=>[...new Set([...HOMES,...((data['持ち物リスト']||{}).rows||[]).map(homeOf).filter(Boolean)])];
  let loc='', moving=false, dest=HOMES[0];
  /* 保管場所: Notion の「保管場所」に付ける。ポーチと「削除」の印はそのまま残し、場所(実家も含む)は1つにする */
  const PLACES=['クローゼット','キッチン洋服ラック','ラック収納箱0番','ラック収納箱1番','ラック収納箱2番','ラック収納箱3番','ラック収納箱4番','ラック収納箱5番','ラック収納箱6番','ラック収納箱7番','ラック収納箱8番','ドレッサー','ネイルボックス','ドレッサー奥底','ロフト','無印収納ケース','靴箱','玄関','リビング','テレビ台','ベッド','洗面台','洗面台1段目','洗面台2段目','脱衣場','トイレ','シンク上','シンク下','キッチンワゴン','冷蔵庫/冷凍庫'];
  const isTag=p=>/持ち運び/.test(p)||p===GONE||p===IRR;
  const placesOf=r=>[...new Set((r.places||[]).filter(p=>p!==GONE&&p!==IRR).map(p=>isHome(p)?homeName(p):p))];
  const placeOf=r=>(r.places||[]).filter(p=>!isTag(p)).map(p=>isHome(p)?homeName(p):p)[0]||'';
  function setPlace(r,name){
    const before=r.places.slice();
    r.places=[...before.filter(isTag),...(name?[name]:[])];touch(r,['places']);
    note='';keep(CACHE,data);redraw();
    const places=r.places.slice();
    pouchChain[r.id]=(pouchChain[r.id]||Promise.resolve()).then(async()=>{
      try{await api('list-edit',{page_id:r.id,places})}
      catch(e){r.places=before;delete moved[r.id];keep(CACHE,data);note='保存できませんでした: '+e.message;redraw()}
    });
  }
  const setHome=setPlace;
  const allPlaces=()=>[...new Set([...PLACES,...((data['持ち物リスト']||{}).rows||[]).flatMap(placesOf).filter(p=>!isTag(p)&&!isHome(p)),...homes()])];
  const CLOSET=['クローゼット','キッチン洋服ラック','ロフト','無印収納ケース','靴箱','玄関','リビング','ベッド'];
  const clothesPlaces=()=>[...new Set([...CLOSET,...clothes().filter(r=>!isSmall(r)).map(placeOf).filter(p=>p&&!isHome(p)),...homes()])];
  /* メイクの行き先は、ドレッサー・奥底(とポーチ)だけ。今メイクが置いてある場所があれば、それも出す */
  const makeupPlaces=()=>[...new Set(['ドレッサー','ネイルボックス','ドレッサー奥底',...cosmetics().filter(r=>big(r)===3).map(placeOf).filter(Boolean)])];
  const placeOpts=(cur_,none,wear,makeup)=>`<option value="">${none}</option>`+[...new Set([...(makeup?makeupPlaces():wear?clothesPlaces():allPlaces()),...(cur_?[cur_]:[])])].map(p=>`<option${p===cur_?' selected':''}>${esc(p)}</option>`).join('');
  const placeField=r=>`<span class="lbl">保管場所</span><div class="pl-field"><select data-mplace="${esc(r.id)}" aria-label="保管場所">${placeOpts(placeOf(r),'まだ決めていない',big(r)===6&&!isSmall(r),big(r)===3)}</select><input type="text" data-mnewplace="${esc(r.id)}" placeholder="新しい場所を入力" autocomplete="off" aria-label="新しい保管場所"></div>`;
  /* 保管場所ごとの見た目 */
  const lookOf=p=>p==='ドレッサー奥底'?'case':/クローゼット|ラック|ハンガー|実家/.test(p)?'closet':/ドレッサー|鏡台/.test(p)?'dresser':/ケース|引き出し|タンス|チェスト|ボックス/.test(p)?'case':/洗面|脱衣|トイレ|シンク|冷蔵|風呂|浴/.test(p)?'tile':/ポーチ|バッグ/.test(p)?'pouch':'shelf';
  let pv=false /* 「全て」の保管場所の画面 */, putting=false, putTo=PLACES[0], unsetOpen=false;
  /* 所在の中の並び: 大きな分類 → メイクは括りの順、服は上から下の順 → 名前 */
  const WEARORDER=['アウター','ジャケット','カーディガン','ワンピース','セットアップ','ニット','スウェット','Tシャツ','トップス','インナー','ボトムス','スカート','下着','靴下','靴'];
  function catKey(r){
    const b=big(r), s=subName(r);
    const at=(l,i)=>i<0?l.length:i;
    let a=0, c=0;
    if(b===3){a=at(MKORDER,MKORDER.indexOf(MKG[s]||'その他'));c=at(Object.keys(MKG),Object.keys(MKG).indexOf(s))}
    else if(b===6){a=isSmall(r)?1:0;c=at(WEARORDER,WEARORDER.findIndex(w=>s.includes(w)))}
    return [b,a,c];
  }
  const byCat=rows=>rows.slice().sort((x,y)=>{const a=catKey(x), b=catKey(y);return a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||subName(x).localeCompare(subName(y),'ja')||nameOf(x).localeCompare(nameOf(y),'ja')});
  function placeView(rows,makeup,wear){
    let h=note?`<p class="msg bad">${esc(note)}</p>`:'';
    h+=`<button class="btn small wide${putting?' primary':''}" data-mact="putting">${putting?'入れ終わる':'まとめて場所に入れる'}</button>`;
    if(putting){
      if(makeup&&!makeupPlaces().includes(putTo))putTo='ドレッサー';
      h+=`<div class="pl-field"><select data-mput="1" aria-label="入れる場所">${placeOpts(putTo,'場所を選ぶ',wear,makeup)}</select><input type="text" data-mputnew="1" placeholder="新しい場所を入力" autocomplete="off" aria-label="新しい場所"></div>
        <p class="wr-sub">タップした物が「${esc(putTo)}」に入ります。もう一度タップすると外れます。</p>`;
      /* まだ場所が無い物を先に出す */
      const sorted=rows.slice().sort((a,b)=>(placeOf(a)?1:0)-(placeOf(b)?1:0));
      return h+bySub(sorted).map(([name,l])=>group('pt'+name,name,l,()=>`<div class="ml-grid">${l.map(r=>{const on=placeOf(r)===putTo;return `<button class="ml-cell pk${on?' on':''}" data-mact="put" data-id="${esc(r.id)}" aria-pressed="${on}">${pic(r)}<span class="ml-name">${esc(nameOf(r))}</span>${placeOf(r)&&!on?`<span class="ml-exp">${esc(placeOf(r))}</span>`:''}</button>`}).join('')}</div>`)).join('');
    }
    const furniture=(rows,key)=>{
    const m=new Map(), unset=[];
    rows.forEach(r=>{const ps=placesOf(r);if(!ps.length)unset.push(r);ps.forEach(p=>{if(!m.has(p))m.set(p,[]);m.get(p).push(r)})});
    const tags=Object.values(POUCHES);
    /* メイクは、ポーチ①② → ドレッサー → その他。空でも出して、そこから入れられる */
    /* ドレッサーの上(天板)には1軍を置く。場所をまだ決めていない1軍も、ここに出す(保存はしない) */
    /* 場所をまだ決めていないネイル用品は、ネイルボックスに出す(保存はしない) */
    const nails=makeup?rows.filter(r=>/ネイル/.test(subName(r))&&!placesOf(r).length):[];
    nails.forEach(r=>{const i=unset.indexOf(r);if(i>=0)unset.splice(i,1)});
    const top=makeup?rows.filter(r=>r.freq==='1軍'&&(placeOf(r)==='ドレッサー'||!placesOf(r).length)&&!nails.includes(r)):[];
    top.forEach(r=>{const i=unset.indexOf(r);if(i>=0)unset.splice(i,1)});
    if(makeup){['ドレッサー','ネイルボックス','ドレッサー奥底'].forEach(p=>{if(!m.has(p))m.set(p,[])});if(nails.length)m.set('ネイルボックス',[...m.get('ネイルボックス'),...nails]);if(top.length)m.set('ドレッサー',[...m.get('ドレッサー').filter(r=>!top.includes(r)),...top]);tags.forEach(t=>m.set(t,cosmetics().filter(r=>(r.places||[]).includes(t))))}
    const order_=makeup?[...tags,'ドレッサー','ネイルボックス','ドレッサー奥底',...allPlaces()]:allPlaces(), at=p=>{const i=order_.indexOf(p);return i<0?999:i};
    const pno=p=>Object.keys(POUCHES).find(k=>POUCHES[k]===p);
    let h='';
    h+=[...m.keys()].sort((a,b)=>at(a)-at(b)).map(p=>{const all=m.get(p), look=lookOf(p), l=p==='ドレッサー'?all.filter(r=>!top.includes(r)||placeOf(r)==='ドレッサー'):all;
      /* 1軍は枠の外、ドレッサーの上に置く */
      const first=p==='ドレッサー'&&top.length?`<section class="ml-group pl-first"><h3 class="ml-head"><span>1軍</span><span class="num">${top.length}</span></h3><div class="ml-grid">${byCat(top).map(r=>itemH(r,key+'pl:top')).join('')}</div></section>`:'';
      return first+`<section class="ml-group" data-drop="${esc(p)}"><h3 class="ml-head"><span>${esc(pno(p)?'ポーチ'+MARK[pno(p)]:p==='ドレッサー奥底'?'奥底':p)}</span><span class="num">${l.length}</span>${makeup&&pno(p)?`<button class="btn small pl-add" data-mact="fill" data-v="${pno(p)}">+ 入れる</button>`:''}</h3><div class="pl pl-${look}">${look==='dresser'?'<i class="pl-mirror" aria-hidden="true"></i>':''}<div class="ml-grid">${byCat(l).map(r=>itemH(r,key+'pl:'+p)).join('')}</div></div></section>`}).join('');
    return {h,unset};
    };
    const main=furniture(wear?rows.filter(r=>!isSmall(r)):rows,'');
    const extra=wear?furniture(rows.filter(isSmall),'s:'):{h:'',unset:[]};
    const unset=byCat([...main.unset,...extra.unset]);
    h+=main.h+(extra.h?`<h3 class="zone-h"><span>小物</span></h3>${extra.h}`:'');
    if(unset.length)h+=`<button class="btn small wide" data-mact="unset" aria-expanded="${unsetOpen}">場所がまだの物 ${unset.length}点 ${unsetOpen?'を閉じる':'を見る'}</button>`+(unsetOpen?`<div class="ml-grid">${unset.map(r=>itemH(r,'pl:')).join('')}</div>`:'');
    return h;
  }
  /* 所在一覧: 東京(私の部屋・その他の家) / 宮崎 / 福岡。部屋の図があるのは東京の私の部屋だけ */
  let wa='', ws=''; /* wa: '' 全体 / room / other / 宮崎の実家 / 福岡の実家。ws: 図で選んだ場所 */
  const friendOf=r=>(r.places||[]).find(p=>/の家$/.test(p)&&!isHome(p))||'';
  /* 開いている場所に、持っている物を検索して入れる / 新しく登録する */
  let wq='', wp=''; /* wq: 検索の文字。wp: 物を入れる保管場所の名前 */
  const owned=()=>((data['持ち物リスト']||{}).rows||[]).filter(r=>big(r)!==1&&!(r.places||[]).includes(GONE));
  function foundH(){
    if(!wq)return '';
    const n=wq.toLowerCase(), hit=owned().filter(r=>(r.name+' '+brandOf(r)+' '+r.cat).toLowerCase().includes(n)&&!placesOf(r).includes(wp));
    let h=hit.length?`<div class="ml-grid">${hit.slice(0,20).map(r=>`<button class="ml-cell pk" data-mact="wput" data-id="${esc(r.id)}">${pic(r)}<span class="ml-name">${esc(itemName(r))}</span><span class="ml-exp">${esc(placeOf(r)||'場所なし')}</span></button>`).join('')}</div>`:'';
    if(hit.length>20)h+=`<p class="wr-sub">ほか${hit.length-20}点。名前を足すと絞れます。</p>`;
    return h+`<button class="btn small wide primary" data-mact="wnew">「${esc(wq)}」を新しく登録して「${esc(wp)}」に入れる</button>`;
  }
  const adderH=()=>`<div class="mw-add"><input type="search" id="ml-wq" class="ml-q" placeholder="「${esc(wp)}」に入れる物を検索" value="${esc(wq)}" autocomplete="off" aria-label="入れる物を検索"><div id="mw-res">${foundH()}</div></div>`;
  /* ラックの収納箱の図。実物と同じ並び: 左の列は下から5、3・4、1・2。右の列は下から8、6・7(その上は棚)。
     はじめは閉じていて、引き出しをタップした時だけ中の物を出す */
  const RACK=[[[1,2],[3,4],[5]],[[6,7],[8]]], rackBox=n=>`ラック収納箱${n}番`, RACKNO=[0,...RACK.flat(2)];
  function rackH(l){
    const inBox=n=>byCat(l.filter(r=>placesOf(r).includes(rackBox(n))));
    const drawer=n=>{const b=rackBox(n), on=wp===b;
      return `<button class="rk-box" data-mact="wp" data-v="${esc(on?'キッチン洋服ラック':b)}" aria-expanded="${on}" aria-label="収納箱${n}番 ${inBox(n).length}点"><b>${n}</b><span class="num">${inBox(n).length}点</span></button>`};
    const unit=tiers=>`<div class="rk-col">${tiers.map(t=>`<div class="rk-unit${t.length===1?' big':''}">${t.map(drawer).join('')}</div>`).join('')}</div>`;
    const open=RACKNO.find(n=>wp===rackBox(n)), x=open?inBox(open):[];
    const inside=!open?'':x.length?`<ul class="rk-items">${x.map(r=>`<li${isPri(r)?' class="pri"':''}>${pic(r)}<span>${isPri(r)?'<b>優先</b> ':''}${esc(itemName(r))}${r.qty>1?' ×'+r.qty:''}</span></li>`).join('')}</ul>`:'<p class="wr-sub">この箱はまだ空です。</p>';
    const pri=l.filter(isPri), priH=pri.length?`<p class="rk-pri"><b>優先して使う</b> ${pri.map(r=>esc(itemName(r))+(r.qty>1?' ×'+r.qty:'')+`(${RACKNO.filter(n=>placesOf(r).includes(rackBox(n))).join('・')}番)`).join('、')}</p>`:'';
    return priH+`<p class="rk-tier">2段目</p><div class="rk rk-zero"><div class="rk-unit big">${drawer(0)}</div></div><p class="rk-tier">3段目</p><div class="rk">${RACK.map(unit).join('')}</div>${inside}`;
  }
  function whereView(rows){
    const inRoom=rows.filter(r=>!homeOf(r)&&!friendOf(r));
    const other=rows.filter(r=>!homeOf(r)&&friendOf(r));
    const back=`<button class="btn small wide" data-mact="wa" data-v="">← 所在一覧へ</button>`;
    const cats=l=>{const m=new Map();byCat(l).forEach(r=>{const g=BIG[big(r)]||'未分類';if(!m.has(g))m.set(g,[]);m.get(g).push(r)});return [...m].map(([n,x])=>group('w'+n,n,x,()=>`<div class="ml-grid">${x.map(r=>itemH(r,'w')).join('')}</div>`)).join('')};
    if(!wa){
      const box=(v,label,n,cls)=>`<button class="mw-box ${cls}" data-mact="wa" data-v="${esc(v)}"><b>${label}</b><span class="num">${n}点</span></button>`;
      const away=h=>rows.filter(r=>homeOf(r)===h).length;
      return `<div class="mw-map"><div class="mw-tokyo">${box('room','東京<small>私の部屋</small>',inRoom.length,'mw-room')}${box('other','その他',other.length,'mw-other')}</div>${HOMES.map(h=>box(h,h.replace(/の実家$/,''),away(h),'mw-home')).join('')}</div>`;
    }
    if(wa==='other'){
      const names=[...new Set(other.map(friendOf))];
      const all=[...new Set([...names,...(wp?[wp]:[])])];
      let o=back+`<div class="pl-field"><input type="text" id="ml-wf" placeholder="友達の名前(例: あい)" autocomplete="off" aria-label="友達の名前"><button class="btn small" data-mact="wfriend">家を選ぶ</button></div>`;
      if(all.length)o+=`<div class="fcats multi cattabs">${all.map(n=>`<button data-mact="wp" data-v="${esc(n)}" aria-pressed="${wp===n}">${esc(n)}</button>`).join('')}</div>`;
      if(wp)o+=adderH();
      return o+names.map(n=>{const l=other.filter(r=>friendOf(r)===n);return group('w'+n,n,l,()=>`<div class="ml-grid">${l.map(r=>itemH(r,'w')).join('')}</div>`)}).join('');
    }
    if(wa!=='room'){const l=rows.filter(r=>homeOf(r)===wa);return back+`<h3 class="zone-h"><span>${esc(wa)}</span><span class="num">${l.length}点</span></h3>`+adderH()+(l.length?cats(l):'<p class="muted">ここに置いている物はまだありません。</p>')}
    const R=window.MochiRoom, mapped=new Set(R.spots.flatMap(s=>s[3]));
    const at=names=>inRoom.filter(r=>placesOf(r).some(p=>names.includes(p)));
    /* 図にない保管場所(ドレッサーなど)は、図の下にボタンで出す */
    const extra=[...new Set(inRoom.flatMap(placesOf))].filter(p=>!mapped.has(p));
    const pins=R.spots.map(([n,x,y,names])=>{const c=at(names).length, w=n.length*12+(c?String(c).length*8+16:12), on=ws===n;
      return `<g class="mw-pin${on?' on':''}" data-mact="ws" data-v="${esc(n)}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${esc(n)} ${c}点"><rect x="${x-w/2-4}" y="${y-16}" width="${w+8}" height="32" fill="transparent"/><rect class="bg" x="${x-w/2}" y="${y-11}" width="${w}" height="22" rx="11"/><text x="${x}" y="${y+4.5}">${esc(n)}${c?' '+c:''}</text></g>`}).join('');
    let h=back+`<svg class="mw-plan" viewBox="34 12 272 608" aria-label="東京の私の部屋">${R.svg}${pins}</svg>`;
    const none=inRoom.filter(r=>!placesOf(r).length);
    const chips=[...extra.map(p=>[p,at([p]).length]),...(none.length?[['場所がまだ',none.length]]:[])];
    if(chips.length)h+=`<div class="fcats multi cattabs">${chips.map(([p,c])=>`<button data-mact="ws" data-v="${esc(p)}" aria-pressed="${ws===p}">${esc(p)} ${c}</button>`).join('')}</div>`;
    if(ws){
      const s=R.spots.find(x=>x[0]===ws), l=ws==='場所がまだ'?none:at(s?s[3]:[ws]);
      /* 1つの場所に保管場所がいくつもある時(キッチンなど)は、入れ先を選ぶ */
      const subs=s?s[3].filter((p,i)=>!i||PLACES.includes(p)||owned().some(r=>placesOf(r).includes(p))):[];
      const rack=ws==='ラック', inBox=rack&&/^ラック収納箱/.test(wp), shown=inBox?l.filter(r=>placesOf(r).includes(wp)):l;
      /* ラックは一覧もたたんでおく。開いた箱の中身か、箱に入れていない物を出せる */
      const loose=rack?l.filter(r=>!RACKNO.some(n=>placesOf(r).includes(rackBox(n)))):[], folded=inBox?shown:loose;
      const listH=!rack?(shown.length?cats(shown):'<p class="muted">ここに置いている物はまだありません。</p>'):folded.length?`<details class="rk-more"><summary>${inBox?'一覧で見る':'箱に入れていない物'} ${folded.length}点</summary>${cats(folded)}</details>`:'';
      const pick=rack?rackH(l):subs.length>1?`<div class="fcats multi cattabs" role="group" aria-label="入れ先">${subs.map(p=>`<button data-mact="wp" data-v="${esc(p)}" aria-pressed="${wp===p}">${esc(p)}</button>`).join('')}</div>`:'';
      h+=`<div id="mw-list"><h3 class="zone-h"><span>${esc(ws)}</span><span class="num">${l.length}点</span></h3>${ws==='場所がまだ'?'':pick+adderH()}${listH}</div>`;
    }else h+='<p class="muted">場所をタップすると、そこにある物が出ます。</p>';
    return h;
  }
  function homeChips(){
    const all=clothes(), n=v=>all.filter(r=>homeOf(r)===v).length;
    return `<div class="fcats multi cattabs">${[['','どこでも',all.length],['here','今の家',n('')],...homes().map(h=>[h,h,n(h)])].map(([v,l,c])=>`<button data-mact="loc" data-v="${esc(v)}" aria-pressed="${!moving&&loc===v}">${esc(l)} ${c}</button>`).join('')}</div>`;
  }
  function moveView(){
    let h=note?`<p class="msg bad">${esc(note)}</p>`:'';
    h+=`<p class="wr-sub">どの実家に置いているかを選んで、服をタップしてください。もう一度タップすると今の家に戻ります。</p><div class="fcats multi cattabs">${homes().map(v=>`<button data-mact="dest" data-v="${esc(v)}" aria-pressed="${dest===v}">${esc(v)}</button>`).join('')}</div>`;
    const q2=q.toLowerCase(), found=clothes().filter(r=>!q2||(r.name+' '+brandOf(r)+' '+r.cat).toLowerCase().includes(q2));
    return h+bySub(found).map(([name,l])=>group('mv'+name,name,l,()=>`<div class="ml-grid">${l.map(r=>`<button class="ml-cell pk${homeOf(r)===dest?' on':''}" data-mact="mv" data-id="${esc(r.id)}" aria-pressed="${homeOf(r)===dest}">${framed(r,pic(r))}<span class="ml-name">${esc(itemName(r))}</span>${homeOf(r)?`<span class="ml-exp">${homeOf(r)===dest?'✓ ':''}${esc(homeOf(r))}</span>`:''}</button>`).join('')}</div>`)).join('');
  }
  /* AIで着てみる: 選んだ服を1枚の画像にして、共有メニューから Gemini などへ渡す。
     自分の写真は端末にもサーバーにも保存せず、渡す時にだけ使う */
  let trying=false, mine=null, outfit=null, outfitMsg='', outfitSeq=0;
  const picked=new Set(), srcCache={};
  const loadImg=(src,cors)=>new Promise((ok,ng)=>{const i=new Image();if(cors){i.crossOrigin='anonymous';i.referrerPolicy='no-referrer'}i.onload=()=>ok(i);i.onerror=ng;i.src=src});
  function srcOf(r){
    return srcCache[r.id]||(srcCache[r.id]=(async()=>{
      try{const j=await api('thumb-source',{page_id:r.id});if(j.data)return await loadImg(`data:${j.type};base64,${j.data}`)}catch(e){}
      const u=r.cover||(imgs[r.id]&&imgs[r.id].u);
      if(u){try{return await loadImg(u+(u.includes('?')?'&':'?')+'fit=1',true)}catch(e){}}
      delete srcCache[r.id];return null;
    })());
  }
  async function compose(){
    const seq=++outfitSeq, list=[...picked].map(find).filter(Boolean);
    outfit=null;outfitMsg=list.length?'画像を用意しています…':'';redraw();
    if(!list.length)return;
    const got=await Promise.all(list.map(srcOf));
    if(seq!==outfitSeq)return;
    const ok=got.filter(Boolean), miss=list.filter((r,i)=>!got[i]).map(itemName);
    if(!ok.length){outfitMsg='画像を取り出せませんでした。下の服の写真をスクリーンショットして渡してください。';redraw();return}
    const W=1024, cols=ok.length>2?2:1, cellW=W/cols, cellH=cols===2?640:800, rows=Math.ceil(ok.length/cols);
    const c=document.createElement('canvas');/* 共有先が文章を受け取らないことがあるので、指示文は画像の上にも書き込む */
    const g=c.getContext('2d'), FONT='bold 36px -apple-system, "Hiragino Sans", sans-serif';
    const order='【指示】'+tryText();
    g.font=FONT;const lines=[''];for(const ch of order){if(g.measureText(lines[lines.length-1]+ch).width>W-48)lines.push('');lines[lines.length-1]+=ch}
    const head=lines.length*50+32;
    c.width=W;c.height=head+cellH*rows;
    g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
    g.fillStyle='#e3f4fd';g.fillRect(0,0,W,head);
    g.fillStyle='#14384d';g.font=FONT;g.textBaseline='top';lines.forEach((l,i)=>g.fillText(l,24,22+i*50));
    ok.forEach((im,i)=>{const w=im.naturalWidth,h=im.naturalHeight,k=Math.min((cellW-24)/w,(cellH-24)/h);
      g.drawImage(im,(i%cols)*cellW+(cellW-w*k)/2,head+Math.floor(i/cols)*cellH+(cellH-h*k)/2,w*k,h*k)});
    const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',0.9));
    if(seq!==outfitSeq||!blob)return;
    outfit={file:new File([blob],'outfit.jpg',{type:'image/jpeg'}),url:URL.createObjectURL(blob)};
    outfitMsg=miss.length?`画像を取り出せなかった服: ${miss.join('、')}`:'';redraw();
  }
  /* 着る人のサイズは Notion の「好みの設定」に1行で保存する(コードには書かない) */
  const PREFS='44261552-809a-810c-a104-000b3f87c047';
  let body_={h:'',w:'',page:''}, bodyAsked=false, bodyChain=Promise.resolve();
  async function loadBody(){
    if(bodyAsked||!window.MochiRows)return;bodyAsked=true;
    try{
      const row=(await window.MochiRows(api)).find(x=>String(x['アプリID']||'')==='wear:body');
      if(!row)return;
      const v=JSON.parse(row['メモ']||'{}'), m=String(row.url||'').match(/([0-9a-f]{32})(?:\?|$)/i);
      body_={h:Number(v.h)||'',w:Number(v.w)||'',page:m?m[1]:''};
      compose();
    }catch(e){bodyAsked=false}
  }
  function saveBody(){
    bodyChain=bodyChain.then(async()=>{
      const props={'名前':'着てみるのサイズ','アプリID':'wear:body','メモ':JSON.stringify({h:body_.h,w:body_.w})};
      try{
        if(body_.page)await api('notion-update-page',{page_id:body_.page,properties:props});
        else{const j=await api('notion-create-pages',{parent:{data_source_id:PREFS},pages:[{properties:props}]});body_.page=String(j.pages[0].id).replace(/-/g,'')}
      }catch(e){window.MochiToast&&MochiToast('サイズを保存できませんでした: '+e.message)}
    });
  }
  function tryText(){
    const size=[body_.h?`身長${body_.h}cm`:'',body_.w?`体重${body_.w}kg`:''].filter(Boolean).join('・');
    return (mine?'一緒に送った写真の人に、この画像の服を全部着せた全身の画像を作ってください。顔と体型はそのままにしてください。'+(size?`写真の人は${size}です。`:'')
      :'この画像の服を全部着たモデルの全身の画像を作ってください。'+(size?`モデルは${size}の体型にしてください。脚長のモデル体型にしないでください。`:''))
      +'服の丈は変えないでください。元の画像の服の丈をもとに、'+(body_.h?`身長${body_.h}cmの人が着た時の`:'着る人の身長に合った')+'裾や袖の位置にしてください(長い丈は長いまま、余る分はたまらせてください)。服の色・柄・ロゴ・形も変えないでください。作る画像には文字を入れないでください。';
  }
  function shareOutfit(){
    if(!outfit)return;
    try{navigator.clipboard.writeText(tryText()).catch(()=>{})}catch(e){}
    const files=mine?[mine,outfit.file]:[outfit.file];
    if(!(navigator.canShare&&navigator.canShare({files}))){window.MochiToast&&MochiToast('共有できない端末です。画像を長押しして保存してください。');return}
    navigator.share({files,text:tryText()}).catch(e=>{if(e&&e.name!=='AbortError')window.MochiToast&&MochiToast('渡せませんでした: '+e.message)});
  }
  function tryView(){
    let h=`<p class="wr-sub">着たい服をタップ → 「Geminiなどに渡す」→ Geminiでそのまま送信します。指示文は画像の上に書いてあります(コピーもされるので、貼り付けても大丈夫です)。</p>
    <div class="ml-panel ml-try">
      <label class="btn small">${mine?'✓ 自分の写真を選び直す':'自分の写真を選ぶ(任意・保存しません)'}<input type="file" accept="image/*" id="ml-mine" hidden></label>
      <div class="ml-size"><label>身長 <input type="number" inputmode="numeric" data-size="h" value="${body_.h}" onfocus="this.select()"> cm</label><label>体重 <input type="number" inputmode="numeric" data-size="w" value="${body_.w}" onfocus="this.select()"> kg</label></div>
      ${outfit?`<img class="ml-tryimg" src="${outfit.url}" alt="選んだ服">`:''}
      ${outfitMsg?`<p class="muted">${esc(outfitMsg)}</p>`:''}
      <button class="btn primary" data-mact="share"${outfit?'':' disabled'}>Geminiなどに渡す</button>
      <button class="btn small" data-mact="tcopy">依頼文だけコピー</button>
    </div>`;
    const q2=q.toLowerCase(), all_=clothes().filter(r=>!q2||(r.name+' '+brandOf(r)+' '+r.cat).toLowerCase().includes(q2));
    const season=window.MochiWear?MochiWear.inSeason(all_,picked):{list:all_,toggle:''}, found=season.list;
    h+=season.toggle;
    return h+bySub(found).map(([name,l])=>group('tr'+name,name,l,()=>`<div class="ml-grid">${l.map(r=>`<button class="ml-cell pk${picked.has(r.id)?' on':''}" data-mact="tp" data-id="${esc(r.id)}" aria-pressed="${picked.has(r.id)}">${pic(r)}<span class="ml-name">${picked.has(r.id)?'✓ ':''}${esc(itemName(r))}</span></button>`).join('')}</div>`)).join('');
  }
  document.addEventListener('change',e=>{
    const d=e.target.dataset||{};
    if(d.mplace){const r=find(d.mplace);if(r)setPlace(r,e.target.value)}
    else if(d.mnewplace){const r=find(d.mnewplace),name=e.target.value.trim().slice(0,30);if(r&&name&&!isTag(name))setPlace(r,name)}
    else if(d.mput){putTo=e.target.value;paint()}
    else if(d.mputnew){const name=e.target.value.trim().slice(0,30);if(name&&!isTag(name)){putTo=name;paint()}}
  });
  document.addEventListener('change',e=>{if(e.target.id==='ml-mine'){mine=e.target.files[0]||null;compose()}
    const k=e.target.dataset&&e.target.dataset.size;if(k){body_[k]=Number(e.target.value)>0?Number(e.target.value):'';saveBody();compose()}});
  function pouchView(){
    const all=cosmetics(), n=pouch, mine=all.filter(r=>inPouch(r,n));
    let h=note?`<p class="msg bad">${esc(note)}</p>`:'';
    h+=`<button class="btn primary wide" data-mact="picking">選び終わる</button>`;
    if(picking){
      const q2=q.toLowerCase();
      const found=all.filter(r=>!q2||(r.name+' '+brandOf(r)+' '+r.cat).toLowerCase().includes(q2));
      h+=`<p class="wr-sub">タップでポーチ${MARK[n]}に出し入れします(${mine.length}点)。</p>`+bySub(found).map(([name,l])=>group('pk'+name,name,l,()=>`<div class="ml-grid">${l.map(r=>`<button class="ml-cell pk${inPouch(r,n)?' on':''}" data-mact="pk" data-id="${esc(r.id)}" aria-pressed="${inPouch(r,n)}">${pic(r)}<span class="ml-name">${esc(itemName(r))}</span>${inPouch(r,n)?'<span class="ml-exp">✓ ポーチ${MARK[n]}</span>':''}</button>`).join('')}</div>`)).join('');
      return h;
    }
    if(!mine.length)return h+'<p class="muted">このポーチはまだ空です。</p>';
    return h+bySub(mine).map(([name,l])=>group('po'+n+name,name,l,()=>grid(l))).join('');
  }
  let report=''; /* 服タブの表示: '' 一覧 / 'coord' コーデ / '1' 分析 */
  const clothesOf=s=>((data[s]||{}).rows||[]).filter(r=>big(r)===6);
  let shop=false; /* 買い物(家計簿)を出している */
  let order=''; /* '' カテゴリ / recent 直近3ヶ月に追加(全てだけ) / bought 直近3ヶ月に購入 / new 新しい順 / old 古い順 */
  const ORDERS=[['','種類ごと'],['recent','最近追加(3ヶ月)'],['bought','最近購入(3ヶ月)'],['new','新しい順'],['old','古い順']];
  const ymdS=d=>{const m=String(d||'').match(/^(\d{4})-(\d\d)-(\d\d)/);if(!m)return '';
    if(String(d).length>10){const t=new Date(d);return `${t.getFullYear()}/${t.getMonth()+1}/${t.getDate()}`}
    return `${+m[1]}/${+m[2]}/${+m[3]}`};
  const expired=d=>{if(!d)return false;const t=new Date();t.setHours(0,0,0,0);return new Date(String(d).slice(0,10)+'T00:00:00')<t};
  const expH=r=>r.exp?`<span class="ml-exp${expired(r.exp)?' over':''}">期限 ${ymdS(r.exp)}</span>`:'';
  const cellDate=r=>big(r)===1?'':expH(r)+(!order||!r.added?'':order==='recent'?`<span class="ml-exp">追加 ${ymdS(addedAt(r))}</span>`:`<span class="ml-exp">${r.bought?"購入":"追加"} ${ymdS(r.added)}</span>`);
  const in3m=d=>{const from=new Date();from.setMonth(from.getMonth()-3);return !!d&&new Date(d)>=from};
  /* 最近購入は購入日で数える。登録した日は使わない(古い買い物をまとめて登録しても混ざらない) */
  const addedAt=r=>r.created||r.added;
  /* 最近追加は登録した日の順。「全て」だけに出す */
  const recentAdded=rows=>rows.filter(r=>in3m(addedAt(r))).sort((a,b)=>String(addedAt(b)).localeCompare(String(addedAt(a))));
  const recentBought=rows=>rows.filter(r=>r.bought&&in3m(r.added)).sort((a,b)=>String(b.added).localeCompare(String(a.added)));
  /* 「全て」の最近追加・最近購入は、食べものも入れた全カテゴリ(カテゴリで絞っている時はその中だけ) */
  function everyRecent(k,rows,pick){
    if(k!=='all'||past||part)return pick(rows);
    const n=q.toLowerCase();
    const food=((data[statusOf(k)]||{}).rows||[]).filter(r=>big(r)===1&&(!n||(r.name+' '+brandOf(r)+' '+r.cat+' '+r.places.join(' ')).toLowerCase().includes(n)));
    return pick(rows.concat(food));
  }
  function byAdded(rows){
    let l=rows.filter(r=>r.added);
    l.sort((a,b)=>String(a.added).localeCompare(String(b.added)));
    return order==='old'?l:l.reverse();
  }
  /* 詳細カードの右上: 過去フォルダへ移す・捨てる */
  const BOXI='<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/></svg>';
  const BINI='<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M10 11v6M14 11v6"/></svg>';
  const PENI='<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
  function corner(r){
    const edit=`<button data-mact="more" data-id="${esc(r.id)}" aria-expanded="${more===r.id}" aria-label="変更する" title="変更する">${PENI}</button>`;
    const plain=r.status==='持ち物リスト'&&plainFood(r);
    const box=r.status!=='捨てた'&&!plain?`<button data-mact="status" data-id="${esc(r.id)}" data-v="捨てた" aria-label="過去フォルダへ移す" title="過去フォルダへ">${BOXI}</button>`:'';
    return `<div class="ml-corner">${edit}${box}<button data-mact="${plain?'toss':'discard'}" data-id="${esc(r.id)}" aria-label="捨てる" title="捨てる">${BINI}</button></div>`;
  }
  const freqH=r=>`<div class="fcats multi cattabs" role="group" aria-label="使用頻度">${FREQS.map(f=>`<button data-mact="freq" data-id="${esc(r.id)}" data-v="${f}" aria-pressed="${r.freq===f}">${f}</button>`).join('')}</div>`;
  /* 所在の画面では、詳細を開いてすぐ1タップで場所を決められるようにする */
  const quickPlaceH=r=>{
    const wear=big(r)===6&&!isSmall(r), now=placeOf(r), names=big(r)===3?makeupPlaces():wear?clothesPlaces():allPlaces();
    const pk=[3,4,5].includes(big(r))?Object.keys(POUCHES).map(n=>`<button data-mact="pk" data-id="${esc(r.id)}" data-v="${n}" aria-pressed="${inPouch(r,n)}">ポーチ${MARK[n]}</button>`).join(''):'';
    return `<div class="fcats multi cattabs" role="group" aria-label="保管場所">${pk}${names.map(p=>`<button data-mact="pl1" data-id="${esc(r.id)}" data-v="${esc(p)}" aria-pressed="${now===p}">${esc(p==='ドレッサー奥底'?'奥底':p)}</button>`).join('')}</div>`;
  };
  function itemH(r,where){
    /* 上の「最近着た服」と下の一覧の両方に出る服は、タップした方だけ開く */
    const spot=typeof where==='string'?where:'';
    const on=sel===r.id&&selSpot===spot;
    let h=`<button class="ml-cell${on?' on':''}" data-mact="sel" data-id="${esc(r.id)}" data-spot="${spot}" aria-expanded="${on}">${framed(r,pic(r))}${brandOf(r)?`<span class="ml-brand">${esc(brandOf(r))}</span>`:''}<span class="ml-name">${esc(itemName(r))}</span>${window.MochiWear&&MochiWear.rep(r)?`<span class="ml-rep">${MochiWear.repN(r)?'リピ×'+MochiWear.repN(r):'リピあり'}</span>`:''}${cellDate(r)}${spot==='rv'?`<span class="ml-exp">${tasteOf(r)}</span>`:''}</button>`;
    if(on){
      const link=/^https?:\/\//.test(r.link)?`<a class="nslink" href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">商品ページ</a>`:'';
      const meta=[r.freq,r.qty>1?'×'+r.qty:'',r.places.join('・'),r.price?r.price.toLocaleString('ja-JP')+'円':'',r.shop?'購入元 '+r.shop:'',r.added?(r.bought?'購入 ':'追加 ')+ymdS(r.added):''].filter(Boolean).join(' ・ ');
      const u=src(r), rate=r.status==='欲しい！'?'':big(r)!==1?rateH(r):reviewable(r)?tasteH(r):
        /* メーカーの分からない食材は、メモだけにする */
        `<textarea class="ml-q ml-memo" data-mmemo="${esc(r.id)}" rows="2" placeholder="美味しかったブランドなどメモ" aria-label="ブランドのメモ">${esc(r.memo||'')}</textarea>`;
      /* 小さい画像の横に、ブランド・名前・評価を並べる */
      h+=`<div class="ml-panel ml-detail">${corner(r)}<div class="ml-top">${u?`<button class="ml-thumb" data-mact="zoom" data-v="${esc(u)}" aria-label="画像を拡大"><img src="${esc(u)}" alt="" referrerpolicy="no-referrer"></button>`:''}<div class="ml-info">${brandOf(r)?`<span class="ml-brand">${esc(brandOf(r))}</span>`:''}<b class="ml-full">${esc(itemName(r))}</b>${meta?`<span class="ml-meta">${esc(meta)}</span>`:''}${rate?rate.slice(0,rate.indexOf('<textarea')).replace('<span class="lbl">評価</span>',''):''}</div></div>`;
      /* 1軍などは、編集を開かなくてもすぐ押せるようにする */
      if(r.status==='持ち物リスト'&&big(r)!==1)h+=freqH(r);
      if(r.status==='持ち物リスト'&&[4,5].includes(big(r)))h+=`<div class="fcats multi cattabs"><button data-mact="irr" data-id="${esc(r.id)}" aria-pressed="${isIrr(r)}">イレギュラー要員</button></div>`;
      if(r.status==='持ち物リスト'&&big(r)!==1&&spot.includes('pl:'))h+=quickPlaceH(r);
      if(more===r.id){
      if(!draft||draft.id!==r.id)draft=startDraft(r);
      h+=editForm(r);
      if(!r.ingredients&&ingH(r))h+=`<div class="ml-ing">${ingH(r)}</div>`;
      if(big(r)!==1&&r.status==='持ち物リスト')h+=placeField(r);
      if([3,4,5].includes(big(r))&&r.status==='持ち物リスト')h+=`<span class="lbl">外出用ポーチ</span><div class="fcats multi">${Object.keys(POUCHES).map(n=>`<button data-mact="pk" data-id="${esc(r.id)}" data-v="${n}" aria-pressed="${inPouch(r,n)}">${inPouch(r,n)?'✓ ':''}ポーチ${MARK[n]}</button>`).join('')}</div>`;
      if(r.status==='持ち物リスト'){
        if(big(r)===1)h+=freqH(r);
        h+=`<span class="lbl">個数</span><div class="stepper"><button data-mact="qty" data-id="${esc(r.id)}" data-v="-1" aria-label="1つ減らす">−</button><span class="num">${r.qty==null?1:r.qty}</span><button data-mact="qty" data-id="${esc(r.id)}" data-v="1" aria-label="1つ増やす">+</button></div>`;
      }
      h+=`<div class="ml-links"><a class="nslink" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Notionで開く</a>${link}</div>`;
      }
      if(!plainFood(r))h+=photosH(r);
      h+=expH(r);
      if(window.MochiWear&&r.status!=='欲しい！'&&!plainFood(r))h+=MochiWear.repButton(r);
      if(window.MochiShelf&&[3,4,5].includes(big(r))&&r.status==='持ち物リスト')h+=MochiShelf.detail(r,subName(r));
      if(window.MochiWear&&big(r)===6&&r.status==='持ち物リスト')h+=MochiWear.detail(r);
      if(rate)h+=rate.slice(rate.indexOf('<textarea')).replace('rows="2"','rows="1"');
      if(r.status==='捨てた')h+=`<button class="btn primary" data-mact="repeat" data-id="${esc(r.id)}"><svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3l3 3-3 3"/><path d="M4 12V9a3 3 0 0 1 3-3h13"/><path d="M7 21l-3-3 3-3"/><path d="M20 12v3a3 3 0 0 1-3 3H4"/></svg> リピート(持ち物に戻す)</button>`;
      else if(r.status!=='持ち物リスト')h+=`<button class="btn small ok" data-mact="status" data-id="${esc(r.id)}" data-v="持ち物リスト">買った</button>`;
      h+=extH(r);
      if(r.ingredients&&ingH(r))h+=`<div class="ml-ing">${ingH(r)}</div>`;
      h+='</div>';
    }
    return h;
  }
  function group(key,title,rows,inner){
    return `<section class="ml-group"><h3 class="ml-head"><span>${esc(title)}</span><span class="num">${rows.length}</span></h3>${inner()}</section>`;
  }
  const list=rows=>rows.slice().sort((a,b)=>(a.freq==='1軍'?0:1)-(b.freq==='1軍'?0:1)||nameOf(a).localeCompare(nameOf(b),'ja')).map(r=>itemH(r)).join('');
  const grid=rows=>`<div class="ml-grid">${list(rows)}</div>`;
  /* 服の小物(バッグ・アクセサリーなど)は、いつも一番下 */
  const isSmall=r=>big(r)===6&&/小物|アクセサリー/.test(subName(r));
  const smallLast=rows=>[...rows.filter(r=>!isSmall(r)),...rows.filter(isSmall)];
  const bySub=rows=>{const m=new Map();rows.slice().sort((a,b)=>String(a.cat).localeCompare(String(b.cat),'ja')).forEach(r=>{const s=subName(r);if(!m.has(s))m.set(s,[]);m.get(s).push(r)});return [...m].sort((a,b)=>isSmall(a[1][0])-isSmall(b[1][0]))};
  const MKG={'化粧下地':'ベース系','日焼け止め':'ベース系','ファンデーション':'ベース系','コンシーラー':'ベース系','パウダー':'ベース系','キープミスト':'ベース系',
    '眉ペンシル・パウダー':'アイメイク系','眉マスカラ':'アイメイク系','アイシャドウ':'アイメイク系','ラメ・涙袋':'アイメイク系','アイライナー':'アイメイク系','二重・影ライナー':'アイメイク系','まつ毛下地':'アイメイク系','マスカラ':'アイメイク系','まつ毛美容液':'アイメイク系',
    'チーク':'チーク・シェーディング系','ハイライト':'チーク・シェーディング系','シェーディング':'チーク・シェーディング系','リップティント':'リップ系','口紅・グロス':'リップ系','リップケア':'リップ系','カラコン':'アイメイク系','道具(ブラシ・パフ)':'道具・ネイル','道具(その他)':'道具・ネイル','道具（ブラシ・パフ）':'道具・ネイル','道具（その他）':'道具・ネイル','ネイル':'道具・ネイル','香水':'フレグランス'};
  const MKORDER=['ベース系','アイメイク系','チーク・シェーディング系','リップ系','道具・ネイル','フレグランス','その他'];
  const groupName=(k,r)=>k==='makeup'?MKG[subName(r)]||'その他':['all','want','skin'].includes(k)?BIG[big(r)]||'未分類':'';
  const partName=()=>part.startsWith('g:')?part.slice(2):part.replace(/^\d\//,'');
  function grouped(k,rows){
    const m=new Map();rows.slice().sort((a,b)=>String(a.cat).localeCompare(String(b.cat),'ja')).forEach(r=>{const g=groupName(k,r);if(!m.has(g))m.set(g,[]);m.get(g).push(r)});
    return k==='makeup'?[...m].sort((a,b)=>MKORDER.indexOf(a[0])-MKORDER.indexOf(b[0])):[...m];
  }
  /* 成分のまとめは、一覧がすぐ見えるように下に置く */
  function foot(k){
    const s=statusOf(k);
    if(past||!data[s]||(k==='makeup'&&(mpv||pouch))||(k==='all'&&pv))return '';
    let h='';
    if(k==='makeup'&&window.MochiCosme)h+=MochiCosme.common(data[s].rows.filter(r=>[3,4,5].includes(big(r))));
    return h;
  }
  const body=k=>k==='clothes'&&trying&&!past&&!report?tryView():k==='clothes'&&moving&&!past&&!report?moveView():list_(k)+foot(k);
  function list_(k){
    const s=statusOf(k); let rows=rowsFor(k);
    let h='';
    if(note)h+=`<p class="msg bad">${esc(note)}</p>`;
    if(errors[s])h+=`<p class="msg bad">読み込めませんでした: ${esc(errors[s])}</p><button class="btn small" data-mact="reload">もう一度</button>`;
    if(!data[s])return h+(loading[s]?'<p class="muted">Notionから読み込み中…</p>':'');
    if(k==='where')return h+whereView(rows);
    if(k==='makeup'&&!past&&pouch&&picking)return h+pouchView();
    if(k==='makeup'&&!past&&mpv)return h+placeView(rows,true);
    if(!past&&k==='clothes'&&report==='place'&&window.MochiWear){const pick_=MochiWear.chips(rows,subName);return h+pick_+placeView(rows.filter(MochiWear.match),false,true)}
    if(!past&&k==='all'&&pv){
      if(part){const hit=r=>part.startsWith('g:')?groupName(k,r)===part.slice(2):big(r)+'/'+subName(r)===part;rows=rows.filter(hit)}
      const clothesOnly=!!rows.length&&rows.every(r=>big(r)===6);
      return h+(part?`<button class="btn small wide" data-mact="part" data-v="">カテゴリ：${esc(partName())} ×</button>`:'')+placeView(rows,false,clothesOnly);
    }
    if(k==='all'&&shop&&!past&&window.MochiBuy){
      setTimeout(()=>load('捨てた'),0);
      const items=['持ち物リスト','捨てた'].flatMap(x=>((data[x]||{}).rows||[]));
      return h+MochiBuy.view({items,name:itemName,brand:brandOf,thumb:pic});
    }
    const repOk=r=>!repOnly||(!!window.MochiWear&&MochiWear.rep(r));
    rows=rows.filter(repOk);
    let ctl=k==='want'?'':`<button class="btn small${repOnly?' primary':''}" data-mact="reponly" aria-pressed="${repOnly}">リピありだけ</button>`;
    if(hasFreq(k))ctl+=`<label class="ml-dd">${freq||'使用頻度'}<select data-msel="freq" aria-label="使用頻度">${['',...FREQS,'未設定'].map(f=>`<option value="${f}"${freq===f?' selected':''}>${f||'すべて'}</option>`).join('')}</select></label>`;
    if(k==='sort'&&!past)return h+sortView(rows);
    if(k==='clothes'&&report==='coord'&&!past&&window.MochiWear)return h+MochiWear.coord(clothesOf('持ち物リスト'),{sub:subName,name:itemName,thumb:pic,past:clothesOf('捨てた')});
    if(k==='clothes'&&window.MochiWear){
      ctl+=MochiWear.chips(rows,subName);rows=rows.filter(MochiWear.match);
    }else if(k!=='clothes'){
      /* 大きな括り(g:…)でも、細かい種類(番号/名前)でも絞れる。並びは分類の番号順 */
      const key=r=>big(r)+'/'+subName(r), tree=new Map();
      grouped(k,rows).forEach(([g,l])=>tree.set(g,new Map(smallLast(l.slice().sort((a,b)=>String(a.cat).localeCompare(String(b.cat),'ja'))).map(r=>[key(r),subName(r)]))));
      const hit=r=>part.startsWith('g:')?groupName(k,r)===part.slice(2):key(r)===part;
      if(part&&!rows.some(hit))part='';
      const opt=(v,t)=>`<option value="${esc(v)}"${part===v?' selected':''}>${esc(t)}</option>`;
      const body_=[...tree].map(([g,m])=>g?`<optgroup label="${esc(g)}">${opt('g:'+g,g+'ぜんぶ')}${[...m].map(([v,t])=>opt(v,t)).join('')}</optgroup>`:[...m].map(([v,t])=>opt(v,t)).join('')).join('');
      ctl+=`<label class="ml-dd">${esc(part?partName():'カテゴリ')}<select data-msel="part" aria-label="カテゴリ">${opt('','すべて')}${body_}</select></label>`;
      if(part)rows=rows.filter(hit);
    }
    if(k==='clothes'&&report&&!past)h+=ctl;
    else{
      if(k!=='want')ctl+=`<label class="ml-dd">${order?ORDERS.find(x=>x[0]===order)[1]:'並び順'}<select data-msel="order" aria-label="並び順">${ORDERS.filter(([v])=>v!=='recent'||k==='all').map(([v,l])=>`<option value="${v}"${order===v?' selected':''}>${v?l:'標準'}</option>`).join('')}</select></label>`;
      if(k==='clothes'&&!past)ctl+=homeChips();
      /* 棚卸し提案のボタン(2027-01-02)。押したときだけ、ボタンのすぐ下に提案を出す */
      let shelf='',shelfBtn='';
      if(window.MochiShelf&&!past&&['all','makeup','skin'].includes(k)){
        const cos=rowsFor(k).filter(r=>[3,4,5].includes(big(r))),sh={sub:subName,name:itemName,thumb:pic};
        shelfBtn=MochiShelf.button(cos,sh);shelf=MochiShelf.panel(cos,sh);
      }
      h+=filterBar(k,ctl)+(shelfBtn?`<div class="ml-fbar">${shelfBtn}</div>`:'')+shelf;
    }
    if(!rows.length)return h+'<p class="muted">ありません。</p>';
    if(k==='clothes'&&report&&!past&&window.MochiWear)return h+MochiWear.analysis(rows,{sub:subName,brand:brandOf,name:itemName,thumb:pic,cell:r=>`<button class="ml-cell" data-wact="open" data-id="${esc(r.id)}">${pic(r)}<span class="ml-name">${esc(itemName(r))}</span></button>`});
    const away=past||k==='want'?[]:rows.filter(homeOf), tail=away.length?awayH(away):'';
    if(order&&k!=='want'){
      if(rows.some(r=>r.added===undefined))return h+'<p class="muted">追加日を読み込んでいます…</p>';
      const l=order==='recent'?everyRecent(k,rows,recentAdded):order==='bought'?everyRecent(k,rows,recentBought):byAdded(rows.filter(r=>!away.includes(r)));
      const t=order==='recent'||order==='bought'?'':tail;
      return h+(l.length?`<p class="muted">${l.length}点</p><div class="ml-grid">${l.map(r=>itemH(r)).join('')}</div>`:`<p class="muted">${freq||part?`「${esc([freq,part&&partName()].filter(Boolean).join('・'))}」の中に、`:''}直近3ヶ月に${order==='recent'?'追加':'購入'}したものはありません。</p>`)+t;
    }
    if(k==='clothes'&&!past&&window.MochiWear){
      const l=MochiWear.recent(rows,14);
      if(l.length)h+=group('worn','最近2週間で着た服',l.map(x=>x.r),()=>`<div class="ml-grid">${l.map(x=>itemH(x.r,'worn')).join('')}</div>`);
    }
    /* 「全て」だけ、一番上に最近追加と最近購入を出す */
    if(k==='all'&&!past){
      for(const [v,title,l] of [['recent','最近追加',everyRecent(k,rows,recentAdded)],['bought','最近購入',everyRecent(k,rows,recentBought)]]){
        if(l.length)h+=`<section class="ml-group"><h3 class="ml-head"><span>${title}</span><span class="num">${l.length}</span></h3><div class="ml-grid">${l.map(r=>itemH(r,v)).join('')}</div></section>`;
      }
    }
    /* メイクとスキン・ヘアは、大きな括りの見出しの下に細かい種類を並べる */
    rows=rows.filter(r=>!away.includes(r));
    /* メイクは一番上に1軍。下の種類ごとの一覧にも、そのまま出す */
    if(k==='makeup'&&!past&&!freq){
      const top=byCat(rows.filter(r=>r.freq==='1軍'));
      if(top.length)h+=group('first','1軍',top,()=>`<div class="ml-grid">${top.map(r=>itemH(r,'first')).join('')}</div>`);
    }
    if(k==='makeup'||k==='skin'){
      h+=grouped(k,rows).map(([g,l])=>group(k+g,g,l,()=>bySub(l).map(([name,x])=>`<h3 class="zone-h"><span>${esc(name)}</span><span class="num">${x.length}</span></h3>${grid(x)}`).join(''))).join('');
      /* スキン・ヘアは一番下に「イレギュラー要員」の欄。上の種類ごとの一覧にも、そのまま出す */
      if(k==='skin'&&!past&&!freq){
        const irr=byCat(rows.filter(isIrr));
        h+=group('irr','イレギュラー要員',irr,()=>irr.length?`<div class="ml-grid">${irr.map(r=>itemH(r,'irr')).join('')}</div>`:'<p class="muted">商品を開いて「イレギュラー要員」を押すと、ここに入ります。</p>');
      }
      return h+tail;
    }
    if(CATS[k])return h+bySub(rows).map(([name,l])=>group(k+name,name,l,()=>grid(l))).join('')+tail;
    const m=new Map();rows.forEach(r=>{const b=big(r);if(!m.has(b))m.set(b,[]);m.get(b).push(r)});
    return h+[...m.keys()].sort().map(b=>{const l=m.get(b);return group(k+b,BIG[b],l,()=>bySub(l).map(([name,x])=>`<h3 class="zone-h"><span>${esc(name)}</span><span class="num">${x.length}</span></h3>${grid(x)}`).join(''))}).join('')+tail;
  }
  /* 仕分け確認: 種類が決められなかった物を並べ、選んでもらう。選ぶとそのカテゴリへ移る */
  function sortView(rows){
    if(!rows.length)return '<p class="muted">確認する物はありません。</p>';
    return '<p class="muted">「選ぶ」から大きな枠、細かい枠の順に選ぶと移ります。画像をタップすると詳細が開きます。</p><div class="ml-grid">'+rows.map(r=>{
      const cell=itemH(r,'sort');
      /* 開いている時の詳細は、選ぶボタンの下に出す */
      const i=cell.indexOf('</button>')+9;
      return `<div class="ml-sort">${cell.slice(0,i)}<button class="ml-pickbtn" data-mact="pick" data-id="${esc(r.id)}">選ぶ</button></div>${cell.slice(i)}`;
    }).join('')+'</div>'+sheet(rows);
  }
  function sheet(rows){
    const r=picking2&&rows.find(x=>x.id===picking2.id);if(!r)return '';
    const g=PICK.find(x=>x[0]===picking2.g);
    return `<div class="ml-sheet" role="dialog" aria-label="カテゴリを選ぶ"><button class="ml-shade" data-mact="pickclose" aria-label="閉じる"></button><div class="ml-sbox">
      <p>${esc(itemName(r))}</p><b>${g?esc(g[0])+' の中から':'大きな枠を選ぶ'}</b>
      <div class="ml-chips">${g?g[1].map(([l,v])=>`<button data-mact="pickset" data-v="${esc(v)}">${l}</button>`).join(''):PICK.map(([n])=>`<button data-mact="pickg" data-v="${n}">${n}</button>`).join('')}</div>
      <div class="two">${g?'<button class="btn" data-mact="pickg" data-v="">戻る</button>':''}<button class="btn" data-mact="pickclose">やめる</button></div></div></div>`;
  }
  async function sortTo(id,value){
    const r=find(id);if(!r||!value)return;
    const [type,sub]=value.split('|');
    try{
      const j=await api('list-edit',{page_id:id,type,sub}), rows=data[r.status].rows, i=rows.findIndex(x=>x.id===id);
      if(i>=0)rows[i]=j.row;
      keep(CACHE,data);note='';
    }catch(e){note='保存できませんでした: '+e.message}
    redraw();
  }
  function addForm(){
    return `<div class="card ml-add"><div class="field"><label for="ml-name">名前</label><input type="text" id="ml-name" autocomplete="off"></div>
      <div class="field"><label for="ml-sub">種類</label>${pick2('ml-sub','','','あとで決める',DEFBIG[cur])}</div>
      <div class="field"><label for="ml-photos">写真(何枚でも)</label><input type="file" id="ml-photos" accept="image/*" multiple></div>
      <div class="field"><label for="ml-brand">ブランド</label><input type="text" id="ml-brand" autocomplete="off"></div>
      <div class="field"><label for="ml-price">価格</label><input type="number" id="ml-price" inputmode="numeric" min="0"></div>
      <div class="field"><label for="ml-shop">購入元</label><input type="text" id="ml-shop" list="ml-shops" placeholder="例: 楽天市場、無印良品" autocomplete="off"><datalist id="ml-shops">${shopList().map(s=>`<option value="${esc(s)}">`).join('')}</datalist></div>
      <div class="field"><label for="ml-url">商品ページのURL(任意)</label><input type="url" id="ml-url" autocomplete="off"></div>
      ${canBuy()&&statusOf(cur)==='持ち物リスト'?`<div class="field"><label for="ml-bought">購入日</label><input type="date" id="ml-bought" value="${todayStr()}"></div>`:''}
      <div class="two"><button class="btn" data-mact="add">やめる</button><button class="btn primary" data-mact="save">追加する</button></div></div>`;
  }
  const seg=(act,opts,on)=>`<div class="fcats multi cattabs">${opts.map(([v,l])=>`<button data-mact="${act}" data-v="${v}" aria-pressed="${on===v}">${l}</button>`).join('')}</div>`;
  /* 絞り込みと並び順は、押した時だけ出す。選んでいる内容はボタンに出して、× で外せる */
  let fopen=false, mpv=false, more='', repOnly=false;
  function filterBar(k,ctl){
    const bought=order==='bought', added=order==='recent';
    const on=[order&&!bought&&!added?ORDERS.find(x=>x[0]===order)[1]:'',part?partName():'',freq,repOnly?'リピあり':'',loc?(loc==='here'?'今の家':loc):'',k==='clothes'&&window.MochiWear?MochiWear.picked():''].filter(Boolean);
    return `<div class="ml-fbar"><button class="btn small" data-mact="fopen" aria-expanded="${fopen}">絞り込み・並び順${on.length?'：'+esc(on.join('・')):''} ${fopen?'▲':'▼'}</button>${k==='all'&&!past?`<button class="btn small ml-bought${added?' primary':''}" data-mact="order" data-v="${added?'':'recent'}" aria-pressed="${added}">最近追加</button>`:''}${k==='want'||past?'':`<button class="btn small ml-bought${bought?' primary':''}" data-mact="order" data-v="${bought?'':'bought'}" aria-pressed="${bought}">最近購入</button>`}${on.length?'<button class="btn small" data-mact="fclear" aria-label="絞り込みを外す">×</button>':''}</div>`+(fopen?`<div class="ml-fpanel">${ctl}</div>`:'');
  }
  function view(k){
    if(k!==cur){cur=k;wa='';ws='';wq='';wp='';loc='';moving=false;trying=false;putting=false;unsetOpen=false;fopen=false;more='';repOnly=false;if(order==='recent')order='';part='';picking=false;past=false;draft=null;sel=null;adding=false;note='';q='';freq=''}
    const s=statusOf(k);
    setTimeout(()=>{load(s);watch()},0);
    if(!token())return `<div class="card"><h2>Notionとつなぎます</h2><input type="password" id="ml-token" class="ml-q" placeholder="合言葉" autocomplete="off" aria-label="合言葉"><button class="btn primary" data-mact="token">つなぐ</button></div>`;
    if(k==='where')return `<div class="head2"><h2>所在一覧</h2></div><div id="ml-body">${body(k)}</div><button class="btn small wide" data-mact="reload">Notionから読み直す</button>`;
    const title=(past?'過去の':'')+TITLE[k];
    let h=`<div class="head2"><h2>${title} <span class="num">${data[s]?rowsFor(k).length:'…'}</span> 点</h2>${k==='want'?'<button class="btn primary small" data-mact="add">+ 追加</button>':past?'<button class="btn small" data-mact="past">← 戻る</button>':'<div class="hbtns"><button class="btn small" data-mact="past"><svg class="li" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/></svg> 過去</button><button class="btn primary small" data-mact="add">+ 追加</button></div>'}</div>`;
    if(adding)h+=addForm();
    h+=`<input type="search" id="ml-q" class="ml-q" placeholder="名前・場所で検索" value="${esc(q)}" autocomplete="off">`;
    if(k==='all'&&!past)h+=seg('shop',[['','一覧'],['place','所在'],['1','買い物']],pv?'place':shop?'1':'');
    if(k==='clothes'&&!past)h+=seg('report',[['','一覧'],['place','所在'],['coord','コーデ'],['try','試着'],['1','分析']],trying?'try':report);
    if(k==='makeup'&&!past)h+=seg('mseg',[['','メイク全部'],['place','所在']],mpv?'place':'');
    return h+`<div id="ml-body"${hasFreq(k)?' class="ml-mini"':''}>${body(k)}</div><button class="btn small wide" data-mact="reload">Notionから読み直す</button>`;
  }
  /* 食材タブ用: 持ち物リストの食べものを、置き場所ごとに分ける */
  const FOODSUB=['冷蔵・生鮮','惣菜・作ったもの','冷凍','常備・乾物・レトルト','おやつ・飲み物','調味料'];
  function areaOf(r){
    const s=subName(r);
    if(s==='冷凍'||/冷凍/.test(r.name))return 'fz';
    if(s==='冷蔵・生鮮'||s==='惣菜・作ったもの'||r.places.includes('冷蔵庫/冷凍庫'))return 'fr';
    return 'pt';
  }
  /* 書き方が違うだけの同じ食材を見分けるための名前(別の物はまとめない) */
  const SAME=[[/卵|玉子/g,'たまご'],[/人参/g,'にんじん'],[/林檎/g,'りんご'],[/馬鈴薯|じゃが芋/g,'じゃがいも'],[/玉葱|玉ねぎ/g,'たまねぎ'],[/椎茸/g,'しいたけ'],[/胡瓜/g,'きゅうり'],[/茄子/g,'なす'],[/苺/g,'いちご'],[/生姜/g,'しょうが'],
    [/大蒜/g,'にんにく'],[/鶏/g,'とり'],[/豚/g,'ぶた'],[/胸/g,'むね'],[/挽き?|引き肉/g,m=>m[0]==='引'?'ひき肉':'ひき'],[/(合い?|あい)[ひび]き/g,'あいびき'],[/大根\s*だいこん/g,'だいこん'],[/大根/g,'だいこん'],[/白菜/g,'はくさい'],[/豆腐/g,'とうふ'],[/納豆/g,'なっとう'],
    [/うぃんなー(そーせーじ)?|ういんなー(そーせーじ)?/g,'そーせーじ'],[/(こま切れ|こまぎれ|小間切れ|こま)肉?$/g,'こま'],[/(ばら)肉?$/g,'ばら']];
  const sameKey=name=>{
    let t=String(name||'').normalize('NFKC').replace(/\s*-\s*google\s*検索$/i,'').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60));
    t=t.replace(/(\S)[\s・]+/g,'$1');
    for(const [re,to] of SAME)t=t.replace(re,to);
    return t;
  };
  /* メーカーもメモも写真も無い食材は、過去フォルダに残さず捨てる(Notion のゴミ箱。戻せる) */
  const plainFood=r=>big(r)===1&&![r.bought,brandOf(r),r.memo,r.rating,r.link,r.thumb,r.cover,r.ext,r.ingredients].some(Boolean);
  /* 画面で1つにまとめている同じ食材は、一緒に捨てる(残すと次の1つがまた出てくる) */
  const twins=r=>{const key=x=>sameKey(nameOf(x))+'|'+areaOf(x);return ((data['持ち物リスト']||{}).rows||[]).filter(x=>plainFood(x)&&key(x)===key(r)).slice(0,20)};
  const toss=r=>remove(twins(r));
  /* 捨てる: すぐ画面から消して「元に戻す」を出す(iPhone で出ないことがある確認の窓は使わない) */
  const goneChain={};
  function remove(list){
    if(!list.length)return;
    const back=list.map(r=>({r,status:r.status,places:(r.places||[]).slice()}));
    back.forEach(({r,status})=>{const c=data[status];if(c)c.rows=c.rows.filter(x=>x.id!==r.id);moved[r.id]={t:Date.now(),v:{status:'捨てた'}}});
    keep(CACHE,data);sel=null;draft=null;note='';redraw();
    const restore=()=>back.forEach(({r,status,places})=>{delete moved[r.id];r.status=status;r.places=places;const c=data[status];if(c&&!c.rows.some(x=>x.id===r.id))c.rows.push(r)});
    const send=(r,status,places)=>goneChain[r.id]=(goneChain[r.id]||Promise.resolve()).then(async()=>{
      await api('list-edit',{page_id:r.id,places});
      await api('list-update',{page_id:r.id,status});
    });
    const fail=e=>{restore();keep(CACHE,data);note='捨てられませんでした: '+e.message;redraw();window.MochiToast&&MochiToast(note)};
    back.forEach(({r,places})=>{send(r,'捨てた',[...places.slice(0,9),GONE]).catch(e=>{goneChain[r.id]=null;fail(e)})});
    window.MochiToast&&MochiToast(`${nameOf(list[0])}を捨てました。`,()=>{
      restore();keep(CACHE,data);redraw();
      back.forEach(({r,status,places})=>{send(r,status,places).catch(e=>{goneChain[r.id]=null;window.MochiToast&&MochiToast('元に戻せませんでした: '+e.message)})});
    });
  }
  /* 食材欄: アイコンを長押しで持ち上げ、ゴミ箱へ動かすと捨てる。動かさずに離すと確認を出す */
  let press=null, swallow=0;
  const endPress=()=>{if(!press)return;clearTimeout(press.t);clearInterval(press.scroll);if(press.tray)press.tray.remove();if(press.ghost)press.ghost.remove();if(press.held){press.el.classList.remove('dragging');window.MochiBin&&MochiBin.hot(false)}press=null};
  const place=(x,y)=>{press.ghost.style.left=x+'px';press.ghost.style.top=y+'px'};
  function pressStart(el,x,y){
    press={el,id:el.dataset.id,x,y,held:false,moved:false,from:el.closest('.ml-grid.food')?null:String(el.dataset.spot).split('pl:')[1]||''};
    press.t=setTimeout(()=>{
      press.held=true;
      try{navigator.vibrate&&navigator.vibrate(20)}catch(_){}
      if(press.from!==null){carryStart(el);return}
      const g=el.cloneNode(true);g.removeAttribute('data-mact');g.classList.add('ml-ghost');g.style.width=el.offsetWidth+'px';
      el.closest('.ml-grid').appendChild(g);press.ghost=g;el.classList.add('dragging');place(press.x,press.y);
    },350);
  }
  function pressMove(x,y){
    if(!press)return;
    const far=Math.hypot(x-press.x,y-press.y)>12;
    if(!press.held){if(far)endPress();return} /* 持ち上げる前に指が動いたらスクロール */
    if(far)press.moved=true;
    place(x,y);
    if(press.from!==null){press.cx=x;press.cy=y;aim(x,y);return}
    window.MochiBin&&MochiBin.hot(MochiBin.over(x,y));
  }
  function pressEnd(x,y){
    if(!press)return;
    if(press.from!==null){
      const {held,moved,id,from}=press, to=held&&moved?dropAt(x,y):null;
      endPress();if(!held)return;
      swallow=Date.now()+700;
      const r=find(id);if(r&&to)moveTo(r,from,to.dataset.drop);
      return;
    }
    const {held,moved,id}=press, bin=held&&window.MochiBin&&MochiBin.over(x,y);
    endPress();if(!held)return;
    swallow=Date.now()+700; /* 指を離した時に詳細が開かないように */
    const r=find(id);if(!r)return;
    if(bin)drop(r);
    else if(!moved){
      if(plainFood(r))toss(r);
      else if(window.confirm(`「${nameOf(r)}」をレビューに移しますか?`))update(r,{status:'捨てた'});
    }
  }
  const DRAGGABLE='.ml-grid.food .ml-cell, .ml-cell[data-spot*="pl:"]';
  const cellOf=e=>e.target.closest&&e.target.closest('.ml-grid.food .ml-cell[data-id], .ml-cell[data-spot*="pl:"][data-id]');
  /* 所在: 長押しで持ち上げて、別の家具か、下に出る場所の名前の上で離すと移動する */
  const placeLabel=p=>{const n=Object.keys(POUCHES).find(k=>POUCHES[k]===p);return n?'ポーチ'+MARK[n]:p};
  function carryStart(el){
    const r=find(press.id);if(!r)return;
    const wear=big(r)===6&&!isSmall(r);
    const names=[...([3,4,5].includes(big(r))?Object.values(POUCHES):[]),...(big(r)===3?makeupPlaces():wear?clothesPlaces():allPlaces())].filter(p=>p!==press.from);
    const tray=document.createElement('div');tray.className='pl-tray';
    tray.innerHTML=`<p>移動先の上で指を離す</p><div>${names.map(p=>`<span data-drop="${esc(p)}">${esc(placeLabel(p))}</span>`).join('')}</div>`;
    document.body.appendChild(tray);press.tray=tray;
    const g=el.cloneNode(true);g.removeAttribute('data-mact');g.classList.add('pl-ghost');g.style.width=el.offsetWidth+'px';
    document.body.appendChild(g);press.ghost=g;el.classList.add('dragging');press.cx=press.x;press.cy=press.y;place(press.x,press.y);
    /* 画面の上の端・下の枠のすぐ上では、少しずつ送る */
    press.scroll=setInterval(()=>{
      if(!press||!press.moved)return;
      const low=press.tray.getBoundingClientRect().top;
      const d=press.cy<90?-10:press.cy<low&&press.cy>low-60?10:0;
      if(d){scrollBy(0,d);aim(press.cx,press.cy)}
    },16);
  }
  const dropAt=(x,y)=>{const e=document.elementFromPoint(x,y);return e&&e.closest('[data-drop]')};
  function aim(x,y){
    const t=dropAt(x,y);
    if(press.over&&press.over!==t)press.over.classList.remove('pl-over');
    press.over=t;if(t)t.classList.add('pl-over');
  }
  function moveTo(r,from,to){
    if(!to||to===from)return;
    const before=r.places.slice(), rest=before.filter(p=>p!==from||!isTag(from));
    const next=isTag(to)?[...rest.filter(p=>p!==to),to]:[...rest.filter(isTag),to];
    const send=places=>{
      const old=r.places.slice();r.places=places;note='';keep(CACHE,data);redraw();
      pouchChain[r.id]=(pouchChain[r.id]||Promise.resolve()).then(async()=>{
        try{await api('list-edit',{page_id:r.id,places})}
        catch(e){r.places=old;keep(CACHE,data);note='保存できませんでした: '+e.message;redraw();window.MochiToast&&MochiToast(note)}
      });
    };
    send(next);
    window.MochiToast&&MochiToast(`${nameOf(r).slice(0,20)}を「${placeLabel(to)}」に移しました。`,()=>send(before));
  }
  /* 指の操作は touch イベントで追う(iPhone は途中で pointercancel が来ることがある)。触った要素そのものにつなぐ */
  document.addEventListener('touchstart',e=>{
    endPress();swallow=0;
    const el=e.touches.length===1&&cellOf(e);if(!el)return;
    const t=e.target;
    pressStart(el,e.touches[0].clientX,e.touches[0].clientY);
    const move=ev=>{if(press&&press.held&&ev.cancelable)ev.preventDefault();const p=ev.touches[0];pressMove(p.clientX,p.clientY)};
    const up=ev=>{off();if(press&&press.held&&ev.cancelable)ev.preventDefault();const p=ev.changedTouches[0];pressEnd(p.clientX,p.clientY)};
    const cancel=()=>{off();endPress()};
    const off=()=>{t.removeEventListener('touchmove',move);t.removeEventListener('touchend',up);t.removeEventListener('touchcancel',cancel)};
    t.addEventListener('touchmove',move,{passive:false});t.addEventListener('touchend',up,{passive:false});t.addEventListener('touchcancel',cancel);
  },{passive:true});
  /* マウス */
  document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')return;endPress();swallow=0;const el=cellOf(e);if(el&&!(e.button>0))pressStart(el,e.clientX,e.clientY)});
  document.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')pressMove(e.clientX,e.clientY)});
  document.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')pressEnd(e.clientX,e.clientY)});
  document.addEventListener('scroll',()=>{if(press&&!press.held)endPress()},true);
  window.addEventListener('click',e=>{if(Date.now()<swallow&&e.target.closest&&e.target.closest(DRAGGABLE)){e.preventDefault();e.stopImmediatePropagation()}swallow=0},true);
  document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest(DRAGGABLE))e.preventDefault()});
  /* ゴミ箱に入れた物 */
  function drop(r){
    if(!plainFood(r)){ /* ブランドや写真がある物は過去フォルダへ */
      update(r,{status:'捨てた'});
      window.MochiToast&&MochiToast(`${nameOf(r)}をレビューに移しました。`,()=>update(r,{status:'持ち物リスト'}));return}
    remove(twins(r));
  }
  const foodRows=()=>((data['持ち物リスト']||{}).rows||[]).filter(r=>big(r)===1);
  function food(filter){
    setTimeout(()=>{load('持ち物リスト');watch()},0);
    /* 冷蔵庫に出すのは、注文の履歴から分かる物(購入日がある物)。手で入れた食材は食材の表にある */
    const rows=foodRows().filter(r=>r.bought).filter(r=>filter(areaOf(r),subName(r)==='調味料',r));
    /* 同じ名前は1つだけ出す(Notion の行は消さない)。貼った画像がある方を残す */
    const uniq=new Map();
    rows.forEach(r=>{const k=sameKey(nameOf(r))+'|'+areaOf(r),o=uniq.get(k);if(!o||(!(o.thumb||o.cover)&&(r.thumb||r.cover))||r.id===sel)uniq.set(k,r)});
    const html=bySub([...uniq.values()]).sort((a,b)=>FOODSUB.indexOf(a[0])-FOODSUB.indexOf(b[0])).map(([name,l])=>`<div class="cgrp"><span class="cgl">${esc(name)}</span><div class="ml-grid food">${list(l)}</div></div>`).join('');
    return {n:uniq.size,html,names:[...uniq.values()].map(nameOf)};
  }

  /* 感想に【優先】がある食べ物は、早めに使う物として食材タブの上に出す */
  const isPri=r=>/【優先】/.test(r.memo||'');
  function priority(){
    const l=foodRows().filter(r=>isPri(r)&&!(r.places||[]).some(p=>p==='削除'||p===GONE));
    return l.length?`<div class="urgent"><div class="comp-h"><span>優先して使う</span><span class="num">${l.length}</span></div><div class="ml-grid food">${l.map(r=>itemH(r,'pri')).join('')}</div></div>`:'';
  }

  /* 食材タブの「レビュー」: 今ある物と食べ終わった物のうち、ブランドや購入が分かる食べ物 */
  function review(){
    setTimeout(()=>{load('持ち物リスト');load('捨てた');watch()},0);
    if(!token())return '<p class="muted">持ち物タブで合言葉を入れると表示されます。</p>';
    const of=s=>((data[s]||{}).rows||[]).filter(r=>big(r)===1&&reviewable(r));
    const part1=(title,l)=>l.length?`<h3 class="zone-h"><span>${title}</span><span class="num">${l.length}</span></h3><div class="ml-grid">${l.slice().sort((a,b)=>String(b.added||'').localeCompare(String(a.added||''))).map(r=>itemH(r,'rv')).join('')}</div>`:'';
    const done=of('捨てた'), now=of('持ち物リスト');
    let h=note?`<p class="msg bad">${esc(note)}</p>`:'';
    if(!data['持ち物リスト']||!data['捨てた'])h+='<p class="muted">Notionから読み込み中…</p>';
    else if(!done.length&&!now.length)h+='<p class="muted">まだありません。</p>';
    return h+part1('食べ終わった物',done)+part1('今ある物',now);
  }
  /* 手で入れた食材でブランドがある物は、使い切った時にレビューへ残す */
  async function keepReview(f){
    const brand=String((f&&f.brand)||'').trim();
    if(!brand||f.sea||!token())return;
    try{
      await load('捨てた',true);
      const rows=(data['捨てた']||{}).rows;
      if(!rows||rows.some(r=>r.name===f.name&&brandOf(r)===brand))return;
      const sub={fz:'冷凍食品',pt:'乾物'}[f.area]||'生物';
      const j=await api('list-create',{name:f.name,status:'捨てた',type:'キッチン',sub});
      const e=await api('list-edit',{page_id:j.row.id,brand,bought:String(f.added||'').slice(0,10)||todayStr()});
      rows.push(e.row);keep(CACHE,data);redraw();
    }catch(e){window.MochiToast&&window.MochiToast('レビューに残せませんでした: '+e.message)}
  }

  /* Cloudflare の控え用: 一覧を渡す/空の端末に戻す */
  window.MochiList={priority,screen:()=>({report,shop,pv,mpv,order}),setScreen:v=>{report=String(v.report||'');shop=!!v.shop;pv=!!v.pv;mpv=!!(v.mpv||v.pouch);order=v.order==='recent'?'':String(v.order||'')},binTap:id=>{const r=find(id);if(r)drop(r)},sortCount:()=>((data['持ち物リスト']||{}).rows||[]).filter(r=>big(r)===9).length,view,food,review,keepReview,snapshot:()=>data,restore:d=>{let n=0;for(const s in d||{})if(!data[s]&&d[s]&&Array.isArray(d[s].rows)){data[s]={rows:d[s].rows,t:0};n++}if(n){keep(CACHE,data);redraw()}}};

  const find=id=>{for(const s in data){const r=data[s].rows.find(x=>x.id===id);if(r)return r}return null};
  async function update(r,change){
    const before=Object.assign({},r);
    Object.assign(r,change);note='';
    if(change.bought){r.added=change.bought;r.bought=true}
    touch(r,Object.keys(change).concat(change.bought?['added','bought']:[]));
    if(change.status){
      data[before.status].rows=data[before.status].rows.filter(x=>x!==r);
      if(data[change.status])data[change.status].rows.push(r);
      sel=null;
    }
    keep(CACHE,data);redraw();
    try{await api('list-update',Object.assign({page_id:r.id},change))}
    catch(e){
      /* 保存できなかった変更は、この端末にも残さない */
      for(const k of Object.keys(change))r[k]=before[k];
      r.added=before.added;r.bought=before.bought;delete moved[r.id];
      if(change.status){
        if(data[change.status])data[change.status].rows=data[change.status].rows.filter(x=>x!==r);
        if(data[before.status]&&!data[before.status].rows.includes(r))data[before.status].rows.push(r);
      }
      keep(CACHE,data);note='保存できませんでした: '+e.message;redraw();
      await load(before.status,true);
    }
  }
  document.addEventListener('click',async e=>{
    const el=e.target.closest('[data-mact]');if(!el)return;
    const a=el.dataset.mact, id=el.dataset.id, v=el.dataset.v, r=id&&find(id);
    if(a==='pick'){picking2={id,g:''};paint();return}
    if(a==='pickg'){if(picking2){const g=PICK.find(x=>x[0]===v);
      /* 中身が1つだけの枠は、そのまま決まる */
      if(g&&g[1].length===1){const t=picking2.id;picking2=null;paint();sortTo(t,g[1][0][1])}else{picking2.g=v;paint()}}return}
    if(a==='pickclose'){picking2=null;paint();return}
    if(a==='wp'){wp=v;paint();return}
    if(a==='wfriend'){const n=((document.getElementById('ml-wf')||{}).value||'').trim().replace(/の?家$/,'');if(n){wp=n+'の家';paint()}return}
    if(a==='wput'&&r&&wp){const to=wp;wq='';setPlace(r,to);window.MochiToast&&MochiToast(`${nameOf(r)}を「${to}」に入れました。`);return}
    if(a==='wnew'&&wq&&wp){
      const name=wq,to=wp;el.disabled=true;el.textContent='登録しています…';note='';
      try{
        const j=await api('list-create',{name,status:'持ち物リスト'}),c=data['持ち物リスト'];
        if(c&&!c.rows.some(x=>x.id===j.row.id)){c.rows.push(j.row);keep(CACHE,data)}
        wq='';setPlace(find(j.row.id)||j.row,to);window.MochiToast&&MochiToast(`${name}を登録して「${to}」に入れました。`);
      }catch(x){note='登録できませんでした: '+x.message;redraw()}
      return;
    }
    if(a==='wa'){wa=v;ws='';wq='';wp=/実家/.test(v)?v:'';sel=null;draft=null;redraw();window.scrollTo(0,0);return}
    if(a==='ws'){ws=ws===v?'':v;wq='';{const s=window.MochiRoom.spots.find(x=>x[0]===ws);wp=s?(s[3].find(p=>PLACES.includes(p))||s[3][0]):ws}sel=null;draft=null;paint();const m=document.getElementById('mw-list');if(m)m.scrollIntoView({behavior:'smooth',block:'nearest'});return}
    if(a==='pickset'){const t=picking2&&picking2.id;picking2=null;paint();if(t)sortTo(t,v);return}
    if(a==='sel'){const spot=el.dataset.spot||'';sel=sel===id&&selSpot===spot?null:id;selSpot=spot;draft=null;more='';note='';paint();
      if(sel&&r&&r.thumb&&!r.cover&&!fresh(imgs[id])&&!inflight.has(id)){queue.add(id);pump()}}
    else if(a==='zoom')zoom(v);
    else if(a==='phototidy'){tidy=tidy===id?'':id;redraw()}
    else if(a==='photodel'&&r)photoDel(r,v);
    else if(a==='cancel'){draft=null;more='';note='';paint()}
    else if(a==='ysearch'&&draft&&!draft.searching)ysearch();
    else if(a==='ypick'&&draft){draft.imageUrl=v;draft.photo='';draft.removeImage=false;paint()}
    else if(a==='noimg'&&draft){draft.removeImage=true;draft.photo='';draft.imageUrl='';paint()}
    else if(a==='apply'&&r&&draft)apply(r);
    else if(a==='filter'){freq=v;redraw()}
    else if(a==='order'){order=v;sel=null;if(v){freq='';part=''}redraw(); /* 並べ替えは、絞り込みを外して全部から出す */
      /* 古い控えには追加日が無いので、読み直す */
      const s=statusOf(cur);if(v&&((data[s]||{}).rows||[]).some(x=>x.added===undefined))load(s,true)}
    else if(a==='loc'){loc=v;moving=false;trying=false;sel=null;draft=null;redraw()}
    else if(a==='trying'){trying=!trying;if(trying)loadBody();moving=false;loc='';sel=null;draft=null;redraw()}
    else if(a==='tp'&&r){if(picked.has(r.id))picked.delete(r.id);else if(picked.size>=4){window.MochiToast&&MochiToast('一度に選べるのは4点までです。');return}else picked.add(r.id);compose()}
    else if(a==='share')shareOutfit();
    else if(a==='tcopy'){navigator.clipboard.writeText(tryText()).then(()=>window.MochiToast&&MochiToast('依頼文をコピーしました。'),()=>window.MochiToast&&MochiToast('コピーできませんでした。'))}
    else if(a==='moving'){trying=false;moving=!moving;loc='';sel=null;draft=null;redraw()}
    else if(a==='dest'){dest=v;redraw()}
    else if(a==='mv'&&r)setHome(r,homeOf(r)===dest?'':dest);
    else if(a==='home'&&r)setHome(r,v||'');
    else if(a==='pouch'){pouch=v||'';picking=false;sel=null;draft=null;redraw()}
    else if(a==='picking'){picking=!picking;if(!picking)pouch='';sel=null;paint()}
    else if(a==='pk'&&r){const n=v||pouch||'1';setPouch(r,n,!inPouch(r,n))}
    else if(a==='part'){part=v;sel=null;draft=null;paint()}
    else if(a==='report'){trying=v==='try';report=trying?'':v;if(trying)loadBody();if(v==='coord')load('捨てた');moving=false;putting=false;if(v){order='';loc=''}sel=null;draft=null;redraw()}
    else if(a==='putting'){putting=!putting;sel=null;draft=null;paint()}
    else if(a==='pl1'&&r){setPlace(r,placeOf(r)===v?'':v)}
    else if(a==='put'&&r){if(putTo)setPlace(r,placeOf(r)===putTo?'':putTo);else window.MochiToast&&MochiToast('先に入れる場所を選んでください。')}
    else if(a==='unset'){unsetOpen=!unsetOpen;sel=null;paint()}
    else if(a==='fopen'){fopen=!fopen;paint()}
    else if(a==='reponly'){repOnly=!repOnly;sel=null;draft=null;paint()}
    else if(a==='fclear'){repOnly=false;order='';part='';freq='';loc='';if(window.MochiWear)MochiWear.clear();sel=null;draft=null;redraw()}
    else if(a==='more'&&r){more=more===r.id?'':r.id;draft=null;note='';paint()}
    else if(a==='mseg'){mpv=v==='place';pouch='';picking=false;putting=false;freq='';part='';sel=null;draft=null;redraw()}
    else if(a==='fill'){pouch=v;picking=true;sel=null;paint()}
    else if(a==='shop'){pv=v==='place';if(pv){loc=''}shop=v==='1';putting=false;sel=null;draft=null;redraw()}
    else if(a==='freq'&&r)update(r,{freq:r.freq===v?'':v});
    else if(a==='irr'&&r)setIrr(r,!isIrr(r));
    else if(a==='qty'&&r)update(r,{qty:Math.max(1,(r.qty==null?1:r.qty)+Number(v))});
    else if(a==='status'&&r){if(v==='捨てた'&&!window.confirm(`「${nameOf(r)}」を${big(r)===1?'レビュー':'過去フォルダ'}に移しますか?`))return;update(r,{status:v})}
    else if(a==='toss'&&r)toss(r);
    else if(a==='discard'&&r)remove([r]);
    else if(a==='rate'&&r)update(r,{rating:r.rating===Number(v)?0:Number(v)});
    else if(a==='past'){past=!past;sel=null;draft=null;adding=false;note='';redraw()}
    else if(a==='repeat'&&r&&(window.MochiWear&&MochiWear.repeated(r),true))update(r,Object.assign({status:'持ち物リスト',qty:1},r.bought!==undefined?{bought:todayStr()}:{}));
    else if(a==='reload'){imgs={};keep(IMG,imgs);load(statusOf(cur),true);redraw()}
    else if(a==='add'){adding=!adding;redraw()}
    else if(a==='token'){const i=document.getElementById('ml-token'),t=((i&&i.value)||'').trim();if(t){try{localStorage.setItem('mochimono-token',t)}catch(x){}if(window.mochiNsStart)window.mochiNsStart();redraw()}}
    else if(a==='save'){
      const name=document.getElementById('ml-name').value.trim();if(!name)return;
      const [type,sub]=document.getElementById('ml-sub').value.split('|');
      const status=statusOf(cur);el.disabled=true;note='';
      try{
        const j=await api('list-create',{name,status,type,sub,url:document.getElementById('ml-url').value.trim(),bought:(document.getElementById('ml-bought')||{}).value});
        /* ブランドなどと写真は、できたページに書き足す。失敗しても、追加した物は残る */
        const val=k=>(document.getElementById('ml-'+k).value||'').trim(), files=[...document.getElementById('ml-photos').files];
        const more_={};['brand','price','shop'].forEach(k=>{if(val(k))more_[k]=val(k)});
        let row=j.row;
        try{
          if(Object.keys(more_).length)row=(await api('list-edit',{page_id:row.id,...more_})).row;
          if(files.length){
            el.textContent='写真を保存しています…';
            try{await MochiPhotos.upload(row.id,files)}
            catch(x){ /* サーバーが古い間は、1枚目だけを商品の画像にする */
              row=(await api('list-edit',{page_id:row.id,photo:(await MochiPhotos.shrink(files[0])).split(',')[1]})).row;
              if(files.length>1)note='1枚目だけ保存しました。2枚目以降は、サーバー側のコードの貼り替え後に足せます。';
            }
          }
        }catch(x){note='追加はできましたが、一部を保存できませんでした: '+x.message}
        if(data[status]){data[status].rows.push(row);keep(CACHE,data)}
        adding=false;q=name;
      }catch(x){el.disabled=false;note='追加できませんでした: '+x.message;paint();return}
      redraw();
    }
  });
  document.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.msel;if(!k)return;sel=null;draft=null;if(k==='order'){order=e.target.value;if(order){freq='';part=''}redraw();const s_=statusOf(cur);if(order&&((data[s_]||{}).rows||[]).some(x=>x.added===undefined))load(s_,true);return}if(k==='freq'){freq=e.target.value;redraw()}else{part=e.target.value;paint()}});
  document.addEventListener('change',e=>{const id=e.target.dataset&&e.target.dataset.mbig;if(!id)return;
    const t=document.getElementById(id);const one=(PICK.find(x=>x[0]===e.target.value)||[0,[]])[1], v=one.length===1?one[0][1]:'';
    t.innerHTML=smallOpts(e.target.value,v,'細かい枠を選ぶ');if(id==='ml-e-kind'&&draft)draft.kind=v});
  document.addEventListener('change',e=>{const id=e.target.dataset&&e.target.dataset.mmemo,r=id&&find(id);if(r)update(r,{memo:e.target.value.trim()})});
  document.addEventListener('change',e=>{const id=e.target.dataset&&e.target.dataset.ming,r=id&&find(id);if(r)update(r,{ingredients:e.target.value.trim()})});
  document.addEventListener('input',e=>{if(e.target.id==='ml-q'){q=e.target.value.trim();paint()}});
  /* 結果だけを差し替える(入力欄を作り直すと、日本語の変換が切れる) */
  document.addEventListener('input',e=>{if(e.target.id==='ml-wq'){wq=e.target.value.trim();const el=document.getElementById('mw-res');if(el){el.innerHTML=foundH();watch()}}});
  document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.mf;if(k&&draft)draft[k]=e.target.value});
  document.addEventListener('change',async e=>{
    if(e.target.id!=='ml-e-photo'||!draft||!e.target.files[0])return;
    const d=draft;
    try{d.photo=await shrink(e.target.files[0]);d.removeImage=false;note=''}catch(x){note=x.message}
    if(draft===d)paint();
  });
  /* Notion の画像の URL は1時間で切れるので、読めなければ読み直す */
  const retried=new Set();
  /* ホーム画面のアプリは開いたまま戻ってくるので、その時も読み直す(Muse などが外から足した物が出るように) */
  document.addEventListener('visibilitychange',()=>{const st=statusOf(cur),c=data[st];if(!document.hidden&&document.getElementById('ml-body')&&!draft&&c&&Date.now()-c.t>30e3)load(st,true)});
  document.addEventListener('error',e=>{const id=e.target&&e.target.dataset&&e.target.dataset.mcover;if(id&&!retried.has(id)){retried.add(id);load(statusOf(cur),true)}},true);
  /* 期限切れなどで読めない画像は、取り直す */
  document.addEventListener('error',e=>{const id=e.target&&e.target.dataset&&e.target.dataset.mbroken;if(id){imgs[id]={u:'',t:Date.now()};keep(IMG,imgs);paint()}},true);

  /* Amazon に画像が無い時(1px の画像が返る)は、Notion のページの画像を探す */
  const noAmazon=t=>{const id=t&&t.dataset&&t.dataset.maz;if(id){imgs[id]={skip:1,t:0};keep(IMG,imgs);paint()}};
  document.addEventListener('load',e=>{const t=e.target;if(t&&t.naturalWidth<=1)noAmazon(t)},true);
  document.addEventListener('error',e=>noAmazon(e.target),true);

  /* LIPS の画像は「左に商品、右に文字」の横長なので、小さいアイコンでは商品の所だけを切り抜く */
  document.addEventListener('load',e=>{
    const t=e.target,id=t&&t.dataset&&t.dataset.mbroken;if(!id||t.parentNode.classList.contains('lips'))return;
    const r=find(id);if(!r||!/^https?:\/\/[^/]*lipscosme\.com\//.test(r.link)||t.naturalWidth<t.naturalHeight*1.6)return;
    const box=document.createElement('span');box.className='ml-pic lips';t.replaceWith(box);t.className='';box.appendChild(t);
  },true);

  if(window.MochiWear)MochiWear.init({api,redraw:()=>paint(),find:id=>find(id),letgo:r=>update(r,{freq:r.freq==='手放し候補'?'':'手放し候補'}),open:r=>{report='';part='';selSpot='';sel=r.id;draft=null;redraw();setTimeout(()=>{const el=document.querySelector(`[data-mact="sel"][data-id="${r.id}"]`);if(el)el.scrollIntoView({block:'center'})},50)}});

  if(window.MochiShelf)MochiShelf.init({api,redraw:()=>paint(),find:id=>find(id),discard:r=>{if(window.confirm(`「${nameOf(r)}」を過去フォルダに移しますか?`))update(r,{status:'捨てた'})}});
  if(window.MochiBuy)MochiBuy.init({api,redraw:()=>paint()});

  const style=document.createElement('style');
  style.textContent=`.ml-dd{position:relative;display:inline-block;margin:2px 6px 4px 0;padding:4px 10px;border-radius:99px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink-2);font-size:.72rem;font-weight:700;line-height:1.5}
.ml-dd::after{content:' ▾'}
.ml-dd select{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:16px;-webkit-appearance:none;appearance:none}
.ml-q{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 14px;border-radius:99px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);margin:6px 0}
.ml-group{margin:4px 0}
.ml-head{display:flex;justify-content:space-between;margin:12px 2px 6px;font-size:.8rem;font-weight:900;color:var(--ink)}
.ml-group .zone-h{font-size:.75rem;margin:8px 2px 4px}
.ml-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:8px 6px;grid-auto-flow:row dense}
.ml-fbar{display:flex;gap:6px;margin:4px 0}
.ml-fbar .btn:first-child{flex:1;min-width:0;text-align:left}
.ml-fbar .ml-bought{flex:none}
.ml-fpanel{display:flex;flex-wrap:wrap;gap:6px;padding:8px;border:1.5px solid var(--line);border-radius:12px;margin-bottom:6px}
.ml-fpanel .fcats{width:100%;margin:0}
.pl-add{margin-left:8px}
.ml-head:has(.pl-add) .num{margin-left:auto}
.ml-head:has(.pl-add){align-items:center}
.pl-pouch::before{content:'';display:block;height:6px;margin:0 8px 8px;background:repeating-linear-gradient(90deg,#d995aa 0 4px,transparent 4px 7px);border-radius:3px}
.pl .ml-grid:empty{min-height:34px}
.ml-mini .ml-grid{grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px 4px}
.ml-mini .ml-cell .ml-pic .li{width:18px;height:18px}
.ml-mini .ml-cell span.ml-pic.glyph{font-size:16px}
.ml-mini .pl .ml-grid{gap:8px 0}
.ml-mini .ml-cell .ml-name,.ml-mini .ml-cell .ml-brand{font-size:.56rem}
.ml-reprow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ml-reprow .lbl{margin:0}
.ml-rep{font-size:.5rem;font-weight:800;color:var(--pop-ink);line-height:1.3}
.pl .ml-rep{display:none}
.ml-detail{gap:5px!important;padding:8px!important;font-size:.72rem}
.ml-detail *{min-width:0}
.ml-detail .btn{min-height:30px!important;height:auto;padding:4px 14px!important;font-size:.72rem!important;border-radius:99px;width:auto!important;align-self:flex-start}
.ml-detail .two .btn{align-self:center}
.ml-detail label{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0}
.ml-detail input,.ml-detail select,.ml-detail textarea{font-size:13px!important;min-height:32px;padding:4px 8px;border-radius:9px;box-sizing:border-box;width:100%;max-width:100%}
.ml-detail input[type=date]{-webkit-appearance:none;appearance:none;display:block;width:150px;height:30px!important;min-height:30px!important;margin:0}
.ml-detail input[type=file],.ml-detail input[type=checkbox],.ml-detail input[type=radio]{width:auto}
.ml-detail textarea{min-height:34px}
.ml-detail .fcats{gap:4px;margin:0}
.ml-detail .fcats button{min-height:28px;padding:2px 9px;font-size:.68rem}
.ml-detail .lbl{font-size:.64rem;margin:2px 0 0}
.ml-detail .stepper{gap:6px}
.ml-detail .stepper button{width:28px;height:28px;min-width:28px;min-height:28px;font-size:.9rem}
.ml-detail .ml-full{font-size:.8rem}
.ml-detail .ml-thumb,.ml-detail .ml-thumb img{width:56px;height:56px}
.ml-detail .nslink{font-size:.68rem;min-height:0;padding:4px 10px}
.ml-detail .wr-box{margin:2px 0;padding:6px}
.ml-detail .wr-row input{width:auto}
.ml-detail .wr-row input[type=number]{width:5em}
.ml-cell[data-spot*="pl:"]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.ml-cell[data-spot*="pl:"] img{-webkit-touch-callout:none;pointer-events:none}
.ml-cell.dragging{opacity:.25}
.pl-ghost{position:fixed;z-index:120;pointer-events:none;transform:translate(-50%,-80%) scale(1.2)}
.pl-ghost .ml-name,.pl-ghost .ml-brand,.pl-ghost .ml-exp,.pl-ghost .ml-rep{display:none}
.pl-tray{position:fixed;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:110;background:var(--surface);border:1.5px solid var(--line);border-radius:16px;box-shadow:0 6px 24px rgba(20,60,90,.22);padding:8px;max-height:40vh;overflow:hidden}
.pl-tray p{margin:0 0 6px;font-size:.66rem;color:var(--ink-2);text-align:center}
.pl-tray div{display:flex;flex-wrap:wrap;gap:5px;justify-content:center}
.pl-tray span{padding:8px 10px;border-radius:99px;background:#e3f4fd;font-size:.7rem;font-weight:700;border:2px solid transparent}
.pl-tray span.pl-over{background:#8fd0ee;border-color:#3198d2}
section.pl-over{outline:3px dashed #3198d2;outline-offset:2px;border-radius:12px}
.ml-panel input[type=date],.field input[type=date]{-webkit-appearance:none;appearance:none;display:block;min-width:0;width:100%;max-width:100%;box-sizing:border-box}
.ml-detail input[type=date]{width:150px}
.pl-field{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0}
.pl-field select,.pl-field input{flex:1;min-width:120px;min-height:38px;font:inherit;padding:4px 8px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink)}
.pl{border-radius:14px;padding:8px 6px;overflow:hidden}
.pl .ml-grid{gap:10px 0}
.pl .ml-cell{padding:0 3px}
.pl .ml-brand{display:none}
.pl .ml-name{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.pl .ml-panel{margin:0 0 4px}
.pl-closet{background:linear-gradient(180deg,#eef7fc,#f8fbfd);border:5px solid #d9c3a3;border-top-width:9px}
.pl-closet .ml-cell{position:relative}
.pl-closet .ml-cell::before{content:'';display:block;height:18px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 18'%3E%3Cpath d='M20 9V7c0-1 3-2 3-4a3 3 0 0 0-6 0M20 9 6 17h28z' fill='none' stroke='%237d93a3' stroke-width='1.4' stroke-linejoin='round'/%3E%3C/svg%3E") center bottom/40px 18px no-repeat}
.pl-closet .ml-cell::after{content:'';position:absolute;top:1px;left:0;right:0;height:4px;background:#b4c4cf;border-image:linear-gradient(#b4c4cf,#b4c4cf) fill 0//0 100vw}
.pl-shelf,.pl-dresser{background:#fdf8f0;border:2px solid #e6d3b6}
.pl-shelf .ml-cell::after,.pl-dresser .ml-cell::after{content:'';display:block;height:7px;margin:auto -3px 0;background:#d5b78c;border-image:linear-gradient(#d5b78c,#d5b78c) fill 0//0 100vw}
.pl-dresser{background:#fff5f8;border-color:#f1cdd8}
.pl-mirror{display:block;width:92px;height:62px;margin:0 auto 8px;border-radius:50%;background:linear-gradient(135deg,#fff 0 30%,#d8eef9 50%,#f4fbff 70%,#cde6f4);border:5px solid #e8b9c7}
.pl-first>.ml-grid{padding:0 6px 6px;border-bottom:7px solid #e8b9c7;border-radius:3px}
.pl-tile{background:#f4fbfe linear-gradient(#dceef7 1px,transparent 1px) 0 0/24px 24px;border:2px solid #cfe4ef}
.pl-tile .ml-cell::after{content:'';display:block;height:6px;margin:auto -3px 0;background:#c4d8e4;border-image:linear-gradient(#c4d8e4,#c4d8e4) fill 0//0 100vw}
.pl-case{background:#eef3f6;border:2px solid #cddae2}
.pl-case .ml-grid{gap:5px}
.pl-case .ml-cell{padding:5px 3px 3px;border-radius:8px;background:rgba(255,255,255,.75);border:1.5px solid #c8d8e2}
.pl-case .ml-cell::before{content:'';display:block;width:22px;height:4px;margin:0 auto 3px;border-radius:99px;background:#b9ccd8}
.pl-pouch{background:#fdf2f6;border:2px dashed #e8b9c7;border-radius:26px}
.ml-cell{display:flex;flex-direction:column;gap:2px;min-width:0;font:inherit;color:var(--ink);background:none;border:0;padding:0;text-align:center}
.ml-cell.on .ml-pic{outline:2px solid var(--ink)}
.ml-cell.pk.on .ml-pic{outline:2px solid #3198d2}
.ml-frame{position:relative;display:block;width:100%;border:2.5px solid #5cb3e4;border-radius:12px;overflow:hidden}
.ml-frame em{position:absolute;left:0;right:0;bottom:0;background:#5cb3e4;color:#fff;font-style:normal;font-size:9px;font-weight:800;line-height:1.5;text-align:center}
.ml-frame.f{border-color:#8f9be0}.ml-frame.f em{background:#8f9be0}
.ml-frame .ml-pic{border-radius:0}
.mw-map{display:grid;grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr;gap:10px}
.mw-tokyo{grid-row:1/3;display:flex;flex-direction:column;align-items:flex-end;gap:8px;padding:8px;border-radius:var(--r);background:var(--surface-2);min-height:240px}
.mw-box{border:0;border-radius:var(--r);background:var(--surface);box-shadow:var(--shadow);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px;line-height:1.5}
.mw-box b{font-size:1.15rem;display:flex;flex-direction:column;align-items:center}.mw-box small{font-size:.76rem;color:var(--ink-2)}.mw-box span{font-size:.76rem;color:var(--ink-2)}
.mw-room{flex:1;align-self:stretch}.mw-other{width:96px;height:96px;border-radius:50%}.mw-other b{font-size:.9rem}
.mw-add{display:flex;flex-direction:column;gap:8px}
.rk{display:grid;grid-template-columns:1fr 1fr;gap:3px;align-items:end;padding:6px;margin:8px 0;border-bottom:5px solid #cfcac2;background:var(--surface-2);border-radius:8px}
.rk-tier{margin:8px 0 2px;font-size:.72rem;font-weight:700;color:var(--ink)}
.rk-zero{grid-template-columns:1fr;margin-top:0}.rk-zero .rk-unit.big .rk-box{height:56px}
.rk-col{display:flex;flex-direction:column;gap:2px;min-width:0}
.rk-unit{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:5px;background:#e9e8e5;border:1px solid #bdbab4;border-radius:3px}
.rk-unit.big{grid-template-columns:1fr}
.rk-box{min-width:0;height:46px;display:flex;align-items:center;justify-content:center;gap:5px;font:inherit;color:#33302c;background:#f6f5f3;border:1px solid #c4c1bb;border-radius:2px;padding:0 0 7px;box-shadow:inset 0 -8px 0 #d9d7d2}
.rk-unit.big .rk-box{height:104px}
.rk-box[aria-expanded="true"]{background:#33302c;border-color:#33302c;color:#fff;box-shadow:inset 0 -8px 0 #57534d}
.rk-box b{font-size:1.1rem}.rk-box .num{font-size:.68rem;color:inherit}
.rk-items{list-style:none;margin:0 0 8px;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px 3px;align-items:start}
.rk-items li{display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0;font-size:.55rem;line-height:1.2;text-align:center;color:var(--ink)}
.rk-items .ml-pic,.rk-items span.ml-pic.glyph{width:40px;height:40px;min-width:40px;aspect-ratio:1;flex:none;margin:0;border-radius:6px;font-size:18px}
.rk-items span.ml-pic.glyph svg{max-width:24px;max-height:24px}
.rk-items li>span:last-child{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;width:100%;overflow-wrap:anywhere}
.rk-items li.pri b,.rk-pri b{color:#c0392b}.rk-pri{margin:6px 0;font-size:.8rem;color:var(--ink)}
.rk-more>summary{padding:10px 2px;font-size:.85rem;cursor:pointer}
.mw-plan{display:block;width:100%;height:min(54vh,460px);background:#ECE8E1;border-radius:var(--r)}
.mw-pin{cursor:pointer}.mw-pin .bg{fill:#fffdf9;stroke:#8d877e;stroke-width:.6}.mw-pin text{font-size:12px;font-weight:700;text-anchor:middle;fill:#33302c}
.mw-pin.on .bg{fill:#33302c;stroke:#33302c}.mw-pin.on text{fill:#fff}
.ml-pic{width:100%;aspect-ratio:1;border-radius:10px;object-fit:cover;background:var(--sunk);display:flex;align-items:center;justify-content:center;font-size:24px;overflow:hidden}
.ml-pic .pimg{width:100%;height:100%}
.ml-pic.lips{display:block;background:#fff}
.ml-pic.lips img{display:block;width:100%;height:100%;object-fit:cover;object-position:left;transform:scale(1.55) translateX(12%);transform-origin:31% 50%}
.ml-pic.glyph{width:100%;height:auto;min-width:0;border-radius:10px;font-size:24px}
.ml-name{font-size:10px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-all}
.ml-meta{font-size:.75rem;color:var(--ink-2)}
.ml-big{display:flex;flex-direction:column;align-items:center;gap:2px;border:0;background:none;padding:0;font:inherit;font-size:.7rem;color:var(--ink-2)}
.ml-big img{width:100%;max-height:300px;object-fit:contain;border-radius:12px;background:#fff}
.ml-photos{display:flex;gap:6px;overflow-x:auto;-webkit-overflow-scrolling:touch;padding:4px 0}
.ml-photo{position:relative;flex:none}
.ml-photo>button:first-child{display:block;padding:0;border:1px solid #D6E8F2;border-radius:9px;background:#fff;overflow:hidden;width:64px;height:64px}
.ml-photo img{width:100%;height:100%;object-fit:cover;display:block}
.ml-photo-x{position:absolute;top:0;right:0;width:24px;height:24px;border-radius:99px;border:0;background:#153F57;color:#fff;font-size:15px;line-height:1;padding:0}
.ml-zoom{position:fixed;inset:0;z-index:999;background:rgba(0,0,0,.92);overflow:hidden;display:flex;touch-action:none;-webkit-user-select:none;user-select:none}
.ml-zoom img{margin:auto;max-width:100%;max-height:100%;object-fit:contain;touch-action:none;-webkit-touch-callout:none;will-change:transform}
.ml-zoom p{position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 12px);margin:0;text-align:center;color:#fff;opacity:.7;font-size:.72rem;pointer-events:none}
.ml-zoom button{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 24px);font:inherit;font-weight:700;border:0;border-radius:99px;padding:10px 28px;background:#fff;color:#153F57}
.ml-full{font-size:.85rem}
.ml-panel{grid-column:1/-1;display:flex;flex-direction:column;gap:8px;padding:10px;background:var(--surface);border:1.5px solid var(--line);border-radius:14px}
.ml-links{display:flex;gap:8px;flex-wrap:wrap}
.comp .ml-grid.food{grid-template-columns:repeat(auto-fill,minmax(40px,1fr));gap:6px 4px}
.comp .ml-grid.food .ml-cell{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.ml-exp{display:block;font-size:8.5px;line-height:1.2;color:var(--ink-2)}
.ml-exp.over{color:var(--crit);font-weight:700}
.ml-detail>.ml-exp{font-size:.7rem}
.comp .ml-grid.food .ml-cell.dragging{opacity:.25}
.comp .ml-grid.food .ml-cell.ml-ghost{position:fixed;z-index:30;pointer-events:none;transform:translate(-50%,-80%) scale(1.2)}
.comp .ml-grid.food .ml-name{font-size:8.5px}
.comp .ml-grid.food .ml-pic{border-radius:9px;font-size:18px}
.ml-pic.glyph.food .ticon{font-size:1.25rem;line-height:1}
.comp .tiles,.urgent .tiles,.comp .ml-grid.food{display:flex;flex-wrap:wrap;gap:4px 3px;padding-top:2px}
.comp .cgrp .tile,.comp .tile,.urgent .tile,.comp .ml-grid.food .ml-cell{position:relative;width:44px;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:1px;padding:3px 0 2px;background:var(--surface);border:1px solid var(--line);border-radius:9px}
.comp .tile.warn,.urgent .tile.warn{border-color:var(--warn)}.comp .tile.crit,.urgent .tile.crit{border-color:var(--crit)}
.comp .tile>:not(.tname):not(.tdue):not(.tqty):not(.tsel):not(.tsticker),.urgent .tile>:not(.tname):not(.tdue):not(.tqty):not(.tsel):not(.tsticker),.comp .ml-grid.food .ml-pic{width:34px;height:34px;min-width:0;aspect-ratio:1;flex:none;margin:0;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:7px;font-size:23px;line-height:1}
.comp img.ml-pic,.comp .tile img.pimg,.urgent .tile img.pimg{display:block;object-fit:contain;background:#fff}
.comp .tile .ticon,.urgent .tile .ticon,.comp .ml-pic .ticon{font-size:23px;line-height:1}
.comp .tile .svgi svg,.urgent .tile .svgi svg,.comp .ml-pic .svgi svg{width:28px;height:28px}
.comp .tile .pimg svg,.urgent .tile .pimg svg,.comp .ml-pic .pimg svg{width:100%;height:100%}
.comp .tile .tname,.urgent .tile .tname,.comp .ml-grid.food .ml-name{display:block;width:100%;font-size:.5rem;font-weight:700;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;padding:0 1px;box-sizing:border-box}
.comp .ml-grid.food .ml-exp{font-size:.46rem}
.comp .cgrp .tile .tname,.comp .tile .tname,.urgent .tile .tname,.comp .ml-grid.food .ml-name{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal;word-break:break-all;line-height:1.3;height:2.6em;flex:none;text-overflow:clip}
.comp .tile .tdue,.urgent .tile .tdue,.comp .ml-grid.food .ml-exp,.comp .ml-grid.food .ml-cell::after{font-size:.46rem;line-height:1.45;height:1.45em;flex:none}
.comp .ml-grid.food .ml-cell:not(:has(.ml-exp))::after{content:'–';color:var(--ink-2)}
.comp .ml-grid.food .ml-cell:has(.ml-exp)::after{content:none}
.ml-pic.glyph.food .svgi svg{width:1.4em;height:1.4em}
.ml-top{display:flex;gap:10px;align-items:flex-start}
.ml-thumb{flex:none;width:84px;height:84px;padding:0;border:0;border-radius:12px;background:#fff;overflow:hidden}
.ml-thumb img{width:100%;height:100%;object-fit:contain}
.ml-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;text-align:left;overflow-wrap:anywhere}
.ml-size{display:flex;gap:14px;justify-content:center}
.ml-size input{width:4.5em;text-align:center}
.ml-try{display:grid;gap:8px;justify-items:stretch}
.ml-try .btn{justify-content:center;text-align:center}
.ml-tryimg{display:block;max-width:100%;max-height:300px;margin:0 auto;border-radius:12px;border:1.5px solid var(--line)}
.ml-detail{gap:6px;position:relative}
.ml-corner{position:absolute;top:6px;right:6px;display:flex;gap:4px;z-index:1}
.ml-corner button{width:32px;height:32px;display:grid;place-items:center;padding:0;border-radius:50%;border:1.5px solid var(--line);background:var(--surface);color:var(--ink-2)}
.ml-corner svg{width:16px;height:16px}
.ml-edit{display:flex;flex-direction:column;gap:6px}
.ml-corner button[aria-expanded="true"]{background:var(--ink-2);border-color:var(--ink-2);color:var(--surface)}
.ml-detail .ml-info{padding-right:108px}
.ml-detail .ml-full{font-size:.78rem;line-height:1.4}
.ml-detail .ml-brand{font-size:.66rem}
.ml-detail .ml-meta{font-size:.66rem}
.ml-detail .lbl{font-size:.66rem}
.ml-detail .ml-rate{gap:0}
.ml-detail .ml-rate button{padding:3px 4px;font-size:1.05rem}
.ml-detail .ml-memo{min-height:36px}
.ml-detail .fcats{gap:4px}
.ml-detail .fcats button{min-height:30px;padding:0 10px;font-size:.72rem}
.ml-detail .stepper{gap:10px}
.ml-detail .stepper button{width:32px;height:32px;font-size:1rem}
.ml-detail .stepper .num{font-size:1rem}
.ml-detail .btn{min-height:34px;font-size:.76rem}
.ml-detail .nslink{font-size:.7rem;padding:4px 10px;margin:0}
.ml-found{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.ml-found button{padding:0;aspect-ratio:1;border:2px solid var(--line);border-radius:10px;background:#fff;overflow:hidden}.ml-found button[aria-pressed="true"]{border-color:#5bb8e8;border-width:3px}.ml-found img{width:100%;height:100%;object-fit:contain}.ml-credit{font-size:11px;text-align:center;color:var(--ink-2)}
.ml-pickbtn{font:inherit;font-size:.7rem;font-weight:700;border:1.5px solid var(--line);border-radius:99px;background:var(--surface);color:var(--ink);padding:5px 0}
.ml-sheet{position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;justify-content:flex-end}
.ml-shade{position:absolute;inset:0;border:0;background:rgba(20,50,65,.35)}
.ml-sbox{position:relative;background:var(--surface);color:var(--ink);border-radius:20px 20px 0 0;padding:14px 14px calc(env(safe-area-inset-bottom,0px) + 14px);max-height:75vh;overflow-y:auto;display:flex;flex-direction:column;gap:10px}
.ml-sbox p{margin:0;font-size:.75rem;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ml-chips{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ml-chips button{font:inherit;font-size:.85rem;font-weight:700;min-height:44px;padding:6px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink)}
.ml-add select+select{margin-top:6px}
.ml-add select,.ml-add input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:8px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink)}`;
  document.head.appendChild(style);
})();
