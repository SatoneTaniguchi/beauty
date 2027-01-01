/* レシピ(レピッタ風): Notion の Bookmarklist の料理を読む・URLから登録・人数で分量を変える・献立・買い物リスト。
   献立と買い物リストはサーバー(Cloudflare の KV)に保存する。まとめと料理は Notion */
(function(){
  const API='https://mochimono-api.fituni19taniguchi.workers.dev/';
  const DS='44261552-809a-810c-a104-000b3f87c047';
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const token=()=>{try{return localStorage.getItem('mochimono-token')||''}catch(e){return''}};
  async function api(tool,input){
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','x-app-token':encodeURIComponent(token())},body:JSON.stringify({tool,input})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error||('エラー '+r.status));
    return j;
  }
  const say=t=>window.mochiToast&&window.mochiToast(t);
  const redraw=()=>{const a=document.activeElement;if(a&&(a.id==='rq'||a.id==='rc-new'||(a.dataset&&a.dataset.fcheck)))return;if(window.mochiRender&&document.querySelector('[data-rc=tab],.tabs [data-tab=food][aria-current=page]'))window.mochiRender()};
  const rerender=()=>window.mochiRender&&window.mochiRender();
  const day=(n=0)=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const dayName=s=>{const d=new Date(s+'T00:00:00');return `${d.getMonth()+1}/${d.getDate()}(${'日月火水木金土'[d.getDay()]})`};

  /* ---- Bookmarklist の料理 ---- */
  const BK='mochimono-book';
  let book=(()=>{try{return JSON.parse(localStorage.getItem(BK))||[]}catch(e){return[]}})(), bookAt=0, bookErr='', loading=false;
  const stars={'★':1,'★★':2,'★★★':3,'★★★★':4,'★★★★★':5};
  const shortName=s=>String(s).split(/\s*[|｜]\s*/)[0].replace(/【毎日おにぎり365日】/g,'').replace(/(の)?(レシピ動画|レシピ)?[・･]?作り方.*$/,'').replace(/のレシピ(動画)?$/,'').replace(/^.{0,14}?1人分[0-9.]+\s*(g|kcal)[♪！!]*\s*/,'').replace(/^《動画》/,'').replace(/^[〈<《☆★♪\s]+|[〉>》\s]+$/g,'').replace(/[\p{Extended_Pictographic}\uFE0F]/gu,'').replace(/[！!♪☆★～~]+$/,'').trim()||s;
  const tag=t=>String(t).replace(/[（(].*?[）)]/g,'').trim();
  const siteName=u=>{const h=((String(u).match(/^https?:\/\/([^/]+)/)||[])[1]||'').replace(/^(www|m)\./,'');
    return /instagram/.test(h)?'Instagram':/youtu/.test(h)?'YouTube':/tiktok/.test(h)?'TikTok':/delishkitchen/.test(h)?'DELISH KITCHEN':/cookpad/.test(h)?'クックパッド':/kurashiru/.test(h)?'クラシル':/irisohyama/.test(h)?'アイリスオーヤマ':h};
  function toBook(x){return {tools:x.tools||[],tip:(x.tags||[]).includes('豆知識'),rel:x.rel||[],relNote:x.relNote||'',check:x.check||'',note:x.note||'',n:x.n||null,other:x.other||'',serves:x.servings||0,made:x.made||[],how:x.how||[],id:'bk:'+x.id,page:x.id,book:true,name:shortName(x.name),ings:[...new Set(x.ings.map(tag))],url:x.url,memo:x.memo,want:/作りたい/.test(x.rate),stars:stars[x.rate]||0,tags:x.tags,added:String(x.at).slice(0,10),at:String(x.at),src:x.source||siteName(x.url)||((x.tags||[]).includes('豆知識')?'':'ブックマーク'),steps:'',week:!!x.week}}
  const keepB=()=>{try{localStorage.setItem(BK,JSON.stringify(book))}catch(e){}};
  async function loadBook(){
    if(loading||!token()||Date.now()-bookAt<10*60e3)return;
    loading=true;
    try{
      if(!book.length){const c=await api('book-list',{cache:true});if(c.cached&&c.results.length){book=c.results.map(toBook);keepB();redraw()}}
      const j=await api('book-list',{});
      book=j.results.map(toBook);bookErr='';keepB();
    }catch(e){bookErr=/unknown tool/.test(e.message)?'ワーカーの貼り替えがまだです。':/Could not find|not found/i.test(e.message)?'Notion の Bookmarklist に、接続(インテグレーション)の追加が必要です。':'Bookmarklist を読めませんでした: '+e.message}
    bookAt=Date.now();loading=false;redraw();
  }

  /* 自分で登録したレシピの確認結果(アプリID ごと) */
  const MK='mochimono-mine';
  let mine=(()=>{try{return JSON.parse(localStorage.getItem(MK))||{}}catch(e){return{}}})(),mineAt=0;
  async function loadMine(){
    if(!token()||Date.now()-mineAt<5*60e3)return;
    mineAt=Date.now();
    try{const j=await api('recipe-mine',{});mine={};for(const x of j.results)if(x.aid)mine[x.aid]=x;try{localStorage.setItem(MK,JSON.stringify(mine))}catch(e){}redraw()}catch(e){}
  }
  const meta=r=>r.book?r:mine[r.id]||{};

  /* ---- 削除したレシピ(Bookmarklist やまとめの料理)。Notion は消さず、アプリに出さないだけ ---- */
  const DK='mochimono-hidden';
  let hid=(()=>{try{return JSON.parse(localStorage.getItem(DK))||{}}catch(e){return{}}})(),hidAt=0; // id → {on, t}
  const isHidden=id=>!!(hid[id]&&hid[id].on);
  const shown=()=>book.filter(r=>!isHidden(r.id));
  const keepD=()=>{try{localStorage.setItem(DK,JSON.stringify(hid))}catch(e){}};
  const sendH=()=>api('recipe-hidden',{changes:hid}).then(j=>{if(!j.hidden)return;const before=JSON.stringify(hid);for(const [k,v] of Object.entries(j.hidden))if(!hid[k]||v.t>hid[k].t)hid[k]=v;keepD();if(JSON.stringify(hid)!==before)redraw()}).catch(()=>{}); // ワーカーが古い間は、この端末だけに残る
  function loadHidden(){if(!token()||Date.now()-hidAt<5*60e3)return;hidAt=Date.now();sendH()}
  function setHidden(ids,on){for(const id of ids)hid[id]={on,t:Date.now()};keepD();sendH();rerender()}
  const delH=r=>r.book?`<button type="button" class="btn crit wide" data-rhide="${esc(r.id)}">このレシピを削除</button>`:'';
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('[data-rhide],[data-runhide]');if(!b)return;
    if(b.dataset.runhide!==undefined){setHidden(Object.keys(hid).filter(isHidden),false);return}
    const id=b.dataset.rhide,r=window.allRecipes().find(x=>x.id===id);if(!r)return;
    window.mochiCloseSheets();setHidden([id],true);
    window.mochiToast(`「${r.name}」を削除しました。`,()=>{setHidden([id],false);window.mochiToast('元に戻しました。')});
  });
  /* 調理器具。Notion の「調理器具」が入っていればそれ、空欄なら作り方の文章から拾う */
  const TOOLS=[['圧力鍋',/圧力鍋|圧力なべ|加圧/],['電子レンジ',/レンジ(?!フード)|[5-7]00\s*[wWＷ]/],['ワンパン',/ワンパン/],['フライパン',/フライパン|卵焼き器/],['鍋',/土鍋|小鍋|深鍋|鍋(に|で|へ)/],['炊飯器',/炊飯器|炊飯ジャー/],['オーブン',/オーブン(?!トースター|シート|ペーパー)/],['トースター',/トースター/],['ホットプレート',/ホットプレート/]];
  function tools(r){
    const saved=meta(r).tools;if(saved&&saved.length)return saved;
    const t=[r.name,r.memo,typeof r.steps==='string'?r.steps:'',...(r.how||[]),...(r.steps0||[])].join('\n').replace(/オーブンレンジ/g,'オーブン').replace(/圧力鍋|圧力なべ/g,'圧力釜');
    return TOOLS.filter(([n,re])=>n==='圧力鍋'?/圧力釜|加圧/.test(t):re.test(t)).map(x=>x[0]);
  }
  /* ホーム画面のアプリからは、https のリンクだと Instagram のアプリが開かないので、アプリ用のリンクを作る */
  function igH(u){
    const m=String(u||'').match(/^https?:\/\/(?:www\.)?instagram\.com\/(?:[^\/?#]+\/)?(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/);
    if(!m||m[1].length>15)return '';
    let n=0n;for(const c of m[1])n=n*64n+BigInt('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(c));
    return `<a class="btn primary wide rc-open" href="instagram://media?id=${n}">Instagramアプリで開く</a>`;
  }
  const checkH=r=>r.set||meta(r).check==='確認済'?'':`<button class="btn small" data-rc="checked" data-id="${esc(r.id)}">要確認をはずす(確認済にする)</button>`;
  async function markChecked(r,el){
    el.disabled=true;
    try{
      if(r.book){await api('recipe-check',{page_id:r.page});r.check='確認済';keepB()}
      else{
        if(!mine[r.id]){mineAt=0;await loadMine()}
        const m=mine[r.id];if(!m)throw new Error('Notion への保存がまだ終わっていません。少し待ってから押してください');
        await api('notion-update-page',{page_id:m.page,properties:{'確認':'確認済'}});m.check='確認済';try{localStorage.setItem(MK,JSON.stringify(mine))}catch(e){}
      }
      document.querySelectorAll('#rd-body .rc-badge').forEach(x=>x.remove());el.remove();rerender();say('確認済にしました');
    }catch(e){el.disabled=false;say(/unknown tool/.test(e.message)?'ワーカーの貼り替え後に使えます':'はずせませんでした: '+e.message)}
  }
  const badge=r=>{if(r.set)return '';const c=meta(r).check;return c==='確認済'?'':`<span class="rc-badge">${c==='読み取れない'?'読み取れない':'要確認'}</span>`};

  /* ---- 本文と写真(開いた時・画面に見えた時だけ読む) ---- */
  const cache={};
  function detailOf(r){
    const c=cache[r.id];
    if(c&&Date.now()-c.t<30*60e3)return c.p;
    const p=(r.set?Promise.resolve({ings:r.ings,steps:r.steps0,image:'',servings:0}):r.book?api('book-detail',{page_id:r.page}):api('recipe-url',{url:r.url}));
    cache[r.id]={t:Date.now(),p};p.then(v=>{cache[r.id].v=v;base[r.id]=v.servings},()=>{delete cache[r.id]});
    return p;
  }
  let queue=[],busy=0,seen=null;
  function pump(){
    while(busy<2&&queue.length){
      const el=queue.shift();if(!el.isConnected)continue;
      const r=window.allRecipes().find(x=>x.id===el.dataset.rthumb);if(!r)continue;
      busy++;detailOf(r).then(v=>{if(v.image)put(el,v.image);else{const c=cache[r.id];if(c)c.t=Date.now()-29*60e3}},()=>{
        /* 混んでいて読めなかった時は、少し待ってもう一度(2回まで) */
        const n=Number(el.dataset.try||0);if(n<2){el.dataset.try=n+1;setTimeout(()=>{queue.push(el);pump()},5000*(n+1))}
      }).finally(()=>{busy--;pump()});
    }
  }
  const put=(el,u)=>{if(u&&el.isConnected)el.innerHTML=`<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">`};
  function watch(){
    if(!window.IntersectionObserver)return;
    seen=seen||new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){seen.unobserve(e.target);queue.push(e.target);pump()}}),{rootMargin:'200px'});
    document.querySelectorAll('[data-rthumb]:not([data-on])').forEach(el=>{el.dataset.on='1';seen.observe(el)});
  }
  new MutationObserver(()=>watch()).observe(document.documentElement,{childList:true,subtree:true});
  function thumb(r){
    if(r.set||(!r.book&&!/^https:\/\//.test(r.url||'')))return '';
    const v=cache[r.id]&&cache[r.id].v;
    return `<span class="rc-thumb" data-rthumb="${esc(r.id)}"${v?' data-on="1"':''}>${v&&v.image?`<img src="${esc(v.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}</span>`;
  }

  /* ---- 分量 ---- */
  const times={};const base={};
  const frac=n=>{const i=Math.floor(n+1e-9),f=n-i,m=[[0,''],[.25,'1/4'],[1/3,'1/3'],[.5,'1/2'],[2/3,'2/3'],[.75,'3/4']].find(x=>Math.abs(f-x[0])<.04);
    return m?(m[1]?(i?i+'と':'')+m[1]:String(i)):String(Math.round(n*10)/10)};
  function scale(id,line){
    const k=times[id]||1;if(k===1)return line;
    let at=String(line).search(/(大さじ|小さじ|カップ)?\s*[0-9０-９]/);
    const sp=String(line).search(/[\s　…:：](?=\S*$)/);if(sp>0)at=sp;
    if(at<0)return line;
    const half=String(line).slice(at).replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248));
    return String(line).slice(0,at)+half.replace(/(\d+)\/(\d+)|\d+(?:\.\d+)?/g,(m,a,b)=>frac((b?a/b:+m)*k));
  }
  function servings(id){
    const n=base[id]||0,k=times[id]||1;
    return `<div class="rc-serv"><button class="btn small" data-rc="serv" data-id="${esc(id)}" data-v="-1" aria-label="分量を減らす">−</button><b>${n?Math.round(n*k)+'人分':k+'倍'}</b><button class="btn small" data-rc="serv" data-id="${esc(id)}" data-v="1" aria-label="分量を増やす">+</button></div>`;
  }

  /* ---- 献立と買い物リスト ---- */
  const PK='mochimono-plan';
  let data=(()=>{try{return JSON.parse(localStorage.getItem(PK))||null}catch(e){return null}})()||{plan:[],buy:[]};
  let planAt=0,dirty=false,chain=Promise.resolve();
  async function loadPlan(){
    if(!token()||dirty||Date.now()-planAt<60e3)return;
    planAt=Date.now();
    try{
      let v=(await api('plan-get',{})).data;
      /* 前に Notion へ保存した分があれば、引き継ぐ */
      if(!v&&window.MochiRows){const row=(await window.MochiRows(api,true)).find(x=>String(x['アプリID']||'')==='recipe:plan');if(row){v=JSON.parse(row['メモ']||'{}');setTimeout(savePlan,0)}}
      if(v&&!dirty){data={plan:v.plan||[],buy:v.buy||[]};try{localStorage.setItem(PK,JSON.stringify(data))}catch(e){}redraw()}
    }catch(e){planAt=0}
  }
  let edit=0;
  function savePlan(){
    dirty=true;data.plan=data.plan.filter(x=>x.d>=day(-14));
    try{localStorage.setItem(PK,JSON.stringify(data))}catch(e){}
    const mine=++edit;
    chain=chain.then(async()=>{
      if(mine!==edit)return;
      /* 続けて保存するとサーバーが断ることがあるので、少し待ってもう一度 */
      for(let i=0;i<3;i++){
        try{await api('plan-put',{plan:data.plan,buy:data.buy});if(mine===edit)dirty=false;return}
        catch(e){if(i===2||/unknown tool/.test(e.message)){say(/unknown tool/.test(e.message)?'献立の保存は、ワーカーの貼り替え後に使えます':'献立・買い物リストを保存できませんでした');return}await new Promise(r=>setTimeout(r,1500))}
      }
    });
  }
  const atHome=x=>{try{return window.hasIng(window.ingBase(x),window.stockIndex())}catch(e){return false}};
  function toBuy(list){
    let n=0;
    for(const t of list){if(!t||window.isHeading(t)||atHome(t)||data.buy.some(b=>!b.done&&b.t===t))continue;data.buy.push({t,done:false});n++}
    savePlan();return n;
  }
  /* 足りない材料(見出し・「あれば」「好みで」の物は数えない) */
  const OPT=/^[\s　・*＊【（(]*(あれば|お?好みで|お好みの)|[（(](あれば|お?好みで|なくても[^）)]*)[）)]/;
  const missing=l=>[...new Set(l.filter(t=>t&&!window.isHeading(t)&&!OPT.test(String(t))&&!atHome(t)))];
  /* 献立の料理ごとに、足りない材料を下に出す */
  const missSlot=id=>{setTimeout(fillMiss,0);return `<p class="rc-miss" data-miss="${esc(id)}">確認中…</p>`};
  let filling=false, again=false;
  async function fillMiss(){
    if(filling){again=true;return}
    filling=true;
    for(const el of document.querySelectorAll('.rc-miss:not([data-done])')){
      el.dataset.done='1';
      const r=window.allRecipes().find(x=>x.id===el.dataset.miss);let text='材料の登録がありません',ok=false;
      if(r)try{const l=await ingsOf(r);if(l.length){const m=missing(l).map(t=>split(t)[0]||t);ok=!m.length;text=ok?'✓ 材料は全部あります':'足りない: '+[...new Set(m)].join('、')}}catch(e){text='材料を読み込めませんでした'}
      for(const x of document.querySelectorAll(`.rc-miss[data-miss="${CSS.escape(el.dataset.miss)}"]`)){x.textContent=text;x.classList.toggle('ok',ok);x.dataset.done='1'}
    }
    filling=false;if(again){again=false;fillMiss()}
  }
  const dayBuy=ids=>ids.length?`<button class="btn small" data-rc="daybuy" data-v="${esc(ids.join(','))}">この献立の足りない物を買い物リストへ</button>`:'';
  /* 献立全体の材料を1つにまとめて出す(同じ材料は分量を足す) */
  const ALWAYS_HOME=/^(水|お湯|湯|氷)$/;
  let haveOpen=false;
  const sumSlot=ids=>{if(!ids.length)return'';setTimeout(()=>fillSum(ids),0);return `<div class="rc-day rc-sum" data-sum="${esc(ids.join(','))}"><b>まとめた食材</b><span class="muted">確認中…</span></div>`};
  async function fillSum(ids){
    const dishes=[];let bad=0;
    for(const id of ids){const r=window.allRecipes().find(x=>x.id===id);if(!r)continue;try{dishes.push({ings:(await ingsOf(r)).filter(t=>t&&!window.isHeading(t)&&!OPT.test(String(t)))})}catch(e){bad++}}
    const all=total({days:[{dishes}]}), row=act=>([n,a])=>`<div class="rc-line"><span>${esc(n)}</span><span>${esc(a)}</span>${ALWAYS_HOME.test(n)?'<span class="rc-nobtn"></span>':`<button type="button" class="btn small rc-stock" data-rc="${act}" data-v="${esc(n)}" aria-label="${esc(n)}は${act==='have'?'ある':'ない'}">${act==='have'?'ある':'ない'}</button>`}</div>`;
    const need=all.filter(([n])=>!atHome(n)), have=all.filter(([n])=>atHome(n));
    for(const el of document.querySelectorAll(`.rc-sum[data-sum="${CSS.escape(ids.join(','))}"]`))
      el.innerHTML=`<b>まとめた食材</b>${all.length?`<span class="lbl">足りない物 ${need.length}</span>${need.map(row('have')).join('')||'<span class="muted">ありません</span>'}${need.length?dayBuy(ids):''}${have.length?`<details class="rc-more" data-have${haveOpen?' open':''}><summary>家にある物 ${have.length}</summary>${have.map(row('none')).join('')}</details>`:''}`:'<span class="muted">材料の登録がありません</span>'}${bad?`<span class="muted">${bad}品は材料を読み込めませんでした</span>`:''}`;
  }
  async function ingsOf(r){
    let l=r.ings||[];
    if(r.book&&r.made&&r.made.length){base[r.id]=r.serves;return r.made.map(x=>scale(r.id,x))}
    if(r.book){const v=await detailOf(r);base[r.id]=v.servings;if(v.ings.length)l=v.ings}
    return l.map(x=>scale(r.id,x));
  }

  /* ---- 最終料理日。Notion に1レシピ1行(アプリID = recipe:n:レシピID) ---- */
  const info={};let infoAt=0,infoJob=null;
  function loadInfo(){
    if(infoJob&&Date.now()-infoAt<5*60e3)return infoJob;
    if(!token()||!window.MochiRows)return Promise.resolve();
    infoAt=Date.now();
    infoJob=window.MochiRows(api).then(rows=>{for(const row of rows){const k=String(row['アプリID']||'');if(!k.startsWith('recipe:n:'))continue;
      const id=k.slice(9);if(info[id]&&info[id].dirty)continue;try{info[id]={page:String(row.url).split(/[/-]/).pop(),v:JSON.parse(row['メモ']||'{}')}}catch(e){}}},()=>{infoJob=null});
    return infoJob;
  }
  function saveInfo(r,patch){
    const c=info[r.id]=info[r.id]||{v:{}};Object.assign(c.v,patch);c.dirty=true;
    chain=chain.then(async()=>{
      const props={'名前':('レシピ分析:'+r.name).slice(0,200),'アプリID':'recipe:n:'+r.id,'メモ':JSON.stringify(c.v)};
      try{
        if(c.page)await api('notion-update-page',{page_id:c.page,properties:props});
        else{const j=await api('notion-create-pages',{parent:{data_source_id:DS},pages:[{properties:props}]});c.page=String(j.pages[0].id).replace(/-/g,'')}
        c.dirty=false;
      }catch(e){say('料理した日を Notion に保存できませんでした')}
    });
  }
  const MAIN=[['kcal','カロリー','kcal'],['carb','糖質','g'],['fat','脂質','g'],['protein','たんぱく質','g'],['salt','塩分','g'],['fiber','食物繊維','g']];
    function nutriH(n,other){
    if(!n)return '';
    const val=(k,u)=>n[k]==null?'—':`${n[k]}<small>${u}</small>`;
    return `<div class="field"><span class="lbl">栄養情報(1人分・AIの目安)</span><div class="rc-nut">${MAIN.map(([k,l,u])=>`<div><span>${l}</span><b>${val(k,u)}</b></div>`).join('')}</div>
      ${other?`<details class="rc-more"><summary>その他の栄養素を見る</summary><p class="rd-steps">${esc(other)}</p></details>`:''}</div>`;
  }
  const cookedH=id=>{const d=info[id]&&info[id].v.cooked;return `<div class="rc-cooked"><span class="muted">最終料理日:${d?dayName(d):'なし'}</span><button class="btn small" data-rc="cooked" data-id="${esc(id)}">今日作った</button></div>`};
  /* 自分で登録したレシピの詳細に足す部分 */
  function extra(r){
    setTimeout(()=>{loadInfo().then(()=>{const c=document.querySelector('#rd-body .rc-cook');if(c&&c.isConnected)c.innerHTML=cookedH(r.id)})},0);
    const m=mine[r.id]||{};if(m.servings)base[r.id]=m.servings;
    return `${igH(r.url)}${badge(r)}${checkH(r)}${r.added?`<p class="muted">登録日: ${esc(r.added.replace(/-/g,'/'))}</p>`:''}${m.note?`<p class="muted">${esc(m.note)}</p>`:''}${nutriH(m.n,m.other)}<div class="rc-cook">${cookedH(r.id)}</div>`;
  }
  /* 「にんじん 1本」を名前と分量に分ける */
  function split(line){
    const s=String(line).trim();
    let m=s.match(/^(.*?)[\s　…:：]+([^\s　…:：]*(?:[0-9０-９]|適量|少々|お好み)[^\s　]*)$/)||s.match(/^(.*?[^\s　0-9０-９])[\s　]*((?:大さじ|小さじ|約)?[0-9０-９].*|適量|少々)$/);
    return m?[m[1],m[2]]:[s,''];
  }
  /* スクショや文章はそのまま「要確認」で Notion に残す。読み取りは定期確認の AI がする */
  async function shrink(file){
    const img=await createImageBitmap(file),k=Math.min(1,1600/Math.max(img.width,img.height));
    const cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);return cv.toDataURL('image/jpeg',.82);
  }
  const stamp=()=>{const d=new Date();return `${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`};
  const inboxErr=e=>/unknown tool/.test(e.message)?'ワーカーの貼り替えがまだです。':'保存できませんでした: '+e.message;
  async function fromShot(file){
    const msg=document.getElementById('re-msg');msg.textContent='Notion に保存しています…';
    try{
      const title=document.getElementById('re-name').value.trim()||`読み取り待ち(${stamp()})`,src=document.getElementById('re-src').value.trim();
      await api('recipe-inbox',{name:title,text:src?'出典: '+src:'',images:[await shrink(file)]});
      msg.textContent='スクショを「要確認」で保存しました。定期確認でAIが整えます。';
    }catch(e){msg.textContent=inboxErr(e)}
  }
  function fill(name,ings,steps,src){
    const set=(id,t)=>{const e=document.getElementById(id);if(t&&!e.value.trim())e.value=t};
    set('re-name',name);set('re-ings',ings.join('\n'));set('re-steps',steps.map((s,i)=>`${i+1}. ${s}`).join('\n'));set('re-src',src);
  }

  /* ---- まとめ(1週間分など)。Notion に1まとめ1行(アプリID = recipe:set:ID) ---- */
  const SK='mochimono-sets';
  let sets=(()=>{try{return JSON.parse(localStorage.getItem(SK))||[]}catch(e){return[]}})(),setsAt=0,open='',making=false,note='';
  const keep=()=>{try{localStorage.setItem(SK,JSON.stringify(sets))}catch(e){}};
  async function loadSets(){
    if(!token()||!window.MochiRows||Date.now()-setsAt<5*60e3)return;
    setsAt=Date.now();
    try{
      const rows=await window.MochiRows(api),got=[];
      for(const row of rows){const k=String(row['アプリID']||'');if(!k.startsWith('recipe:set:'))continue;
        try{got.push({...JSON.parse(row['メモ']),id:k.slice(11),page:String(row.url).split(/[/-]/).pop()})}catch(e){}}
      sets=got.concat(sets.filter(x=>x.unsaved&&!got.some(g=>g.id===x.id))).sort((a,b)=>b.id-a.id);keep();redraw();
    }catch(e){setsAt=0}
  }
  const dishes=()=>sets.flatMap(x=>x.days.flatMap((d,i)=>d.dishes.map((q,j)=>q.rid?null:{id:`st:${x.id}:${i}:${j}`,book:true,set:true,page:x.page||'',name:q.name,ings:q.ings||[],steps0:q.steps||[],url:'',memo:'',want:false,stars:0,tags:[x.name],added:new Date(+x.id).toISOString().slice(0,10),at:new Date(+x.id).toISOString(),src:'まとめ',steps:''}).filter(Boolean)));
  const dishId=(x,i,j)=>x.days[i].dishes[j].rid||`st:${x.id}:${i}:${j}`;
  /* まとめを start の日からの献立に入れ、足りない材料を買い物リストへ */
  function useSet(x,start){
    data.plan=data.plan.filter(p=>p.sid!==x.id);
    const from=new Date(start+'T00:00:00'),base0=new Date(day()+'T00:00:00'),off=Math.round((from-base0)/864e5);
    x.days.forEach((d,i)=>d.dishes.forEach((q,j)=>data.plan.push({d:day(off+i),id:dishId(x,i,j),name:q.name,sid:x.id})));
    return toBuy(total(x).map(([n,q])=>`${n} ${q}`.trim()));
  }
  /* まとめの料理を1品ずつ別のレシピにする(まとめを消しても残る)。名前と材料が同じレシピがあれば、それを使う */
  function splitSet(x){
    let n=0;
    const sig=(name,ings)=>name+'|'+[...ings].sort().join('|');
    x.days.forEach((d,i)=>d.dishes.forEach((q,j)=>{
      if(q.rid)return;
      const ings=q.ings||[],same=window.allRecipes().find(r=>!r.book&&sig(r.name,window.recipeIngs(r))===sig(q.name,ings));
      if(same)q.rid=same.id;
      else{q.rid='r'+Date.now().toString(36)+i+'_'+j;n++;
        window.rSave({id:q.rid,name:q.name,ings:ings.slice(),steps:(q.steps||[]).map((t,k)=>`${k+1}. ${t}`).join('\n'),src:x.name.slice(0,60),url:'',memo:'',stars:0,added:day()})}
      data.plan.forEach(p=>{if(p.id===`st:${x.id}:${i}:${j}`)p.id=q.rid});
    }));
    return n;
  }
  function addSet(name,days,planned){
    const x={id:String(Date.now()),name:name||`${dayName(day())}からのまとめ`,days,unsaved:true};
    sets.unshift(x);keep();open=x.id;
    const made=splitSet(x);
    if(!planned){const n=useSet(x,day());say(`${made}品をレシピに追加。今日からの献立と買い物リスト(${n}品)にも入れました`)}
    rerender();
    chain=chain.then(async()=>{
      try{
        const j=await api('notion-create-pages',{parent:{data_source_id:DS},pages:[{properties:{'名前':('献立まとめ:'+x.name).slice(0,200),'アプリID':'recipe:set:'+x.id,'メモ':JSON.stringify({name:x.name,days:x.days})}}]});
        x.page=String(j.pages[0].id).replace(/-/g,'');delete x.unsaved;keep();
      }catch(e){say('まとめを Notion に保存できませんでした。開いて「もう一度保存」を押してください')}
      rerender();
    });
  }
  /* 同じ材料をまとめる。単位が同じ数字は足す */
  function total(x){
    const m=new Map();
    for(const d of x.days)for(const q of d.dishes)for(const line of q.ings){const [n,a]=split(line);if(!m.has(n))m.set(n,[]);if(a)m.get(n).push(a)}
    return [...m].map(([n,l])=>{
      const sum=new Map(),rest=[];
      for(const a of l){const h=a.replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)),p=h.match(/^([^\d]*)(\d+\/\d+|\d+(?:\.\d+)?)([^\d]*)$/);
        if(!p){if(!rest.includes(a))rest.push(a);continue}
        const [u,v]=p[2].split('/'),key=p[1]+'|'+p[3];sum.set(key,(sum.get(key)||0)+(v?u/v:+u))}
      return [n,[...sum].map(([k,v])=>{const [a,b]=k.split('|');return a+frac(v)+b}).concat(rest).join('、')];
    });
  }
  function setView(){
    const x=sets.find(y=>y.id===open);
    if(!x)return `<div class="rc-new"><label class="btn primary wide">スクショから作る(6枚まで)<input type="file" accept="image/*" multiple id="rc-shots" hidden${making?' disabled':''}></label>
        <details class="rc-more"><summary>文章を貼って作る</summary><textarea id="rc-text" rows="5" aria-label="献立の文章"></textarea><button class="btn small" data-rc="fromtext"${making?' disabled':''}>保存(あとでAIが整える)</button></details>
        ${data.plan.some(p=>p.d>=day())?'<button class="btn wide" data-rc="keepplan">今の献立(1週間分)をまとめて保存</button>':''}
        ${note?`<p class="muted">${esc(note)}</p>`:''}</div>
      ${sets.map(y=>`<button class="rcard2" data-rc="openset" data-id="${esc(y.id)}"><span class="rc-name">${esc(y.name)}</span><span class="muted">${y.days.length}日分 ・ ${esc(y.days.flatMap(d=>d.dishes.map(q=>q.name)).slice(0,4).join('、'))}</span></button>`).join('')||'<p class="muted">まだありません。</p>'}`;
    return `<button class="btn small" data-rc="openset" data-id="">← 一覧へ</button><h2>${esc(x.name)}</h2>
      ${x.unsaved?'<button class="btn small" data-rc="resave">もう一度保存</button>':''}
      <p class="muted">料理を押すと、材料と作り方が開きます。</p>
      ${sumSlot(x.days.flatMap((d,i)=>d.dishes.map((q,j)=>dishId(x,i,j))))}
      ${x.days.some(d=>d.dishes.some(q=>!q.rid))?'<button class="btn wide" data-rc="split">1品ずつ別のレシピに分ける</button>':''}
      ${x.days.map((d,i)=>`<div class="rc-day"><b>${esc(d.label)}</b>${d.dishes.map((q,j)=>`<button class="rc-dish" data-act="rdOpen" data-id="${esc(dishId(x,i,j))}"><span>${esc(q.name)}</span><span>›</span></button>${missSlot(dishId(x,i,j))}`).join('')}${dayBuy(d.dishes.map((q,j)=>dishId(x,i,j)))}</div>`).join('')}
      <div class="rc-act"><label>始める日<input type="date" id="rc-start" value="${day()}"></label><button class="btn primary" data-rc="setplan">この日からの献立に入れ直す</button><button class="btn" data-rc="delset">このまとめを消す</button></div>`;
  }
  /* ---- きれいに読めなかった物は保存せず「保留」に記録する(アプリID = recipe:hold:ID) ---- */
  const HK='mochimono-holds';
  let holds=(()=>{try{return JSON.parse(localStorage.getItem(HK))||[]}catch(e){return[]}})(),holdsAt=0;
  const keepH=()=>{try{localStorage.setItem(HK,JSON.stringify(holds))}catch(e){}};
  const tidy=t=>String(t||'').replace(/[#＃][^\s#＃]+/g,'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').replace(/^[\s・･\-●○◎◇◆■□▶*＊☆★♪✓✔]+/,'').replace(/[☆★♪!！]+$/,'').replace(/\s+/g,' ').trim();
  const junk=/https?:|www\.|@[A-Za-z0-9_]|フォロー|保存して|いいね|プロフ|コメント欄/;
  function problem(q){
    if(q.unclear)return '画像や文章がはっきり読めない';
    if(!q.name)return '料理名が分からない';
    if(q.name.length>40||junk.test(q.name))return '料理名に関係ない文章がまざっている';
    if(!q.ings.length)return '材料が読み取れない';
    if(q.ings.some(l=>l.length>40||junk.test(l)))return '材料に関係ない文章がまざっている';
    if([q.name,...q.ings].some(t=>/\uFFFD|[?？]{2,}|□{2,}|…{2,}/.test(t)))return '文字が欠けている';
    return '';
  }
  const cleaned=q=>({...q,name:tidy(q.name),ings:(q.ings||[]).map(tidy).filter(Boolean),steps:(q.steps||[]).map(tidy).filter(Boolean)});
  function hold(name,reason,from,text,extra){
    const h={id:String(Date.now())+Math.floor(Math.random()*1000),name:name||'(名前なし)',reason,from,text:String(text||'').slice(0,1500),d:day(),...extra};
    holds.unshift(h);keepH();
    chain=chain.then(async()=>{
      try{const j=await api('notion-create-pages',{parent:{data_source_id:DS},pages:[{properties:{'名前':('保留レシピ:'+h.name+'('+reason+')').slice(0,200),'アプリID':'recipe:hold:'+h.id,'メモ':JSON.stringify(h)}}]});h.page=String(j.pages[0].id).replace(/-/g,'');keepH()}
      catch(e){say('保留の記録を Notion に保存できませんでした')}
    });
  }
  async function loadHolds(){
    if(!token()||!window.MochiRows||Date.now()-holdsAt<5*60e3)return;
    holdsAt=Date.now();
    try{
      const rows=await window.MochiRows(api),got=[];
      for(const row of rows){if(!String(row['アプリID']||'').startsWith('recipe:hold:'))continue;try{got.push({...JSON.parse(row['メモ']),page:String(row.url).split(/[/-]/).pop()})}catch(e){}}
      holds=got.concat(holds.filter(h=>!h.page&&!got.some(g=>g.id===h.id))).sort((a,b)=>b.id-a.id);keepH();redraw();
    }catch(e){holdsAt=0}
  }
  function holdView(){
    return `<p class="muted">きれいに読み取れず、保存していないものです。</p>${holds.map(h=>`<div class="rc-day"><b>${esc(h.name)}</b><span>${esc(h.reason)}</span><span class="muted">${dayName(h.d)} ・ ${esc(h.from)}</span>
      ${h.url?`<a class="link" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer">元のページを開く</a>`:''}${h.text?`<details class="rc-more"><summary>読み取れた内容</summary><p class="rd-steps">${esc(h.text)}</p></details>`:''}
      <div class="rc-row"><button class="btn small" data-rc="fixhold" data-id="${h.id}">手で直して登録</button><button class="btn small" data-rc="delhold" data-id="${h.id}">消す</button></div></div>`).join('')||'<p class="muted">ありません。</p>'}`;
  }
  async function holdAct(a,id){
    const h=holds.find(x=>x.id===id);if(!h)return;
    if(a==='fixhold'){window.openRe(null);const set=(i,t)=>{const e=document.getElementById(i);if(t)e.value=t};
      set('re-name',h.name==='(名前なし)'?'':h.name);set('re-ings',(h.ings||[]).join('\n'));set('re-steps',(h.steps||[]).join('\n'));set('re-url',h.url);set('re-paste',h.text);return}
    if(!confirm(`保留の「${h.name}」を消しますか?`))return;
    try{if(h.page)await api('notion-delete-pages',{page_ids:[h.page]});holds.splice(holds.indexOf(h),1);keepH();if(!holds.length)sub='list';window.MochiRows(api,true);rerender()}catch(e){say('消せませんでした')}
  }
  async function makeSet(input){
    making=true;note='Notion に保存しています…';rerender();
    try{
      await api('recipe-inbox',{name:`献立まとめ 読み取り待ち(${stamp()})`,...input});
      note='「要確認」で保存しました。定期確認でAIがまとめにします。';
    }catch(e){note=inboxErr(e)}
    making=false;rerender();
  }
  async function keepPlan(){
    const days=[];
    for(let i=0;i<7;i++){
      const d=day(i),dishes=[];
      for(const p of data.plan.filter(p=>p.d===d)){
        const r=window.allRecipes().find(y=>y.id===p.id);let ings=[],steps=[];
        if(r)try{if(r.book){const v=await detailOf(r);ings=v.ings.length?v.ings:r.ings;steps=v.steps}else ings=window.recipeIngs(r)}catch(e){ings=r.ings||[]}
        dishes.push({name:p.name,rid:p.id,ings,steps});
      }
      if(dishes.length)days.push({label:dayName(d),dishes});
    }
    if(days.length)addSet(`${days[0].label}からの1週間`,days,true);
  }
  async function setAct(a,el){
    const x=sets.find(y=>y.id===open);
    if(a==='openset'){open=el.dataset.id;rerender()}
    else if(a==='keepplan'){el.disabled=true;await keepPlan()}
    else if(a==='fromtext'){const t=document.getElementById('rc-text').value.trim();if(t)makeSet({text:t})}
    else if(!x)return;
    else if(a==='setplan'){const d=document.getElementById('rc-start').value||day(),n=useSet(x,d);say(`${dayName(d)}からの献立に入れました。買い物リストに${n}品`);rerender()}
    else if(a==='split'){const n=splitSet(x);savePlan();rerender();say(`${n}品をレシピに追加しました`);
      const props={'メモ':JSON.stringify({name:x.name,days:x.days})};keep();
      if(x.page)chain=chain.then(()=>api('notion-update-page',{page_id:x.page,properties:props})).catch(()=>say('まとめを Notion に保存できませんでした'))}
    else if(a==='resave'){sets.splice(sets.indexOf(x),1);addSet(x.name,x.days)}
    else if(a==='delset'){if(!confirm(`「${x.name}」を消しますか?`))return;
      try{if(x.page)await api('notion-delete-pages',{page_ids:[x.page]});sets.splice(sets.indexOf(x),1);keep();open='';data.plan=data.plan.filter(p=>p.sid!==x.id);savePlan();window.MochiRows(api,true);rerender()}catch(e){say('消せませんでした')}}
  }
  async function fromShots(files){
    const images=[];
    for(const f of files.slice(0,6)){
      try{const img=await createImageBitmap(f),k=Math.min(1,1400/Math.max(img.width,img.height)),cv=document.createElement('canvas');
        cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);images.push(cv.toDataURL('image/jpeg',.82))}catch(e){}
    }
    if(images.length)makeSet({images});else{note='画像を開けませんでした';rerender()}
  }

  /* ---- レシピ・食材の確認(持ち物の仕分け確認とは別) ---- */
  /* 「その他」のままでいい食材の名前は、好みの設定の1行(アプリID = chk:foodok)に残す */
  const OK='mochimono-foodok';
  let okFood=(()=>{try{return JSON.parse(localStorage.getItem(OK))||[]}catch(e){return[]}})(),okPage='',okAt=0;
  async function loadOk(){
    if(!token()||!window.MochiRows||Date.now()-okAt<5*60e3)return;
    okAt=Date.now();
    try{const row=(await window.MochiRows(api)).find(x=>String(x['アプリID']||'')==='chk:foodok');
      if(row){okPage=String(row.url).split(/[/-]/).pop();okFood=[...new Set(okFood.concat(JSON.parse(row['メモ']||'[]')))];localStorage.setItem(OK,JSON.stringify(okFood));rerender()}}catch(e){okAt=0}
  }
  function keepFood(name){
    okFood.push(name);try{localStorage.setItem(OK,JSON.stringify(okFood))}catch(e){}
    chain=chain.then(async()=>{
      const props={'名前':'確認した食材','アプリID':'chk:foodok','メモ':JSON.stringify(okFood.slice(-300))};
      try{if(okPage)await api('notion-update-page',{page_id:okPage,properties:props});else{const j=await api('notion-create-pages',{parent:{data_source_id:DS},pages:[{properties:props}]});okPage=String(j.pages[0].id).replace(/-/g,'')}}
      catch(e){say('Notion に保存できませんでした')}
    });
  }
  const marked=()=>window.allRecipes().filter(r=>!r.set&&!r.tip&&['要確認','読み取れない'].includes(meta(r).check));
  const unknown=foods=>foods.filter(f=>!okFood.includes(f.name));
  const checkCount=foods=>{loadOk();loadMine();loadBook();return marked().length+unknown(foods).length};
  function checkView(foods,cats){
    loadMine();loadBook();loadOk();
    const l=marked(),f=unknown(foods),rest=window.allRecipes().filter(r=>!r.set&&!r.tip&&!meta(r).check).length;
    return `<div class="rc-day"><b>レシピ(${l.length})</b>${l.map(r=>`<button class="rc-dish" data-act="rdOpen" data-id="${esc(r.id)}"><span>${esc(r.name)}</span>${badge(r)}</button>`).join('')||'<span class="muted">確認するレシピはありません。</span>'}${rest?`<span class="muted">まだ AI が見ていないレシピが ${rest} 件あります。</span>`:''}</div>
      <div class="rc-day"><b>食材(${f.length})</b>${f.map(x=>`<div class="rc-row"><button class="rc-link" data-act="foodOpen" data-id="${esc(x.id)}">${esc(x.name)}</button><select data-fcheck="${esc(x.id)}" aria-label="${esc(x.name)}の分類"><option value="">分類を選ぶ</option>${cats.map(([k,v])=>`<option value="${k}">${k==='他'?'その他のままでいい':v}</option>`).join('')}</select></div>`).join('')||'<span class="muted">確認する食材はありません。</span>'}</div>`;
  }

  /* ---- 画面 ---- */
  let sub='list';
  function todayH(){
    const l=data.plan.filter(p=>p.d===day());
    return l.length?`<div class="rc-day"><b>今日のメニュー</b>${l.map(p=>p.id?`<button class="rc-dish" data-act="rdOpen" data-id="${esc(p.id)}"><span>${esc(p.name)}</span><span>›</span></button>`:`<span>${esc(p.name)}</span>`).join('')}</div>`:'';
  }
  /* 料理の豆知識 */
  let tip=null,tipq='';
  const tipRows=()=>{const q=tipq.trim().toLowerCase();return shown().filter(r=>r.tip&&(!q||[r.name,r.memo,r.src].join(' ').toLowerCase().includes(q))).sort((a,b)=>String(b.added).localeCompare(a.added))};
  const tipList=()=>{const l=tipRows();return l.length?l.map(r=>`<button class="rcard2" data-act="rdOpen" data-id="${esc(r.id)}">${thumb(r)}<span class="rc-top"><span class="rc-name">${esc(r.name)}</span></span><span class="rc-foot">${r.src?`<span>${esc(r.src)}</span>`:''}</span></button>`).join(''):`<p class="muted">${tipq?'見つかりませんでした。':'まだありません。'}</p>`};
  function tipsView(){
    const f=(k,l,h)=>`<div class="field"><span class="lbl">${l}</span><input type="text" data-tip="${k}" value="${esc(tip[k])}" placeholder="${h}" autocomplete="off" aria-label="${l}"></div>`;
    if(tip)return `<div class="card"><h2>お役立ちを保存</h2>${f('name','タイトル','例: 本のタイトル / 玉ねぎの保存方法')}<div class="field"><span class="lbl">内容</span><textarea data-tip="text" rows="6" aria-label="内容">${esc(tip.text)}</textarea></div>${f('url','URL','')}${f('source','出典','例: Instagram 〇〇 / 本のタイトル 著者')}
      <label class="btn wide">写真を選ぶ${tip.files.length?`(${tip.files.length}枚)`:''}<input type="file" accept="image/*" multiple data-tip="files" hidden></label>
      <p class="msg bad" id="tip-msg"></p><button class="btn primary wide" data-rc="tipsave">保存</button><button class="btn wide" data-rc="tipcancel">やめる</button></div>`;
    return `<div class="head2"><h2>お役立ち <span class="num">${shown().filter(r=>r.tip).length}</span> 件</h2><button class="btn primary small" data-rc="tipnew">+ 追加</button></div><div class="ask"><input type="text" data-tip="q" value="${esc(tipq)}" placeholder="探す" aria-label="お役立ちを探す" autocomplete="off"></div><div class="rlist2" id="tip-list">${tipList()}</div>`;
  }
  /* 写真は4枚ずつ送る */
  async function addPics(id,files,from,step){
    for(let i=from;i<files.length;i+=4){const images=[];for(const f of files.slice(i,i+4))images.push(await shrink(f));
      await api('tip-add',{page_id:id,images});step(i+images.length)}
  }
  const pics={};
  const pagerH=l=>`<div class="rc-pager">${l.map((u,i)=>`<button type="button" data-mact="zoom" data-v="${esc(u)}" aria-label="${i+1}枚目を拡大"><img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>${l.length>1?`<p class="rc-count">1 / ${l.length}　← めくる →</p>`:''}`;
  async function tipPics(r){
    const fill=l=>{const box=document.getElementById('tip-pics');if(!box||box.dataset.id!==r.id||!l.length||(!r.tip&&l.length<2))return;box.innerHTML=pagerH(l);
      const p=box.querySelector('.rc-pager');p.addEventListener('scroll',()=>{const c=box.querySelector('.rc-count');if(c)c.textContent=`${Math.round(p.scrollLeft/p.clientWidth)+1} / ${l.length}　← めくる →`},{passive:true})};
    const c=pics[r.id];if(c&&Date.now()-c.t<30*60e3){fill(c.l);return}
    try{const l=(await api('tip-images',{page_id:r.page})).images;pics[r.id]={l,t:Date.now()};fill(l)}catch(e){}
  }
  document.addEventListener('change',async e=>{
    const id=e.target.dataset&&e.target.dataset.tipadd;if(!id)return;
    const files=[...e.target.files],r=window.allRecipes().find(x=>x.id===id),msg=document.getElementById('tip-add-msg');if(!r||!files.length)return;
    try{msg.textContent='写真を保存しています…';await addPics(r.page,files,0,n=>{msg.textContent=`写真を保存しています… ${n}/${files.length}`});
      delete pics[id];delete cache[id];msg.textContent='足しました';tipPics(r)}
    catch(x){msg.textContent=inboxErr(x);delete pics[id];tipPics(r)}
  });
  async function tipSave(btn){
    const msg=document.getElementById('tip-msg'),d=tip;
    if(!d.name.trim()){msg.textContent='タイトルを入れてください';return}
    btn.disabled=true;msg.textContent='保存しています…';
    try{
      if(!d.id){const images=[];for(const f of d.files.slice(0,4))images.push(await shrink(f));
        d.id=(await api('tip-save',{name:d.name,text:d.text,url:d.url.trim(),source:d.source,images})).id;d.done=images.length}
      await addPics(d.id,d.files,d.done,n=>{d.done=n;msg.textContent=`写真を保存しています… ${n}/${d.files.length}`});
      tip=null;bookAt=0;say('保存しました');await loadBook();rerender();
    }catch(e){btn.disabled=false;msg.textContent=/unknown tool/.test(e.message)?'ワーカーの貼り替えがまだです。':'保存できませんでした: '+e.message}
  }
  document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.tip;if(!k)return;
    if(k==='q'){tipq=e.target.value;const l=document.getElementById('tip-list');if(l)l.innerHTML=tipList()}else if(tip&&k!=='files')tip[k]=e.target.value});
  document.addEventListener('change',e=>{if(tip&&e.target.dataset&&e.target.dataset.tip==='files'){tip.files=[...e.target.files];rerender()}});
  const tabs=()=>{loadHidden();loadMine();loadBook();loadPlan();loadSets();loadHolds();
    return `<div class="fcats rc-tabs">${[['list','レシピ'],['set','まとめ'],['tips','お役立ち'],['plan','献立'],['buy','買い物リスト'],...(holds.length?[['hold','保留 '+holds.length]]:[])].map(([k,l])=>`<button data-rc="tab" data-v="${k}" aria-pressed="${sub===k}">${l}${k==='buy'&&data.buy.some(b=>!b.done)?' '+data.buy.filter(b=>!b.done).length:''}</button>`).join('')}</div>${sub==='list'?todayH():''}${sub==='list'&&bookErr?`<p class="msg bad">${esc(bookErr)}</p>`:''}${sub==='list'&&loading&&!book.length?'<p class="muted">Bookmarklist を読み込んでいます…</p>':''}`};
  function view(){
    if(sub==='list')return '';
    let h=tabs();
    if(sub==='plan'){const p=data.plan.filter(x=>x.id&&x.d>=day()&&x.d<=day(6)).map(x=>x.id);h+=sumSlot(p.concat(shown().filter(r=>r.week&&!p.includes(r.id)).map(r=>r.id)))}
    if(sub==='plan'){const w=shown().filter(r=>r.week);if(w.length)h+=`<div class="rc-day"><b>今週のメニュー(Notionでチェックした料理)</b>${w.map(r=>`<button class="rc-dish" data-act="rdOpen" data-id="${esc(r.id)}"><span>${esc(r.name)}</span><span>›</span></button>${missSlot(r.id)}`).join('')}${dayBuy(w.map(r=>r.id))}</div>`}
    if(sub==='hold'){h+=holdView()}
    else if(sub==='set'){h+=setView()}
    else if(sub==='tips'){h+=tipsView()}
    else if(sub==='plan'){
      for(let i=0;i<7;i++){
        const d=day(i),l=data.plan.filter(x=>x.d===d);
        h+=`<div class="rc-day"><b>${i===0?'今日 ':i===1?'明日 ':''}${dayName(d)}</b>${l.length?l.map(x=>`<div class="rc-row">${x.id?`<button class="rc-link" data-act="rdOpen" data-id="${esc(x.id)}">${esc(x.name)}</button>`:`<span class="rc-link">${esc(x.name)}</span>`}<button class="btn small" data-rc="unplan" data-v="${data.plan.indexOf(x)}" aria-label="${esc(x.name)}を献立から外す">×</button></div>${x.id?missSlot(x.id):''}`).join('')+dayBuy(l.map(x=>x.id).filter(Boolean)):'<span class="muted">—</span>'}</div>`;
      }
      if(data.plan.some(x=>x.d>=day()))h+='<button class="btn primary wide" data-rc="weekbuy">この献立の材料を買い物リストに入れる</button>';
      else h+='<p class="muted">レシピを開いて「献立に入れる」を押すと、ここに並びます。</p>';
    }else{
      h+=`<div class="ask"><input type="text" id="rc-new" placeholder="買う物を足す" aria-label="買う物を足す" autocomplete="off"><button class="btn small" data-rc="addbuy">追加</button></div>`;
      h+=data.buy.length?data.buy.map((b,i)=>`<label class="rc-buy${b.done?' done':''}"><input type="checkbox" data-rcheck="${i}"${b.done?' checked':''}><span>${esc(b.t)}</span></label>`).join(''):'<p class="muted">まだありません。家にある材料は入りません。</p>';
      if(data.buy.some(b=>b.done))h+='<button class="btn small" data-rc="clearbuy">チェックした物を消す</button>';
    }
    return h;
  }
  const actions=r=>`<div class="rc-act"><label>献立の日<input type="date" id="rc-date" value="${day()}"></label><button class="btn primary" data-rc="plan" data-id="${esc(r.id)}">献立に入れる</button><button class="btn" data-rc="buy" data-id="${esc(r.id)}">足りない材料を買い物リストへ</button></div>`;
  /* 関連レシピ: Notion の「関連レシピ/関連元」と「関連メモ」 */
  function relH(r){
    if(!r.book)return'';
    const list=(r.rel||[]).map(id=>window.allRecipes().find(x=>x.page===id)).filter(Boolean);
    if(!list.length&&!r.relNote)return'';
    return `<div class="field rc-rel"><span class="lbl">関連レシピ</span>${r.relNote?`<p class="rd-steps">${esc(r.relNote)}</p>`:''}${list.map(x=>`<button type="button" class="btn wide" data-act="rdOpen" data-id="${esc(x.id)}">${esc(x.name)} ›</button>`).join('')}</div>`;
  }
  function detail(r){
    const el=document.getElementById('rd-body');
    const paint=(v,err)=>{
      if(!el||el.dataset.rc!==r.id)return;
      const done=r.made&&r.made.length;
      const ings=done?r.made:(v?v.ings.map(tidy).filter(Boolean):[]);
      const steps=done&&r.how.length?r.how:(v?v.steps.map(tidy).filter(Boolean):[]);
      if(r.serves)base[r.id]=r.serves;
      const chips=tools(r).concat((r.ings||[]).slice(0,3),r.tags||[]);
      if(r.tip){el.innerHTML=`<div id="tip-pics" data-id="${esc(r.id)}">${v&&v.image?pagerH([v.image]):''}</div>
        <h2 id="rd-title">${esc(r.name)}</h2><p class="muted">${r.src?'出典: '+esc(r.src)+' ・ ':''}${r.added?'登録日: '+esc(r.added.replace(/-/g,'/')):''}</p>
        ${[r.memo,v&&v.text].filter(Boolean).map(t=>`<p class="rd-steps" style="white-space:pre-wrap">${esc(t)}</p>`).join('')}${!v&&!err?'<p class="muted">読み込んでいます…</p>':''}${err?`<p class="msg bad">${esc(err)}</p>`:''}
        ${relH(r)}${igH(r.url)}${/^https?:\/\//.test(r.url)?`<a class="btn wide rc-open" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">元のページを開く</a>`:''}
        ${r.page?`<p><a class="link" href="https://app.notion.com/p/${esc(r.page.replace(/-/g,''))}" target="_blank" rel="noopener noreferrer">Notionで開く</a></p>`:''}<label class="btn wide">写真を足す<input type="file" accept="image/*" multiple data-tipadd="${esc(r.id)}" hidden></label><p class="muted" id="tip-add-msg"></p>${delH(r)}<button class="btn wide" data-act="sheetClose">閉じる</button>`;tipPics(r);return}
      el.innerHTML=`<div id="tip-pics" data-id="${esc(r.id)}">${v&&v.image?`<button type="button" class="rc-bigbtn" data-mact="zoom" data-v="${esc(v.image)}" aria-label="画像を拡大"><img class="rc-big" src="${esc(v.image)}" alt="" referrerpolicy="no-referrer"><span>タップで拡大</span></button>`:''}</div>
        <h2 id="rd-title">${esc(r.name)}</h2>
        ${chips.length?`<div class="fcats multi rc-chips">${chips.map(c=>`<span>${esc(c)}</span>`).join('')}</div>`:''}
        ${r.stars||r.want?`<p class="muted">${r.stars?'★'.repeat(r.stars)+' ':''}${r.want?'作りたい':''}</p>`:''}
        ${badge(r)}${r.book?checkH(r):''}${r.book&&r.note?`<p class="muted">${esc(r.note)}</p>`:''}${r.book?`<p class="muted">出典: ${esc(r.src)}${r.added?' ・ 登録日: '+esc(r.added.replace(/-/g,'/')):''}</p>${nutriH(r.n,r.other)}`:''}
        ${!v&&!err?'<p class="muted">材料と作り方を読み込んでいます…</p>':''}${err?`<p class="msg bad">${esc(err)}</p>`:''}
        ${ings.length?`<div class="field"><span class="lbl">材料${base[r.id]?' '+base[r.id]+'人分':''}(✓は家にある物)</span>${servings(r.id)}<div>${ings.map(x=>{const [n,q]=split(scale(r.id,x));return `<div class="rc-line"><span><i>${atHome(x)?'✓':''}</i>${esc(n)}</span><span>${esc(q)}</span></div>`}).join('')}</div></div>`:''}
        <div class="field"><span class="lbl">手順</span>${steps.length?`<ol class="rc-steps">${steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`:'<p class="muted">手順は登録されていません</p>'}</div>
        ${relH(r)}
        ${r.memo?`<div class="field"><span class="lbl">メモ</span><p class="rd-steps">${esc(r.memo)}</p></div>`:''}
        <div class="rc-cook">${cookedH(r.id)}</div>
        ${igH(r.url)}
        ${/^https?:\/\//.test(r.url)?`<a class="btn ${igH(r.url)?'':'primary '}wide rc-open" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">レシピサイトを開く</a>`:''}
        ${r.page?`<p><a class="link" href="https://app.notion.com/p/${esc(r.page.replace(/-/g,''))}" target="_blank" rel="noopener noreferrer">Notionで開く</a></p>`:''}
        ${actions(r)}${delH(r)}<button class="btn wide" data-act="sheetClose">閉じる</button>`;
      if(r.book&&r.page)tipPics(r); /* 2枚目以降があれば、横にめくれるようにする */
    };
    if(!el)return;
    el.dataset.rc=r.id;const c=cache[r.id];paint(c&&c.v);
    loadInfo().then(()=>{const c=el.querySelector('.rc-cook');if(c&&el.dataset.rc===r.id)c.innerHTML=cookedH(r.id)});
    if(!(c&&c.v))detailOf(r).then(v=>{paint(v)},e=>paint(null,'読み込めませんでした: '+e.message));
  }
  async function fromUrl(btn){
    const url=document.getElementById('re-url').value.trim(),msg=document.getElementById('re-msg');
    if(!/^https:\/\//.test(url)){msg.textContent='URL を入れてから押してください。';return}
    btn.disabled=true;msg.textContent='読み込んでいます…';
    try{
      const v=await api('recipe-url',{url});
      let ings=v.ings,steps=v.steps;
      const q=cleaned({name:v.name,ings,steps}),why=problem(q);
      if(why){hold(q.name,why,new URL(url).hostname.replace(/^www\./,''),v.text||q.ings.join('\n'),{url,ings:q.ings,steps:q.steps});msg.textContent=`${why}ため、入力せず「保留」に記録しました。`;btn.disabled=false;return}
      v.name=q.name;ings=q.ings;steps=q.steps;
      fill(v.name,ings,steps,new URL(url).hostname.replace(/^www\./,''));
      msg.textContent='読み込みました。確認して保存してください。';
    }catch(e){msg.textContent=/unknown tool/.test(e.message)?'ワーカーの貼り替えがまだです。':e.message;
      if(/読み取れません/.test(e.message)){hold('','ページが読み取れない','URL','',{url});msg.textContent+='(「保留」に記録しました)'}}
    btn.disabled=false;
  }
  document.addEventListener('click',async e=>{
    const el=e.target.closest&&e.target.closest('[data-rc]');if(!el||!el.matches('button'))return;
    const a=el.dataset.rc,v=el.dataset.v,id=el.dataset.id,r=id&&window.allRecipes().find(x=>x.id===id);
    if(['openset','keepplan','fromtext','setplan','resave','split','delset'].includes(a))setAct(a,el);
    else if(a==='fixhold'||a==='delhold')holdAct(a,id);
    else if(a==='tab'){sub=v;rerender()}
    else if(a==='checked'&&r)markChecked(r,el);
    else if(a==='serv'){const k=times[id]||1,n=base[id]||0;times[id]=Math.max(n?1/n:.5,Math.min(n?20/n:6,k+Number(v)*(n?1/n:.5)));window.renderRd()}
    else if(a==='plan'&&r){const d=document.getElementById('rc-date').value||day();data.plan.push({d,id,name:r.name});savePlan();rerender();let more_='';try{const l=await ingsOf(r),m=missing(l).map(t=>split(t)[0]||t);if(l.length)more_=m.length?'。足りない: '+m.join('、'):'。材料は全部あります'}catch(z){}say(`${dayName(d)}の献立に入れました${more_}`)}
    else if(a==='buy'&&r){el.disabled=true;try{const n=toBuy(await ingsOf(r));say(n?`買い物リストに${n}品入れました`:'足りない材料はありません')}catch(x){say('材料を読み込めませんでした')}el.disabled=false;rerender()}
    else if(a==='daybuy'){el.disabled=true;let n=0,bad=0;for(const i of v.split(',')){const q=window.allRecipes().find(y=>y.id===i);if(!q)continue;try{n+=toBuy(missing(await ingsOf(q)))}catch(z){bad++}}rerender();say((n?`買い物リストに${n}品入れました`:'買い物リストに足す物はありません')+(bad?`(${bad}件は読めませんでした)`:''))}
    else if(a==='have'||a==='none'){const d=el.closest('.rc-sum').querySelector('details[data-have]');haveOpen=!!(d&&d.open);window.MochiStock[a==='have'?'have':'none'](v);rerender()}
    else if(a==='unplan'){data.plan.splice(Number(v),1);savePlan();rerender()}
    else if(a==='weekbuy'){el.disabled=true;let n=0,bad=0;for(const x of data.plan.filter(x=>x.d>=day()&&x.d<=day(6))){const q=window.allRecipes().find(y=>y.id===x.id);if(!q)continue;try{n+=toBuy(await ingsOf(q))}catch(z){bad++}}sub='buy';rerender();say(`買い物リストに${n}品入れました${bad?`(${bad}件は読めませんでした)`:''}`)}
    else if(a==='tipnew'){tip={name:'',text:'',url:'',source:'',files:[]};rerender()}
    else if(a==='tipcancel'){tip=null;rerender()}
    else if(a==='tipsave')tipSave(el);
    else if(a==='addbuy'){const i=document.getElementById('rc-new'),t=i.value.trim();if(t){data.buy.push({t,done:false});savePlan();i.value='';i.blur();rerender()}}
    else if(a==='clearbuy'){data.buy=data.buy.filter(b=>!b.done);savePlan();rerender()}
    else if(a==='fromurl')fromUrl(el);
    else if(a==='cooked'&&r){await loadInfo();saveInfo(r,{cooked:day()});const c=document.querySelector('#rd-body .rc-cook');if(c)c.innerHTML=cookedH(id);say('最終料理日を今日にしました')}
  });
  document.addEventListener('change',e=>{if(e.target.id==='rc-shots'){const l=[...e.target.files];e.target.value='';if(l.length)fromShots(l);return}if(e.target.id==='re-shot'){const f=e.target.files[0];e.target.value='';if(f)fromShot(f);return}const i=e.target.dataset&&e.target.dataset.rcheck;if(i===undefined)return;const b=data.buy[Number(i)];if(!b)return;b.done=e.target.checked;savePlan();rerender()});
  const css=document.createElement('style');
  css.textContent=`.rc-miss{margin:0 0 6px;font-size:.72rem;color:#b0506a;line-height:1.5}.rc-miss.ok{color:#2f8a63}.rc-tabs{flex-wrap:wrap;overflow:visible}.rc-pager{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;background:#F4FAFD;border-radius:12px}.rc-pager button{flex:0 0 100%;scroll-snap-align:center;border:0;padding:0;background:none}.rc-pager img{display:block;width:100%;height:60vh;object-fit:contain}.rc-count{text-align:center;font-size:.8rem;opacity:.7;margin:6px 0}textarea[data-tip]{width:100%;box-sizing:border-box;border:1px solid #DCEEF8;border-radius:14px;padding:12px;font:inherit;background:#fff;color:inherit}label.btn{display:block;text-align:center}
.rcard2:has(.rc-thumb){position:relative;padding-left:90px;min-height:92px}.rc-thumb{position:absolute;left:14px;top:14px;width:64px;height:64px;border-radius:12px;background:#EAF5FB;overflow:hidden}
.rc-thumb img,.rc-big{width:100%;height:100%;object-fit:cover;display:block}.rc-big{max-height:220px;border-radius:12px}
.rc-bigbtn{display:block;width:100%;padding:0;border:0;background:none;font:inherit;color:inherit;cursor:pointer}.rc-bigbtn span{display:block;font-size:.72rem;opacity:.6;text-align:right}
.rc-badge{display:inline-block;align-self:flex-start;padding:2px 10px;border-radius:999px;background:#FDF0E3;color:#9A5B16;font-size:.75rem}
.rc-serv{display:flex;align-items:center;gap:12px;margin:4px 0}
.rc-act{display:flex;flex-direction:column;gap:8px}.rc-act label{display:flex;gap:8px;align-items:center}.rc-act input{font-size:16px}
.rc-nut{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.rc-nut div{background:#F5FAFD;border-radius:10px;padding:6px 2px;text-align:center}.rc-nut span{display:block;font-size:.7rem;opacity:.65}.rc-nut small{font-size:.7rem;font-weight:400}
.rc-line{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #E3EEF5}.rc-line span:first-child{min-width:0}.rc-line span:nth-child(2){margin-left:auto;text-align:right}.rc-line{align-items:center}.rc-stock,.rc-nobtn{flex:none;width:58px;padding:0}.rc-line i{display:inline-block;width:1.2em;font-style:normal;color:#3A9BC8}
.rc-more summary{padding:8px 0;cursor:pointer}.rc-chips span{padding:4px 12px;border-radius:999px;background:#EAF5FB;font-size:.8rem}.rc-cooked{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:6px 0}
a.rc-open{display:block;text-align:center;text-decoration:none;box-sizing:border-box}
.rc-new{display:flex;flex-direction:column;gap:8px;margin-bottom:10px}.rc-new textarea{width:100%;box-sizing:border-box;font-size:16px}
.rc-dish{display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;border:0;border-radius:10px;background:#fff;padding:12px;font:inherit;color:inherit}
.rc-steps{margin:0;padding-left:1.4em;line-height:1.6}
.rc-day{background:#F5FAFD;border-radius:12px;padding:10px 12px;margin:6px 0;display:flex;flex-direction:column;gap:6px}
.rc-row{display:flex;gap:8px;align-items:center}.rc-row select{font-size:16px;max-width:48%}.rc-link{flex:1;text-align:left;border:0;background:none;padding:4px 0;font:inherit;color:inherit;min-width:0}
.rc-buy{display:flex;gap:10px;align-items:center;min-height:42px;border-bottom:1px solid #E3EEF5}.rc-buy input{width:22px;height:22px}.rc-buy.done span{text-decoration:line-through;opacity:.5}`;
  document.head.appendChild(css);
  window.MochiRecipe={tools,toolNames:TOOLS.map(x=>x[0]),checkCount,checkView,keepFood,badge,loadMine,book:()=>shown().concat(dishes().filter(r=>!isHidden(r.id))),hiddenH:()=>{const n=Object.keys(hid).filter(isHidden).length;return n?`<button type="button" class="btn small" data-runhide>削除したレシピ(${n}件)を元に戻す</button>`:''},tabs,view,thumb,servings,scale,actions,detail,extra};
})();
