/* 食べもののイラスト(このアプリ用に描いたもの)。名前を見て選ぶ。
   料理・調味料・お菓子などの「何であるか」を先に見て、材料の名前は後で見る。合うものが無ければ器のマークのまま。 */
(function(){
const S=b=>`<svg viewBox="0 0 32 32" aria-hidden="true">${b}</svg>`;
const E=(cx,cy,rx,ry,f,x='')=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${x}/>`;
const R=(x,y,w,h,r,f,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`;
const P=(d,f,e='')=>`<path d="${d}" fill="${f}" ${e}/>`;
const L=(d,c,w=1.4)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const T=(t,x,y,s,c='#4a3426')=>`<text x="${x}" y="${y}" font-size="${s}" font-weight="700" text-anchor="middle" fill="${c}" font-family="sans-serif">${t}</text>`;
const OL='stroke="#7a5a45" stroke-width=".8"';
const tag=(t,c)=>`<circle cx="25" cy="25" r="6" fill="#fff" stroke="${c}" stroke-width="1.2"/>`+T(t,25,27.7,7.5,c);
/* 調味料の瓶・パック・缶 */
const bottle=(liq,cap,t,fs=5)=>S(R(13,2,6,4,1,cap)+P('M13.5 6h5v4q4.500 3 4.500 7v11q0 2-2 2h-10q-2 0-2-2V17q0-4 4.500-7z',liq,OL)+R(10,17,12,9,1.5,'#fffdf7')+T(t,16,23.300,fs));
const carton=(c,t,fs=6)=>S(P('M8 11l4-7h8l4 7z','#eef3f6',OL)+R(8,11,16,19,1,'#fff',OL)+R(8,16,16,10,0,c)+T(t,16,23.300,fs,'#fff'));
const jar=(liq,extra)=>S(R(9,3,14,5,1.500,'#c9302c')+R(7,8,18,22,4,liq,OL)+R(9,14,14,11,2,'#fffdf7')+extra);
const tomato=(x,y,r)=>E(x,y,r,r*.9,'#e5432f')+P(`M${x} ${y-r*.9}l-2 -1.500l2 .5l.5-2l.5 2l2-.5z`,'#3f8a3a');
const can=S(E(16,6,9,2.500,'#cfd6da',OL)+R(7,6,18,21,0,'#d9433a')+E(16,27,9,2.500,'#b9c2c7')+R(7,11,18,11,0,'#fff3df')+tomato(16,17,4.500));
/* 皿・器にのせる料理 */
const plate=b=>S(E(16,22,15,8,'#fff','stroke="#b9cbd6" stroke-width="1"')+b);
const bowl=(soup,b='',c='#5f93b5')=>S(P('M3 15h26q-1 14-13 14T3 15z',c)+E(16,15,13,4.500,soup,'stroke="#3f6f8f" stroke-width="1"')+b);
const cup=(b,c='#eaf6fc')=>S(P('M6 11h20l-2.500 17q-.3 2-2.500 2h-10q-2.200 0-2.500-2z',c,'stroke="#8fb3c7" stroke-width="1"')+b);
/* 肉 */
const slab=(t,c,b)=>S(b+tag(t,c));
const pork_bara=slab('豚','#c4566a',P('M3 10q12-5 25 1v13q-13 5-25-1z','#f08a94')+L('M4 14q11-4 23 1M4 19q11-3 23 1','#fdf0e8',2.600));
const pork_loin=slab('豚','#c4566a',P('M4 15q1-9 12-9t13 8q1 12-12 12T4 15z','#fdf0e8',OL)+P('M7 16q1-7 9-7t10 6q1 8-9 8T7 16z','#f29aa2')+L('M11 15q4-2 8 1','#fbdcd8'));
const beef=slab('牛','#9c2f2f',P('M3 14q5-8 12-3t13-1q3 7-4 11t-9 1q-12 4-12-8z','#b93a3f')+L('M7 15q4-3 8 0t8-1M9 21q5-2 9 0','#f6d3cf',1.600));
const tori_mune=slab('鶏','#c2701c',P('M4 21q0-9 11-13t13 3q1 11-11 14T4 21z','#f6c3b4',OL)+L('M9 20q6-7 14-8','#fbe3da',1.500));
const tori_momo=slab('鶏','#c2701c',P('M4 14q5-8 14-6t10 9q-2 10-13 9T4 14z','#eea294',OL)+P('M6 12q6-6 15-3q5 2 6 6q-7-3-11-1t-10-2z','#f4d392'));
const mince=(t,c)=>slab(t,c,E(16,24,14,4.500,'#dfe6ea')+P('M4 23q1-13 12-14t12 14q-12 4-24 0z','#e47f86')+L('M9 18q2-2 4 0t4 0t5 1M8 22q2-2 4 0t4 0t4 0t4 0M13 13q2-1 4 1','#fbe0dc',1.300));
const sausage=S(L('M5 20q4-13 17-12','#c4552f',7.500)+L('M10 27q13 2 18-10','#d96a3c',7.500)+L('M7 17q3-6 9-7M15 25q6 0 9-5','#f6a57c',1.200));
/* 乳製品 */
const wedge=S(P('M3 13l17-8 9 8z','#ffe27a',OL)+R(3,13,26,13,1,'#f8c93c',OL)+E(10,19,2.400,2.400,'#d99b14')+E(20,22,1.800,1.800,'#d99b14')+E(23,17,1.400,1.400,'#d99b14'));
const slice=S(R(8,4,21,19,2,'#f3bd2f')+R(5.500,7,21,19,2,'#f8cd48')+R(3,10,21,19,2,'#ffdf6e',OL));
const kona=S(R(10,3,12,6,2,'#3f8a5a')+R(8,9,16,21,3,'#fbf3d8',OL)+R(8,15,16,9,0,'#3f8a5a')+T('粉',16,22,7,'#fff'));
const creamcheese=S(P('M3 13l7-6h19l-6 6z','#eef1f3',OL)+R(3,13,20,13,1,'#fff',OL)+P('M23 13l6-6v13l-6 6z','#dbe2e6',OL)+R(3,17,20,5,0,'#3f74b5')+T('Cream',13,21.200,4.500,'#fff'));
const babycheese=S([[3,15],[17,15],[10,4]].map(([x,y])=>R(x,y,12,12,2,'#d9dfe3',OL)+R(x,y+4,12,4.500,0,'#e2533f')).join(''));
const margarine=S(P('M4 12h24l-3 16q-.3 2-2 2H9q-1.700 0-2-2z','#ffd94f',OL)+E(16,12,13,4,'#fff6c9',OL)+L('M9 12q4-3 8 0t7 0','#e8c63d',1.500)+R(10,18,12,7,1,'#fff')+T('ソフト',16,23,4));
/* きのこ・海藻 */
const shiitake=S(R(12,15,8,13,3,'#ecd9bd',OL)+P('M3 17q0-13 13-13t13 13q-13 5-26 0z','#7d4f30')+L('M16 7v7M12.500 8.500l7 4M19.500 8.500l-7 4','#e8d3b4',1.600));
const shimeji=S([[8,11],[17,7],[24,13],[13,15]].map(([x,y])=>L(`M${x} ${y}Q${x} 24 16 29`,'#f0e6d2',3.500)+P(`M${x-5} ${y+1}q0-6 5-6t5 6q-5 2-10 0z`,'#a5774c')).join(''));
const enoki=S([5,9,13,17,21,25].map((x,i)=>L(`M16 28Q${x+1} 20 ${x} ${i%2?6:9}`,'#e3cf9b',1.800)+E(x,i%2?6:9,2.300,1.900,'#f6e6b8',OL)).join('')+R(11,24,10,6,2,'#cdb27a'));
const hijiki=cup(L('M9 13l5 3M12 10l2 6M17 9l-1 7M22 11l-5 4M19 13l5 1M10 17l8-2M15 12l6 5M8 15l5-1','#1f1c1a',1.900),'#fff');
const mozuku=cup(L('M8 14q4-6 8 0t8 0M9 18q4 5 7 0t8 1M11 22q3-4 6 0t5-1M12 11q3 4 7 0','#8a6a2b',1.300),'#fdf6e3');
const mekabu=cup(P('M7 16q0-6 4-4q0-5 5-3q4-3 5 2q5-1 4 5q2 4-3 4q-2 3-6 1q-5 3-6-1q-4 0-3-4z','#5c8f3e')+L('M11 15q2-2 3 1t3-1t4 1','#a9cf7a'),'#fff');
const wakame=S(P('M15 30q-9-6-5-12q-5-5 1-9q-1-6 6-7q5 4 3 8q6 3 1 9q4 6-3 11z','#2f6b47')+L('M15 29q3-12 2-24','#8fc09a',1.500));
/* 野菜・漬物・豆 */
const cabbage=S(E(16,17,13,12,'#9ccc65',OL)+P('M4 17q2 11 12 11t12-11q-6 8-12 6t-12-6z','#7cb342')+L('M16 27q-1-10 0-20M16 17q-4-5-9-5M16 20q5-4 9-9','#e8f5d5',1.300));
const moyashi=S([[6,6,16,28],[13,3,13,27],[21,5,11,29],[27,10,13,27]].map(([x,y,a,b])=>L(`M${a} ${b}Q${x+3} 18 ${x} ${y}`,'#cfc7ac',3)+L(`M${a} ${b}Q${x+3} 18 ${x} ${y}`,'#fffdf2',1.800)+E(x,y,2.500,2,'#f2cf4a')).join(''));
const paprika=S(P('M16 9q-13-4-12 9q1 12 7 11q5-2 10 0q6 1 7-11q1-13-12-9z','#e8442f')+L('M16 10q-2 8 0 17','#b92d1d')+L('M16 9q0-4 4-6','#3f8a3a',3));
const takuan=S([[11,21],[18,17.500],[23,12.500]].map(([x,y])=>E(x,y,8,7,'#f7d23e','stroke="#c99a12" stroke-width="1.200"')+E(x,y,3.500,3,'none','stroke="#e3b521" stroke-width=".8"')).join(''));
const kimchi=cup(P('M7 14l5-5 4 4 5-5 4 7-4 5H10z','#e2452b')+L('M10 14l4 3M17 12l3 5M22 14l-2 4','#ffd9a8',1.500),'#fff');
const beans=S([[9,11],[20,9],[25,18],[14,18],[7,23],[19,26]].map(([x,y])=>E(x,y,5,4.300,'#efd59a','stroke="#b08a45" stroke-width="1"')).join(''));
const satoimo=S(E(16,17,9,11.500,'#9a6f4c')+L('M8 12q8 3 16 0M7 18q9 3 18 0M9 24q7 2.500 14 0','#6d4a30'));
const quail=S([[10,19],[22,19],[16,10]].map(([x,y])=>E(x,y,6,7.500,'#efe3c8',OL)+E(x-2,y-2,1.500,1.200,'#7a5a3a')+E(x+2,y+1,1.800,1.400,'#7a5a3a')+E(x-1,y+4,1,1,'#7a5a3a')).join(''));
/* 料理 */
const lumps=(pts,f,c)=>pts.map(([x,y])=>P(`M${x-6} ${y}q-1-5 4-5q3-3 6 1q4 1 2 5q0 4-5 4q-6 1-7-5z`,f,`stroke="${c}" stroke-width="1"`)).join('');
const karaage=plate(lumps([[10,21],[21,21],[15.500,14]],'#c98228','#8f5412'));
const nanban=plate(lumps([[10,21],[21,20],[16,15]],'#c98228','#8f5412')+P('M9 15q3-6 9-4t6 6q-3 3-5 0q-2 4-5 1q-4 2-5-3z','#fff8d8','stroke="#d8c679" stroke-width=".8"'));
const korokke=plate(E(11,20,8,5.500,'#d79a3c','stroke="#9a6517" stroke-width="1"')+E(21,17,8,5.500,'#e0a646','stroke="#9a6517" stroke-width="1"')+L('M8 19l1 1M13 21l1-1M19 15l1 1M24 18l1-1M20 19h1','#fbe0a6',1.300));
const meatball=plate([[9,20],[17,22],[24,19],[13,14],[20,13]].map(([x,y])=>E(x,y,4.800,4.800,'#8c3f1f')+E(x-1.500,y-1.800,1.400,1,'#d98a5c')).join(''));
const hamburg=plate(E(16,19,11,6.500,'#7c4522')+P('M8 17q8-7 16 0q-2 3-4 1q-2 4-5 1q-4 3-7-2z','#5b1f10')+E(27,23,2,2,'#e8892c')+E(5,22,2.500,1.800,'#5a9a3c'));
const fry=plate(P('M4 20q8-10 20-4l5-4-1 8 1 7-5-4q-12 7-20-3z','#d9a045','stroke="#9a6517" stroke-width="1"')+P('M9 17q5-4 10-1q-2 4-4 2q-3 3-6-1z','#fff8d8'));
const sabamiso=plate(P('M4 20q6-9 24-5q-3 10-13 10T4 20z','#8a4a22')+L('M9 19q7-4 15-3M12 22q5-2 9-2','#c98a4a',1.600)+L('M13 13l5 3M17 12l4 3','#f0e2b0',1.200));
const nikujaga=bowl('#c99a55',E(11,13,4.500,3.800,'#f2d283',OL)+E(20,14,4,3.500,'#f2d283',OL)+E(16,11,3,2.500,'#ee7c2b')+L('M7 14q4 3 7 1M19 11q4-1 6 2','#8c3f1f',2)+E(24,15,1.800,1.300,'#5a9a3c'));
const chikuzen=bowl('#a96f35',E(11,13,4.500,3.800,'#ecd6ad',OL)+[[10,12],[12.500,13],[9.500,14]].map(([x,y])=>E(x,y,.9,.8,'#8a6a45')).join('')+E(20,13,4,3,'#ee7c2b')+R(14,9,5,5,1,'#5b3a22')+E(17,16,2,1.400,'#5a9a3c'),'#4f6b5a');
const soup=c=>bowl(c,E(13,14,2,1,'#fff8e0')+L('M18 15l3-1','#5a9a3c',1.500)+L('M11 8q-2-2 0-4M16 8q-2-2 0-4M21 8q-2-2 0-4','#9fb8c6'));
const taco=plate(E(16,19,12,6,'#fffaf0')+L('M6 19q3-5 7-3M20 24q6 0 7-5','#6aa84f',3.500)+P('M9 19q3-8 11-6t4 7q-7 4-15-1z','#9a4d24')+E(13,17,2,1.800,'#e5432f')+E(20,16,2,1.800,'#e5432f')+L('M13 21l3-4M17 21l4-3','#ffd24a',1.500));
const risotto=bowl('#e8714a',[[10,14],[14,16],[18,13],[22,15],[16,12]].map(([x,y])=>E(x,y,1.800,1,'#fbe3c0')).join('')+E(16,15,1.500,1,'#5a9a3c'),'#c9a27a');
const roux=S(P('M3 12h26l-3 15H6z','#f4f7f9',OL)+[[7,13],[17,13],[7,19.500],[17,19.500]].map(([x,y])=>R(x,y,8,5.500,1,'#8a4a1f','stroke="#5e2f10" stroke-width=".8"')).join('')+R(8,3,16,7,1.500,'#f2b632')+T('カレー',16,8.500,4.500));
const ricepack=S(P('M4 14h24l-3 13q-.4 2-2.500 2h-13q-2.100 0-2.500-2z','#fff',OL)+E(16,14,12,4.500,'#fffdf5',OL)+[[10,13],[14,12],[18,14],[22,13],[15,15]].map(([x,y])=>E(x,y,1.600,.9,'#e7dfc8')).join('')+T('ごはん',16,23.500,5.500));
const gyozaskin=S([22,19,16,13].map(y=>E(16,y,12,7,'#fbeec8','stroke="#cfae6a" stroke-width="1"')).join('')+T('皮',16,15.500,7,'#a8833a'));
/* お菓子 */
const manju=S(E(16,26,13,3,'#e4d3b8')+P('M5 24q0-16 11-16t11 16q-11 4-22 0z','#a9673a')+E(13,13,3,1.800,'#c98a5a'));
const baum=S(E(16,16,13.500,13.500,'#a9652c')+E(16,16,11.500,11.500,'#f4cd7a')+E(16,16,8.500,8.500,'none','stroke="#cf9540" stroke-width="1.200"')+E(16,16,4.500,4.500,'#fff','stroke="#a9652c" stroke-width="1.500"'));
const scone=S(P('M16 4l13 22q-13 5-26 0z','#d9a358','stroke="#9a6a2a" stroke-width="1" stroke-linejoin="round"')+[[14,13],[19,17],[11,21],[17,23],[23,23]].map(([x,y])=>E(x,y,1.900,1.600,'#4a2a18')).join(''));
const jelly=cup(P('M8 15h16l-1.800 12q-.2 1-1.200 1h-10q-1 0-1.200-1z','#f79ac0')+E(13,19,1.500,3,'#ffd3e6')+E(16,12,9,2,'#fbc4da'));
const I={can,pork_bara,pork_loin,beef,tori_mune,tori_momo,sausage,wedge,slice,kona,creamcheese,babycheese,margarine,shiitake,shimeji,enoki,hijiki,mozuku,mekabu,wakame,cabbage,moyashi,paprika,takuan,kimchi,beans,satoimo,quail,karaage,nanban,korokke,meatball,hamburg,fry,sabamiso,nikujaga,chikuzen,taco,risotto,roux,ricepack,gyozaskin,manju,baum,scone,jelly,
  pumpkin:soup('#f2a93a'),vegsoup:soup('#cfe0a0'),
  pastasauce:jar('#d6402f',tomato(16,19.500,4.500)),
  soy:bottle('#3a1c10','#c9302c','醤油'),mirin:bottle('#e7a93c','#c9302c','みりん',4),ponzu:bottle('#b07a1c','#3f8a3a','ぽん酢',3.900),oyster:bottle('#2e1a0c','#f2b632','牡蠣'),
  olive:bottle('#9aab2e','#4a5a18','OLIVE',3.600),dressing:bottle('#f3e2b0','#c9302c','ドレ'),sauce:bottle('#7a3a1c','#c9302c','たれ'),
  lemon:S(R(13,3,6,5,1,'#3f8a3a')+P('M16 7q12 6 11 13q-1 10-11 10T5 20q-1-7 11-13z','#ffe03a','stroke="#c9a400" stroke-width="1"')+T('レモン',16,22,5.500)),
  tartar:S(P('M11 2h10v5H11z','#c9302c')+P('M10 7h12l3 19q0 4-9 4t-9-4z','#fff4c4',OL)+T('タルタル',16,19,4.200)+E(13,24,1,1,'#6aa84f')+E(19,23,1,1,'#e8892c')),
  bbq:S(E(16,13,13,5,'#fff',OL)+P('M3 13q1 14 13 14t13-14q-3 6-13 6T3 13z','#d9433a')+E(16,13,10,3.500,'#8a2a14')+T('BBQ',16,24.500,5,'#fff')),
  milk:carton('#3f74b5','牛乳'),soymilk:carton('#5a9a3c','豆乳'),cream:carton('#c9527a','生ク')};
const RULES=[
  [/パスタソース|トマトソース|ミートソース/,'pastasauce'],[/ホールトマト|トマト缶|カットトマト/,'can'],[/缶詰|缶$/,'🥫'],
  [/パスタ|スパゲ|ボロネーゼ|アラビアータ|ペペロンチーノ/,'🍝'],[/タコライス/,'taco'],[/カレールー|カレーの素|シチューの素/,'roux'],[/ハヤシ|カレー/,'🍛'],[/リゾット|グラタン|ドリア/,'risotto'],
  [/かぼちゃ.*(ポタージュ|スープ)|ポタージュ/,'pumpkin'],[/スープ|味噌汁|みそ汁/,'vegsoup'],
  [/チキン南蛮(?!.*(たれ|タレ|ソース))/,'nanban'],[/白身魚|魚.*フライ|アジフライ/,'fry'],
  [/オリーブ/,'olive'],[/ポッカ|レモン(汁|果汁)/,'lemon'],[/タルタル|マヨ/,'tartar'],[/bbq|バーベキュー/i,'bbq'],[/ドレッシング/,'dressing'],[/オイスター/,'oyster'],[/しょうゆ|醤油/,'soy'],[/みりん|料理酒/,'mirin'],[/ぽん|ポン酢/,'ponzu'],[/ソース|たれ|タレ|つゆ|酢$|油$|オイル|だし|ケチャップ/,'sauce'],
  [/味噌煮|みそ煮/,'sabamiso'],[/肉じゃが/,'nikujaga'],[/筑前煮|煮物|おでん/,'chikuzen'],[/からあげ|唐揚|フライドチキン/,'karaage'],[/コロッケ/,'korokke'],[/ミートボール|つくね/,'meatball'],[/ハンバーグ/,'hamburg'],[/ピザ/,'🍕'],[/フライドポテト/,'🍟'],
  [/餃子の皮|ワンタンの皮/,'gyozaskin'],[/餃子|ぎょうざ|焼売|しゅうまい/,'🥟'],
  [/バウム|ばむころ/,'baum'],[/スコーン/,'scone'],[/クッキー|ビスケット/,'🍪'],[/サクッチ|ケーキ|タルト/,'🍰'],[/まんじゅう|饅頭/,'manju'],[/団子|だんご/,'🍡'],[/ゼリー/,'jelly'],[/プリン/,'🍮'],[/チョコ/,'🍫'],[/アイス/,'🍨'],
  [/クリームチーズ/,'creamcheese'],[/スライスチーズ/,'slice'],[/パルメザン|粉チーズ/,'kona'],[/ベビーチーズ|６P|6P/,'babycheese'],[/チーズ/,'wedge'],
  [/ネオソフト|マーガリン/,'margarine'],[/バター/,'🧈'],[/豆乳/,'soymilk'],[/生クリーム|ホイップ/,'cream'],[/牛乳|ミルク/,'milk'],[/ヨーグルト/,'svg:yogurt'],[/うずら/,'quail'],[/たまご|卵|玉子/,'🥚'],
  [/(ひき肉|挽肉|挽き肉|ミンチ)|あいびき/,'mince'],[/鶏もも|とりもも|もも肉/,'tori_momo'],[/鶏|とり肉/,'tori_mune'],[/豚バラ|ばら肉/,'pork_bara'],[/豚/,'pork_loin'],[/牛/,'beef'],[/ウィンナー|ウインナー|ソーセージ/,'sausage'],[/ハム/,'svg:ham'],[/ベーコン/,'🥓'],[/鮭|さけ|さば|サバ|ぶり|まぐろ|いわし/,'🐟'],
  [/ひじき/,'hijiki'],[/もずく/,'mozuku'],[/めかぶ/,'mekabu'],[/わかめ|昆布/,'wakame'],[/しいたけ|椎茸/,'shiitake'],[/えのき/,'enoki'],[/しめじ|まいたけ|きのこ|なめこ|エリンギ|マッシュルーム/,'shimeji'],
  [/たくあん|沢庵/,'takuan'],[/キムチ/,'kimchi'],[/里芋|さといも/,'satoimo'],[/さつまいも|さつま芋/,'🍠'],[/じゃがいも|じゃが芋|男爵/,'🥔'],
  [/にんにく/,'🧄'],[/玉ねぎ|たまねぎ|玉葱/,'🧅'],[/長ねぎ|青ねぎ|ねぎ$/,'svg:negi'],[/パプリカ/,'paprika'],[/ピーマン/,'🫑'],[/トマト/,'🍅'],[/ブロッコリー/,'🥦'],[/きゅうり/,'🥒'],[/なす$|茄子/,'🍆'],[/にんじん|人参/,'🥕'],
  [/キャベツ|レタス/,'cabbage'],[/ほうれん草|小松菜/,'🥬'],[/白菜|はくさい/,'svg:hakusai'],[/大根|だいこん/,'svg:daikon'],[/もやし|豆苗/,'moyashi'],[/サラダ/,'🥗'],
  [/納豆/,'svg:natto'],[/豆腐|とうふ/,'svg:tofu'],[/油揚げ|厚揚げ/,'svg:aburaage'],[/大豆|豆水煮|ビーンズ/,'beans'],[/こんにゃく|しらたき/,'svg:konnyaku'],
  [/ばなな|バナナ/,'🍌'],[/りんご|林檎/,'🍎'],[/みかん|蜜柑/,'🍊'],[/いちご|苺/,'🍓'],
  [/パン$|食パン/,'🍞'],[/ごはん|ご飯|^米$/,'ricepack'],[/うどん|そば$|ラーメン|麺/,'🍜'],[/お茶|茶$|コーヒー|ジュース/,'🥤']];
window.MochiFoodIcon=name=>{
  const n=String(name||'').replace(/\s*[-|｜]\s*(Google\s*検索|商品紹介|無印良品|冷凍食品).*$/i,'');
  const hit=RULES.find(x=>x[0].test(n));
  if(!hit)return '';
  let k=hit[1], svg=I[k];
  if(k==='mince')svg=/あいびき|合い/.test(n)?mince('合','#8a4a3a'):/鶏|とり/.test(n)?mince('鶏','#c2701c'):/豚/.test(n)?mince('豚','#c4566a'):/牛/.test(n)?mince('牛','#9c2f2f'):mince('肉','#8a4a3a');
  if(svg)return `<span class="ticon svgi" aria-hidden="true">${svg}</span>`;
  return window.MochiIco?window.MochiIco(k):'';
};
})();
