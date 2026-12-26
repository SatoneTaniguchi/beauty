/* 持ち物の画像を自動で探す。
   ・食材と調味料: 名前と同じ Wikipedia の記事の写真を自動で付ける
   ・メイク・洋服: 楽天を設定すると、楽天市場の商品写真を自動で付ける
   ・メイクは楽天の「美容・コスメ」と Open Beauty Facts、洋服は楽天の「レディースファッション」に絞って探す
     (絞って見つからない時だけ楽天全体から探す)
   ・Yahoo!ショッピングは中継サーバー経由(サーバーに YAHOO_APPID を登録した時だけ)
   ・詳細画面の「画像を探す」で候補から選び直せる(URL も貼れる)
   ・楽天の ID とキーはこの端末にだけ保存する(コードには書かない)
   画像の場所(URL)はこの端末に覚えておく。Notion の容量は使わない。 */
(function(){
  const KEY='mochimono-img', RETRY=7*864e5;
  let db={};
  try{db=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
  const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){}};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safe=u=>typeof u==='string'&&/^https:\/\//.test(u);
  const tag=u=>`<img class="pimg" src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;

  const style=document.createElement('style');
  style.textContent=`.pimg{width:2.1em;height:2.1em;object-fit:cover;border-radius:10px;background:#fff;flex:none;vertical-align:middle}
.fd-title .pimg{width:72px;height:72px;border-radius:14px}
.pbox{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}
.pbox button.pick{padding:0;border:0;background:none;cursor:pointer}
.pbox .pick .pimg{width:76px;height:76px}
.pbox input{flex:1;min-width:160px;font:inherit;font-size:16px;padding:6px 10px;border-radius:10px;border:1px solid #ccc}`;
  document.head.appendChild(style);

  /* アプリのアイコン表示から呼ばれる。画像があれば写真、なければ元の絵 */
  const want=new Map();
  function show(name,food,original){
    const c=db[name];
    if(c&&c.u&&safe(c.u))return tag(c.u);
    if(!c||(!c.off&&Date.now()-c.t>RETRY)){if(food===true)ask(name);else shop(name,food)}
    return original;
  }
  window.MochiImg={show};

  /* 食材の自動検索: まとめて1回で問い合わせる */
  let timer=null, busy=false;
  function ask(name){want.set(name,1);clearTimeout(timer);timer=setTimeout(run,400)}
  const kata=s=>s.replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x60));
  async function wiki(params){
    const r=await fetch('https://ja.wikipedia.org/w/api.php?'+new URLSearchParams(Object.assign({action:'query',format:'json',origin:'*',prop:'pageimages',piprop:'thumbnail',pithumbsize:'200'},params)));
    if(!r.ok)throw new Error(r.status);
    return (await r.json()).query||{};
  }
  async function byTitle(titles){
    const q=await wiki({titles:titles.join('|'),redirects:'1'}), step={};
    (q.normalized||[]).concat(q.redirects||[]).forEach(x=>step[x.from]=x.to);
    const pages=Object.values(q.pages||{}), out={};
    titles.forEach(t=>{
      let k=t;for(let i=0;i<3&&step[k];i++)k=step[k];
      const p=pages.find(x=>x.title===k);
      if(p&&p.thumbnail&&safe(p.thumbnail.source))out[t]=p.thumbnail.source;
    });
    return out;
  }
  async function run(){
    if(busy)return;busy=true;
    const names=[...want.keys()].slice(0,25);names.forEach(n=>want.delete(n));
    try{
      const titles=[...new Set(names.flatMap(n=>[n,kata(n)]).filter(t=>!/[|#<>\[\]{}]/.test(t)))];
      const hit=titles.length?await byTitle(titles):{};
      let found=false;
      names.forEach(n=>{if(db[n]&&(db[n].u||db[n].off))return;const u=hit[n]||hit[kata(n)]||'';db[n]={u,t:Date.now()};if(u)found=true});
      keep();if(found)redraw();
    }catch(e){ /* つながらない時は次に表示した時にまた探す */ }
    busy=false;if(want.size)run();
  }
  function redraw(){
    const a=document.activeElement;
    if(typeof window.mochiRender==='function'&&!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))window.mochiRender();
  }

  /* 楽天市場の商品検索 */
  const RKEY='mochimono-rakuten';
  function rkeys(){try{const k=JSON.parse(localStorage.getItem(RKEY)||'null');return k&&k.id&&k.key?k:null}catch(e){return null}}
  function setup(){
    const id=(window.prompt('楽天のアプリID(applicationId)')||'').trim();if(!id)return false;
    const key=(window.prompt('楽天のアクセスキー(accessKey)')||'').trim();if(!key)return false;
    try{localStorage.setItem(RKEY,JSON.stringify({id,key}))}catch(e){return false}
    Object.keys(db).forEach(n=>{if(!db[n].u&&!db[n].off)delete db[n]});keep();
    return true;
  }
  /* 続けて呼びすぎないよう、1.2秒ずつ間をあける */
  let line=Promise.resolve();
  const GENRE={makeup:'100939',clothes:'100371'};
  async function rakuten(name,hits,kind){
    const g=GENRE[kind];
    if(g){const l=await request(name,hits,g);if(l.length)return l}
    return request(name,hits);
  }
  function request(name,hits,genre){
    const k=rkeys();if(!k)return Promise.resolve([]);
    const job=line.then(async()=>{
      const r=await fetch('https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260701?'+new URLSearchParams({applicationId:k.id,accessKey:k.key,keyword:name,hits:String(hits),imageFlag:'1',formatVersion:'2',...(genre?{genreId:genre}:{})}));
      if(!r.ok)throw new Error('楽天 '+r.status);
      return ((await r.json()).items||[]).map(i=>{const u=(i.mediumImageUrls||[])[0];return typeof u==='string'?u.replace(/\?_ex=\d+x\d+$/,'?_ex=200x200'):''}).filter(safe);
    });
    line=job.catch(()=>{}).then(()=>new Promise(s=>setTimeout(s,1200)));
    return job;
  }
  /* Yahoo!ショッピング(中継サーバー経由。合言葉はアプリと同じもの) */
  const API='https://mochimono-api.fituni19taniguchi.workers.dev/';
  let yline=Promise.resolve(), yunset=false;
  function yahoo(name,hits,kind){
    let token='';try{token=localStorage.getItem('mochimono-token')||''}catch(e){}
    if(!token||yunset)return Promise.resolve([]);
    const job=yline.then(async()=>{
      if(yunset)return [];
      const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','x-app-token':encodeURIComponent(token)},body:JSON.stringify({tool:'yahoo-image-search',input:{query:name,genre:kind,hits}})});
      if(r.status===400){yunset=true;return []}/* 中継サーバーが古い */
      if(!r.ok)throw new Error('Yahoo '+r.status);
      const d=await r.json();if(d.unset)yunset=true;
      const list=(d.images||[]).filter(safe);if(list.length){try{localStorage.setItem('mochimono-yahoo','1')}catch(e){}credit()}
      return list;
    });
    yline=job.catch(()=>{}).then(()=>new Promise(s=>setTimeout(s,yunset?0:1200)));
    return job;
  }
  const asked=new Set();let paint=null;
  function shop(name,kind){
    if(asked.has(name))return;asked.add(name);
    rakuten(name,1,kind).catch(()=>[]).then(async r=>{
      const l=r.length?r:await yahoo(name,1,kind);
      /* どちらも未設定の間は「見つからなかった」と覚えない */
      if(!l.length&&!rkeys()&&yunset)return;
      let token='';try{token=localStorage.getItem('mochimono-token')||''}catch(e){}
      if(!l.length&&!rkeys()&&!token)return;
      if(db[name]&&(db[name].u||db[name].off))return;
      db[name]={u:l[0]||'',t:Date.now()};keep();
      if(l[0]){clearTimeout(paint);paint=setTimeout(redraw,300)}
    }).catch(()=>{});
  }

  /* 候補を集める(手で選ぶ時) */
  async function facts(host,name){
    const r=await fetch(`https://${host}/cgi/search.pl?`+new URLSearchParams({search_terms:name,search_simple:'1',action:'process',json:'1',page_size:'8',fields:'image_front_small_url'}));
    if(!r.ok)return [];
    return ((await r.json()).products||[]).map(p=>p.image_front_small_url).filter(safe);
  }
  /* kind: 'food' / 'makeup' / 'clothes'。種類ごとに合う検索先だけを使う */
  async function candidates(name,kind){
    const pages=()=>wiki({generator:'search',gsrsearch:name,gsrlimit:'6'}).then(q=>Object.values(q.pages||{}).sort((a,b)=>a.index-b.index).map(p=>p.thumbnail&&p.thumbnail.source).filter(safe));
    const jobs=[rakuten(name,8,kind),yahoo(name,8,kind),
      kind==='food'?facts('world.openfoodfacts.org',name):kind==='makeup'?facts('world.openbeautyfacts.org',name):Promise.resolve([]),
      kind==='food'?pages():Promise.resolve([])];
    const res=await Promise.allSettled(jobs);
    const lists=res.map(x=>x.status==='fulfilled'?x.value:[]);
    const err=res.slice(0,2).filter(x=>x.status==='rejected').map(x=>x.reason.message+' の検索でエラーになりました').join(' / ');
    const fromYahoo=lists[1].length>0;
    /* 検索先が交互に出るように並べる */
    const mix=[];for(let i=0;i<8;i++)lists.forEach(l=>{if(l[i])mix.push(l[i])});
    return {list:[...new Set(mix)].slice(0,12),err,keys:!!rkeys()||fromYahoo,fromYahoo};
  }
  function kindOf(name,food){
    if(food)return 'food';
    try{const g=(JSON.parse(localStorage.getItem('mochimono-app')||'{}').goods||[]).find(x=>x.name===name);return g&&g.kind==='makeup'?'makeup':'clothes'}catch(e){return 'clothes'}
  }

  /* 詳細画面に「画像を探す」を足す */
  function addBox(body,food){
    if(body.querySelector('.pbox'))return;
    const title=body.querySelector('.fd-title'), h=title&&title.querySelector('h2');
    if(!h)return;
    const name=h.textContent.trim(), box=document.createElement('div');
    box.className='pbox';
    const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn small';b.textContent=label;b.onclick=e=>{e.stopPropagation();fn(b)};return b};
    const set=u=>{db[name]=u?{u,t:Date.now()}:{u:'',t:Date.now(),off:1};keep();
      const old=title.querySelector('.pimg,.ticon,.glyph');
      if(old&&u)old.outerHTML=tag(u);else if(old&&old.classList.contains('pimg'))old.remove();
      start();redraw()};
    function start(){
      box.textContent='';
      box.appendChild(button(db[name]&&db[name].u?'画像を変える':'画像を探す',search));
      if(db[name]&&db[name].u)box.appendChild(button('画像を外す',()=>set('')));
    }
    async function search(b){
      b.disabled=true;b.textContent='探しています…';
      const {list,err,keys,fromYahoo}=await candidates(name,kindOf(name,food));
      box.textContent='';
      if(err){const s=document.createElement('p');s.className='muted';s.textContent=err;box.appendChild(s)}
      list.forEach(u=>{const p=document.createElement('button');p.type='button';p.className='pick';p.innerHTML=tag(u);p.onclick=e=>{e.stopPropagation();set(u)};box.appendChild(p)});
      if(!list.length){const s=document.createElement('p');s.className='muted';s.textContent=keys?'候補が見つかりませんでした。':'候補が見つかりませんでした。楽天か Yahoo を設定すると候補が増えます。';box.appendChild(s)}
      if(fromYahoo){const a=document.createElement('a');a.href='https://developer.yahoo.co.jp/attribution/';a.target='_blank';a.rel='noopener';a.className='muted';a.textContent='Web Services by Yahoo! JAPAN';box.appendChild(a)}
      const input=document.createElement('input');input.type='url';input.placeholder='画像のURLを貼る(https://)';
      input.onchange=()=>{if(safe(input.value.trim()))set(input.value.trim())};
      input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')input.onchange()};
      box.appendChild(input);box.appendChild(button('やめる',start));
      box.appendChild(button(rkeys()?'楽天の設定を変える':'楽天を設定',x=>{if(setup()){asked.clear();search(x);redraw()}}));
    }
    start();title.after(box);
  }
  document.addEventListener('DOMContentLoaded',()=>[['fd-body',true],['gd-body',false]].forEach(([id,food])=>{
    const body=document.getElementById(id);
    if(body)new MutationObserver(()=>addBox(body,food)).observe(body,{childList:true});
  }));
  /* Yahoo の画像を使う時はクレジットを表示する */
  function credit(){
    let used='';try{used=localStorage.getItem('mochimono-yahoo')||''}catch(e){}
    if(!used||!document.body||document.getElementById('ycredit'))return;
    const a=document.createElement('a');a.id='ycredit';a.href='https://developer.yahoo.co.jp/attribution/';a.target='_blank';a.rel='noopener';a.className='muted';a.textContent='Web Services by Yahoo! JAPAN';
    a.style.cssText='display:block;text-align:center;font-size:11px;padding:8px 0 90px';document.body.appendChild(a);
  }
  document.addEventListener('DOMContentLoaded',credit);
  /* 壊れた画像は消して、次から元の絵に戻す */
  document.addEventListener('error',e=>{
    const t=e.target;if(!t||!t.classList||!t.classList.contains('pimg'))return;
    const n=Object.keys(db).find(k=>db[k].u===t.getAttribute('src'));
    if(n){db[n]={u:'',t:Date.now()};keep()}
    t.remove();
  },true);
})();
