/* 持ち物の画像を自動で探す。
   ・食材と調味料: 名前と同じ Wikipedia の記事の写真を自動で付ける
   ・メイク・洋服など: 詳細画面の「画像を探す」で候補から選ぶ(URL を貼ることもできる)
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
  function show(name,auto,original){
    const c=db[name];
    if(c&&c.u&&safe(c.u))return tag(c.u);
    if(auto&&(!c||(!c.off&&Date.now()-c.t>RETRY)))ask(name);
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

  /* 候補を集める(手で選ぶ時) */
  async function facts(host,name){
    const r=await fetch(`https://${host}/cgi/search.pl?`+new URLSearchParams({search_terms:name,search_simple:'1',action:'process',json:'1',page_size:'8',fields:'image_front_small_url'}));
    if(!r.ok)return [];
    return ((await r.json()).products||[]).map(p=>p.image_front_small_url).filter(safe);
  }
  async function candidates(name,food){
    const jobs=[wiki({generator:'search',gsrsearch:name,gsrlimit:'6'}).then(q=>Object.values(q.pages||{}).sort((a,b)=>a.index-b.index).map(p=>p.thumbnail&&p.thumbnail.source).filter(safe)),
      facts(food?'world.openfoodfacts.org':'world.openbeautyfacts.org',name)];
    const res=await Promise.allSettled(jobs);
    return [...new Set(res.flatMap(x=>x.status==='fulfilled'?x.value:[]))].slice(0,10);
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
      const list=await candidates(name,food);
      box.textContent='';
      list.forEach(u=>{const p=document.createElement('button');p.type='button';p.className='pick';p.innerHTML=tag(u);p.onclick=e=>{e.stopPropagation();set(u)};box.appendChild(p)});
      if(!list.length){const s=document.createElement('p');s.className='muted';s.textContent='候補が見つかりませんでした。';box.appendChild(s)}
      const input=document.createElement('input');input.type='url';input.placeholder='画像のURLを貼る(https://)';
      input.onchange=()=>{if(safe(input.value.trim()))set(input.value.trim())};
      input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')input.onchange()};
      box.appendChild(input);box.appendChild(button('やめる',start));
    }
    start();title.after(box);
  }
  document.addEventListener('DOMContentLoaded',()=>[['fd-body',true],['gd-body',false]].forEach(([id,food])=>{
    const body=document.getElementById(id);
    if(body)new MutationObserver(()=>addBox(body,food)).observe(body,{childList:true});
  }));
  /* 壊れた画像は消して、次から元の絵に戻す */
  document.addEventListener('error',e=>{
    const t=e.target;if(!t||!t.classList||!t.classList.contains('pimg'))return;
    const n=Object.keys(db).find(k=>db[k].u===t.getAttribute('src'));
    if(n){db[n]={u:'',t:Date.now()};keep()}
    t.remove();
  },true);
})();
