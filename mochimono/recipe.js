/* レシピ(レピッタ風): Notion の Bookmarklist の料理を読む・URLから登録・人数で分量を変える・献立・買い物リスト。
   献立と買い物リストは Notion の「好みの設定」の表の1行(アプリID = recipe:plan)に保存する */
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
  const redraw=()=>{const a=document.activeElement;if(a&&(a.id==='rq'||a.id==='rc-new'))return;if(window.mochiRender&&document.querySelector('[data-rc=tab]'))window.mochiRender()};
  const rerender=()=>window.mochiRender&&window.mochiRender();
  const day=(n=0)=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const dayName=s=>{const d=new Date(s+'T00:00:00');return `${d.getMonth()+1}/${d.getDate()}(${'日月火水木金土'[d.getDay()]})`};

  /* ---- Bookmarklist の料理 ---- */
  const BK='mochimono-book';
  let book=(()=>{try{return JSON.parse(localStorage.getItem(BK))||[]}catch(e){return[]}})(), bookAt=0, bookErr='', loading=false;
  const stars={'★':1,'★★★':2,'★★★★':3,'★★★★★':3};
  const shortName=s=>String(s).replace(/\s*[|｜][^|｜]*$/,'').replace(/\s*(の)?(レシピ・作り方|作り方・レシピ).*$/,'').replace(/^《動画》/,'').trim()||s;
  async function loadBook(){
    if(loading||!token()||Date.now()-bookAt<10*60e3)return;
    loading=true;
    try{
      let rows=[],start;
      for(let i=0;i<15;i++){const j=await api('book-list',{start_cursor:start});rows=rows.concat(j.results);if(!j.has_more||!j.next_cursor)break;start=j.next_cursor}
      book=rows.map(x=>({id:'bk:'+x.id,page:x.id,book:true,name:shortName(x.name),ings:x.ings,url:x.url,memo:x.memo,want:/作りたい/.test(x.rate),stars:stars[x.rate]||0,tags:x.tags,added:String(x.at).slice(0,10),src:'ブックマーク',steps:''}));
      bookErr='';try{localStorage.setItem(BK,JSON.stringify(book))}catch(e){}
    }catch(e){bookErr=/unknown tool/.test(e.message)?'ワーカーの貼り替えがまだです。':/Could not find|not found/i.test(e.message)?'Notion の Bookmarklist に、接続(インテグレーション)の追加が必要です。':'Bookmarklist を読めませんでした: '+e.message}
    bookAt=Date.now();loading=false;redraw();
  }

  /* ---- 本文と写真(開いた時・画面に見えた時だけ読む) ---- */
  const cache={};
  function detailOf(r){
    const c=cache[r.id];
    if(c&&Date.now()-c.t<30*60e3)return c.p;
    const p=(r.book?api('book-detail',{page_id:r.page}):api('recipe-url',{url:r.url}));
    cache[r.id]={t:Date.now(),p};p.then(v=>{cache[r.id].v=v;base[r.id]=v.servings},()=>{delete cache[r.id]});
    return p;
  }
  let queue=[],busy=0,seen=null;
  function pump(){
    while(busy<2&&queue.length){
      const el=queue.shift();if(!el.isConnected)continue;
      const r=window.allRecipes().find(x=>x.id===el.dataset.rthumb);if(!r)continue;
      busy++;detailOf(r).then(v=>put(el,v.image),()=>{}).finally(()=>{busy--;pump()});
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
    if(!r.book&&!/^https:\/\//.test(r.url||''))return '';
    const v=cache[r.id]&&cache[r.id].v;
    return `<span class="rc-thumb" data-rthumb="${esc(r.id)}"${v?' data-on="1"':''}>${v&&v.image?`<img src="${esc(v.image)}" alt="" referrerpolicy="no-referrer">`:''}</span>`;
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
  let page='',planAt=0,dirty=false,chain=Promise.resolve();
  async function loadPlan(){
    if(!token()||dirty||Date.now()-planAt<60e3||!window.MochiRows)return;
    planAt=Date.now();
    try{
      const row=(await window.MochiRows(api,true)).find(x=>String(x['アプリID']||'')==='recipe:plan');
      if(row&&!dirty){page=String(row.url).split(/[/-]/).pop().replace(/\?.*$/,'');const v=JSON.parse(row['メモ']||'{}');data={plan:v.plan||[],buy:v.buy||[]};try{localStorage.setItem(PK,JSON.stringify(data))}catch(e){}redraw()}
    }catch(e){planAt=0}
  }
  function savePlan(){
    dirty=true;data.plan=data.plan.filter(x=>x.d>=day(-14));
    try{localStorage.setItem(PK,JSON.stringify(data))}catch(e){}
    chain=chain.then(async()=>{
      const props={'名前':'献立と買い物リスト','アプリID':'recipe:plan','メモ':JSON.stringify(data)};
      try{
        if(!page){const row=(await window.MochiRows(api,true)).find(x=>String(x['アプリID']||'')==='recipe:plan');if(row)page=String(row.url).split(/[/-]/).pop()}
        if(page)await api('notion-update-page',{page_id:page,properties:props});
        else{const j=await api('notion-create-pages',{parent:{data_source_id:DS},pages:[{properties:props}]});page=String(j.pages[0].id).replace(/-/g,'')}
        dirty=false;
      }catch(e){say('献立・買い物リストを Notion に保存できませんでした')}
    });
  }
  const atHome=x=>{try{return window.hasIng(window.ingBase(x),window.stockIndex())}catch(e){return false}};
  function toBuy(list){
    let n=0;
    for(const t of list){if(!t||atHome(t)||data.buy.some(b=>!b.done&&b.t===t))continue;data.buy.push({t,done:false});n++}
    savePlan();return n;
  }
  async function ingsOf(r){
    let l=r.ings||[];
    if(r.book){const v=await detailOf(r);base[r.id]=v.servings;if(v.ings.length)l=v.ings}
    return l.map(x=>scale(r.id,x));
  }

  /* ---- 画面 ---- */
  let sub='list';
  const tabs=()=>{loadBook();loadPlan();
    return `<div class="fcats rc-tabs">${[['list','レシピ'],['plan','献立'],['buy','買い物リスト']].map(([k,l])=>`<button data-rc="tab" data-v="${k}" aria-pressed="${sub===k}">${l}${k==='buy'&&data.buy.some(b=>!b.done)?' '+data.buy.filter(b=>!b.done).length:''}</button>`).join('')}</div>${sub==='list'&&bookErr?`<p class="msg bad">${esc(bookErr)}</p>`:''}${sub==='list'&&loading&&!book.length?'<p class="muted">Bookmarklist を読み込んでいます…</p>':''}`};
  function view(){
    if(sub==='list')return '';
    let h=tabs();
    if(sub==='plan'){
      for(let i=0;i<7;i++){
        const d=day(i),l=data.plan.filter(x=>x.d===d);
        h+=`<div class="rc-day"><b>${i===0?'今日 ':i===1?'明日 ':''}${dayName(d)}</b>${l.length?l.map(x=>`<div class="rc-row"><button class="rc-link" data-act="rdOpen" data-id="${esc(x.id)}">${esc(x.name)}</button><button class="btn small" data-rc="unplan" data-v="${data.plan.indexOf(x)}" aria-label="${esc(x.name)}を献立から外す">×</button></div>`).join(''):'<span class="muted">—</span>'}</div>`;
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
  function detail(r){
    const el=document.getElementById('rd-body');
    const paint=(v,err)=>{
      if(!el||el.dataset.rc!==r.id)return;
      const ings=v&&v.ings.length?v.ings:r.ings;
      el.innerHTML=`<h2 id="rd-title">${esc(r.name)}</h2>
        ${v&&v.image?`<img class="rc-big" src="${esc(v.image)}" alt="" referrerpolicy="no-referrer">`:''}
        <p class="muted">${r.stars?'★'.repeat(r.stars)+' ':''}${r.want?'作りたい ':''}${/^https?:\/\//.test(r.url)?`<a class="link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">元のページを開く</a> `:''}<a class="link" href="https://app.notion.com/p/${esc(r.page.replace(/-/g,''))}" target="_blank" rel="noopener noreferrer">Notionで開く</a></p>
        ${!v&&!err?'<p class="muted">材料と作り方を読み込んでいます…</p>':''}${err?`<p class="msg bad">${esc(err)}</p>`:''}
        ${ings.length?`<div class="field"><span class="lbl">材料(✓は家にある物)</span>${servings(r.id)}<ul class="rd-ings">${ings.map(x=>{const ok=atHome(x);return `<li class="${ok?'':'no'}"><span class="mk">${ok?'✓':''}</span><span>${esc(scale(r.id,x))}</span></li>`}).join('')}</ul></div>`:''}
        ${v&&v.steps.length?`<div class="field"><span class="lbl">作り方</span><ol class="rc-steps">${v.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></div>`:''}
        ${r.memo?`<div class="field"><span class="lbl">メモ</span><p class="rd-steps">${esc(r.memo)}</p></div>`:''}
        ${actions(r)}<button class="btn wide" data-act="sheetClose">閉じる</button>`;
    };
    if(!el)return;
    el.dataset.rc=r.id;const c=cache[r.id];paint(c&&c.v);
    if(!(c&&c.v))detailOf(r).then(v=>{paint(v)},e=>paint(null,'読み込めませんでした: '+e.message));
  }
  async function fromUrl(btn){
    const url=document.getElementById('re-url').value.trim(),msg=document.getElementById('re-msg');
    if(!/^https:\/\//.test(url)){msg.textContent='URL を入れてから押してください。';return}
    btn.disabled=true;msg.textContent='読み込んでいます…';
    try{
      const v=await api('recipe-url',{url});
      const set=(id,t)=>{const e=document.getElementById(id);if(t&&!e.value.trim())e.value=t};
      set('re-name',v.name);set('re-ings',v.ings.join('\n'));set('re-steps',v.steps.map((s,i)=>`${i+1}. ${s}`).join('\n'));set('re-src',new URL(url).hostname.replace(/^www\./,''));
      msg.textContent=v.ings.length?'読み込みました。確認して保存してください。':'料理名だけ読めました。材料は本文を貼り付けてください。';
    }catch(e){msg.textContent=/unknown tool/.test(e.message)?'ワーカーの貼り替えがまだです。':e.message}
    btn.disabled=false;
  }
  document.addEventListener('click',async e=>{
    const el=e.target.closest&&e.target.closest('[data-rc]');if(!el||!el.matches('button'))return;
    const a=el.dataset.rc,v=el.dataset.v,id=el.dataset.id,r=id&&window.allRecipes().find(x=>x.id===id);
    if(a==='tab'){sub=v;rerender()}
    else if(a==='serv'){const k=times[id]||1,n=base[id]||0;times[id]=Math.max(n?1/n:.5,Math.min(n?20/n:6,k+Number(v)*(n?1/n:.5)));window.renderRd()}
    else if(a==='plan'&&r){const d=document.getElementById('rc-date').value||day();data.plan.push({d,id,name:r.name});savePlan();say(`${dayName(d)}の献立に入れました`);rerender()}
    else if(a==='buy'&&r){el.disabled=true;try{const n=toBuy(await ingsOf(r));say(n?`買い物リストに${n}品入れました`:'足りない材料はありません')}catch(x){say('材料を読み込めませんでした')}el.disabled=false;rerender()}
    else if(a==='unplan'){data.plan.splice(Number(v),1);savePlan();rerender()}
    else if(a==='weekbuy'){el.disabled=true;let n=0,bad=0;for(const x of data.plan.filter(x=>x.d>=day()&&x.d<=day(6))){const q=window.allRecipes().find(y=>y.id===x.id);if(!q)continue;try{n+=toBuy(await ingsOf(q))}catch(z){bad++}}sub='buy';rerender();say(`買い物リストに${n}品入れました${bad?`(${bad}件は読めませんでした)`:''}`)}
    else if(a==='addbuy'){const i=document.getElementById('rc-new'),t=i.value.trim();if(t){data.buy.push({t,done:false});savePlan();i.value='';i.blur();rerender()}}
    else if(a==='clearbuy'){data.buy=data.buy.filter(b=>!b.done);savePlan();rerender()}
    else if(a==='fromurl')fromUrl(el);
  });
  document.addEventListener('change',e=>{const i=e.target.dataset&&e.target.dataset.rcheck;if(i===undefined)return;const b=data.buy[Number(i)];if(!b)return;b.done=e.target.checked;savePlan();rerender()});
  const css=document.createElement('style');
  css.textContent=`.rc-thumb{display:block;width:100%;aspect-ratio:16/9;border-radius:12px;background:#EAF5FB;overflow:hidden}
.rc-thumb img,.rc-big{width:100%;height:100%;object-fit:cover;display:block}.rc-big{max-height:220px;border-radius:12px}
.rc-serv{display:flex;align-items:center;gap:12px;margin:4px 0}
.rc-act{display:flex;flex-direction:column;gap:8px}.rc-act label{display:flex;gap:8px;align-items:center}.rc-act input{font-size:16px}
.rc-steps{margin:0;padding-left:1.4em;line-height:1.6}
.rc-day{background:#F5FAFD;border-radius:12px;padding:10px 12px;margin:6px 0;display:flex;flex-direction:column;gap:6px}
.rc-row{display:flex;gap:8px;align-items:center}.rc-link{flex:1;text-align:left;border:0;background:none;padding:4px 0;font:inherit;color:inherit;min-width:0}
.rc-buy{display:flex;gap:10px;align-items:center;min-height:42px;border-bottom:1px solid #E3EEF5}.rc-buy input{width:22px;height:22px}.rc-buy.done span{text-decoration:line-through;opacity:.5}`;
  document.head.appendChild(css);
  window.MochiRecipe={book:()=>book,tabs,view,thumb,servings,scale,actions,detail};
})();
