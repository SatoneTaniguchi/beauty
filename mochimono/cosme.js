/* コスメの全成分表示を、はたらきごとに分ける(端末内の辞書だけで計算。外には送らない)。
   辞書は代表的な成分だけ。肌に合うかや安全性を判定するものではない。 */
(function(){
  const G=[
    ['有効成分で知られる',/ナイアシンアミド|トラネキサム酸|アルブチン|アスコルビルグルコシド|3-O-エチルアスコルビン酸|リン酸L-?アスコルビル|^アスコルビン酸$|アスコルビン酸(Na|Mg)|4-?メトキシサリチル酸|グリチルリチン酸(2K|ジカリウム)|グリチルレチン酸|アラントイン|レチノール|パルミチン酸レチノール|酢酸(DL-α-)?トコフェロール|トコフェロール酢酸エステル|ピリドキシン|パンテノール|サリチル酸(?!エチルヘキシル)/],
    ['保湿',/グリセリン|(?<![ア-ン])BG$|^DPG$|プロパンジオール|ペンチレングリコール|ヒアルロン酸|セラミド|コラーゲン|スクワラン|ベタイン|トレハロース|アミノ酸|PCA|ソルビトール|エラスチン|ハチミツ|アロエベラ/],
    ['紫外線を防ぐ',/メトキシケイヒ酸エチルヘキシル|ジエチルアミノヒドロキシベンゾイル安息香酸ヘキシル|エチルヘキシルトリアゾン|ビスエチルヘキシルオキシフェノールメトキシフェニルトリアジン|オクトクリレン|t-ブチルメトキシジベンゾイルメタン|サリチル酸エチルヘキシル|ホモサレート|ポリシリコーン-15|フェニルベンズイミダゾールスルホン酸|酸化亜鉛|酸化チタン/],
    ['角質ケア',/グリコール酸|乳酸(?!Na)|グルコノラクトン|パパイン|プロテアーゼ|サリチル酸(?!エチルヘキシル)/],
    ['油分・なめらかにする',/ミネラルオイル|ワセリン|ホホバ|オリーブ果実油|シア脂|ジメチコン|シクロペンタシロキサン|トリ\(カプリル酸\/カプリン酸\)グリセリル|トリエチルヘキサノイン|イソノナン酸イソノニル|水添ポリイソブテン|ミツロウ|キャンデリラ|マイクロクリスタリンワックス|油$/],
    ['洗浄',/ラウレス硫酸|ラウリル硫酸|オレフィン.*スルホン酸|ココイル.*(Na|K|TEA)|ラウロイル.*(Na|K|TEA)|コカミドプロピルベタイン|石ケン素地|カリ石ケン|ラウリルグルコシド|デシルグルコシド/],
    ['防腐',/パラベン|フェノキシエタノール|安息香酸Na|ソルビン酸K|デヒドロ酢酸/],
    ['色をつける',/酸化鉄|赤\d{3}|黄\d|青\d|橙\d|マイカ|合成金雲母|カルミン|グンジョウ|酸化チタン/]
  ];
  /* 気にする人がいる成分: 入っているか・いないかを出す */
  const W=[['香料',/^香料$/],['エタノール',/^エタノール$/],['パラベン',/パラベン/],['タール系色素',/(赤|黄|青|橙|緑|紫)\d{1,3}/],['鉱物油',/ミネラルオイル/]];
  function parse(t){
    let s=String(t||'').normalize('NFKC');
    /* 写真から写すと行の途中で切れるので、「、」区切りなら改行はつなぐ */
    if((s.match(/、/g)||[]).length>=3)s=s.replace(/\s*\n\s*/g,'');
    return s.split(/[、\n]|[,，](?!\d)|(?<!\d)[,，]/).map(x=>x.replace(/^.*?(全成分|有効成分|その他の?成分)\s*[:：】]?/,'').replace(/[。*＊]/g,'').trim()).filter(x=>x&&x.length<60);
  }
  function analyze(t){
    const list=parse(t);
    const groups=G.map(([name,re])=>[name,list.filter(x=>re.test(x))]).filter(g=>g[1].length);
    const watch=W.map(([name,re])=>[name,list.some(x=>re.test(x))]);
    return {list,groups,watch};
  }
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function html(t){
    const a=analyze(t);
    if(a.list.length<2)return a.list.length?'<span class="ml-meta">成分は「、」で区切って全部貼ってください。</span>':'';
    const no=a.watch.filter(w=>!w[1]).map(w=>w[0]);
    /* 印はこのアプリの分け方。1成分に1つだけ付ける(△を先に見る) */
    const M={'◎':[],'○':[],'△':[]},rest=[];
    a.list.forEach(x=>{const m=mark(x);m?M[m].push(x):rest.push(x)});
    const row=(m,n)=>`<div class="cz-g"><b>${m} ${n} <span class="num">${M[m].length}</span></b><span>${M[m].length?M[m].map(esc).join('、'):'なし'}</span></div>`;
    return `<div class="cz"><b class="num">◎${M['◎'].length}　○${M['○'].length}　△${M['△'].length}</b>
      ${row('◎','美容・有効成分')}${row('○','保湿・紫外線を防ぐ')}${row('△','気にする人がいる')}
      <details><summary class="ml-meta">ほかの成分と、はたらき別</summary><div class="cz">${rest.length?`<div class="cz-g"><b>印なし <span class="num">${rest.length}</span></b><span>${rest.map(esc).join('、')}</span></div>`:''}${a.groups.map(([n,l])=>`<div class="cz-g"><b>${n} <span class="num">${l.length}</span></b><span>${l.map(esc).join('、')}</span></div>`).join('')}
      ${no.length?`<span class="ml-meta">見つからない: ${no.join('、')}</span>`:''}</div></details>
      <span class="ml-meta">全${a.list.length}成分。印は代表的な成分名で付けた目安で、安全性の評価や、肌に合うかの判定ではありません。</span></div>`;
  }
  function mark(x){
    if(W.some(([,re])=>re.test(x))||/ラウレス硫酸|ラウリル硫酸/.test(x))return '△';
    if(G[0][1].test(x))return '◎';
    if(G[1][1].test(x)||G[2][1].test(x))return '○';
    return '';
  }
  /* ♡4以上の物に共通する、保湿や有効成分 */
  function common(rows){
    const fav=rows.filter(r=>(r.rating||0)>=4&&parse(r.ingredients).length>1);
    if(fav.length<2)return '';
    const n=new Map();
    fav.forEach(r=>{const a=analyze(r.ingredients),s=new Set();a.groups.filter(g=>g[0]==='有効成分で知られる'||g[0]==='保湿').forEach(g=>g[1].forEach(x=>s.add(x)));s.forEach(x=>n.set(x,(n.get(x)||0)+1))});
    const top=[...n].filter(x=>x[1]>=2).sort((a,b)=>b[1]-a[1]).slice(0,6);
    return top.length?`<div class="cz"><div class="cz-g"><b>お気に入り(♡4以上)${fav.length}点に多い成分</b><span>${top.map(([x,c])=>esc(x)+' '+c+'点').join('、')}</span></div></div>`:'';
  }
  window.MochiCosme={parse,analyze,html,common,mark};
})();
