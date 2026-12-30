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
/* 約束: 点々・穴・粒・小さい形の集まりは描かない(苦手な人がいる)。つるっとした大きい形と文字だけにする */
const pack=(t,c)=>S(P('M7 5h18l1.500 23q0 2-2 2h-17q-2 0-2-2z','#fff',OL)+R(7,3,18,4,1,c)+R(8,12,16,11,2,c)+T(t,16,20,t.length>2?4.600:6,'#fff'));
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
const mince=(t,c)=>slab(t,c,E(16,24,14,4.500,'#dfe6ea')+P('M4 23q1-13 12-14t12 14q-12 4-24 0z','#e47f86')+L('M9 18q4-5 10-4','#f4b9bd',2.200));
const sausage=S(L('M5 20q4-13 17-12','#c4552f',7.500)+L('M10 27q13 2 18-10','#d96a3c',7.500)+L('M7 17q3-6 9-7M15 25q6 0 9-5','#f6a57c',1.200));
/* 乳製品 */
const wedge=S(P('M3 13l17-8 9 8z','#ffe58f',OL)+R(3,13,26,13,1,'#f8c93c',OL)+L('M6 17h12','#fde08a',2));
const slice=S(R(8,4,21,19,2,'#f3bd2f')+R(5.500,7,21,19,2,'#f8cd48')+R(3,10,21,19,2,'#ffdf6e',OL));
const kona=S(R(10,3,12,6,2,'#3f8a5a')+R(8,9,16,21,3,'#fbf3d8',OL)+R(8,15,16,9,0,'#3f8a5a')+T('粉',16,22,7,'#fff'));
const creamcheese=S(P('M3 13l7-6h19l-6 6z','#eef1f3',OL)+R(3,13,20,13,1,'#fff',OL)+P('M23 13l6-6v13l-6 6z','#dbe2e6',OL)+R(3,17,20,5,0,'#3f74b5')+T('Cream',13,21.200,4.500,'#fff'));
const babycheese=S(R(6,8,20,18,3,'#d9dfe3',OL)+R(6,13,20,8,0,'#e2533f'));
const margarine=S(P('M4 12h24l-3 16q-.3 2-2 2H9q-1.700 0-2-2z','#ffd94f',OL)+E(16,12,13,4,'#fff6c9',OL)+L('M9 12q4-3 8 0t7 0','#e8c63d',1.500)+R(10,18,12,7,1,'#fff')+T('ソフト',16,23,4));
/* きのこ・海藻 */
const shiitake=S(R(12,15,8,13,3,'#ecd9bd',OL)+P('M3 17q0-13 13-13t13 13q-13 5-26 0z','#7d4f30')+L('M16 7v7M12.500 8.500l7 4M19.500 8.500l-7 4','#e8d3b4',1.600));
const shimeji=S(R(12.500,15,7,14,3,'#f0e6d2',OL)+P('M6 17q0-11 10-11t10 11q-10 4-20 0z','#b5895c'));
const enoki=pack('えのき','#b89a54');
const hijiki=pack('ひじき','#2f2b28');
const mozuku=pack('もずく','#8a6a2b');
const mekabu=pack('めかぶ','#5c8f3e');
const wakame=S(P('M15 30q-9-6-5-12q-5-5 1-9q-1-6 6-7q5 4 3 8q6 3 1 9q4 6-3 11z','#2f6b47')+L('M15 29q3-12 2-24','#8fc09a',1.500));
/* 野菜・漬物・豆 */
const cabbage=S(E(16,17,13,12,'#9ccc65',OL)+P('M4 17q2 11 12 11t12-11q-6 8-12 6t-12-6z','#7cb342')+L('M16 27q-1-10 0-20M16 17q-4-5-9-5M16 20q5-4 9-9','#e8f5d5',1.300));
const moyashi=pack('もやし','#c9a420');
const paprika=S(P('M16 9q-13-4-12 9q1 12 7 11q5-2 10 0q6 1 7-11q1-13-12-9z','#e8442f')+L('M16 10q-2 8 0 17','#b92d1d')+L('M16 9q0-4 4-6','#3f8a3a',3));
const takuan=S(E(12,19,9,8,'#f7d23e','stroke="#c99a12" stroke-width="1.200"')+E(21,14,8,7,'#ffe06a','stroke="#c99a12" stroke-width="1.200"'));
const kimchi=cup(P('M7 14l5-5 4 4 5-5 4 7-4 5H10z','#e2452b')+L('M10 14l4 3M17 12l3 5M22 14l-2 4','#ffd9a8',1.500),'#fff');
const beans=pack('大豆','#b08a45');
const satoimo=S(E(16,17,9,11.500,'#9a6f4c')+L('M12 12q1-3 4-4','#c49a75',2.200));
const quail=S(E(16,18,9.500,11.500,'#e9d9b8',OL)+L('M11 15q1-4 4-5','#fbf3df',2.200)+tag('う','#8a6a3a'));
/* 料理 */
const lumps=(pts,f,c)=>pts.map(([x,y])=>P(`M${x-6} ${y}q-1-5 4-5q3-3 6 1q4 1 2 5q0 4-5 4q-6 1-7-5z`,f,`stroke="${c}" stroke-width="1"`)).join('');
const karaage=plate(lumps([[11,20],[21,18]],'#c98228','#8f5412'));
const nanban=plate(E(16,19,12,6,'#c98228')+P('M9 17q3-6 9-4t6 6q-5 3-15-2z','#fff8d8'));
const korokke=plate(E(11,20,8,5.500,'#d79a3c','stroke="#9a6517" stroke-width="1"')+E(21,17,8,5.500,'#e0a646','stroke="#9a6517" stroke-width="1"'));
const meatball=plate(E(11,18,6.500,6.500,'#8c3f1f')+E(22,19,6,6,'#8c3f1f'));
const hamburg=plate(E(16,19,11,6.500,'#7c4522')+P('M8 17q8-7 16 0q-2 3-4 1q-2 4-5 1q-4 3-7-2z','#5b1f10')+E(27,23,2,2,'#e8892c')+E(5,22,2.500,1.800,'#5a9a3c'));
const fry=plate(P('M4 20q8-10 20-4l5-4-1 8 1 7-5-4q-12 7-20-3z','#d9a045','stroke="#9a6517" stroke-width="1"')+P('M9 17q5-4 10-1q-2 4-4 2q-3 3-6-1z','#fff8d8'));
const sabamiso=plate(P('M4 20q6-9 24-5q-3 10-13 10T4 20z','#8a4a22')+L('M9 19q7-4 15-3M12 22q5-2 9-2','#c98a4a',1.600)+L('M13 13l5 3M17 12l4 3','#f0e2b0',1.200));
const nikujaga=bowl('#c99a55',E(11,13,4.500,3.800,'#f2d283',OL)+E(20,13,4.500,3.500,'#ee7c2b'));
const chikuzen=bowl('#a96f35',E(11,13,4.500,3.800,'#ecd6ad',OL)+E(20,13,4.500,3.500,'#ee7c2b'),'#4f6b5a');
const soup=c=>bowl(c,E(13,14,2,1,'#fff8e0')+L('M18 15l3-1','#5a9a3c',1.500)+L('M11 8q-2-2 0-4M16 8q-2-2 0-4M21 8q-2-2 0-4','#9fb8c6'));
const taco=plate(E(16,19,12,6,'#fffaf0')+L('M6 19q3-5 7-3M20 24q6 0 7-5','#6aa84f',3.500)+P('M9 19q3-8 11-6t4 7q-7 4-15-1z','#9a4d24')+E(13,17,2,1.800,'#e5432f')+E(20,16,2,1.800,'#e5432f')+L('M13 21l3-4M17 21l4-3','#ffd24a',1.500));
const risotto=bowl('#e8714a',L('M9 15q5-4 10-1','#f5a284',2.200),'#c9a27a');
const roux=S(P('M3 12h26l-3 15H6z','#f4f7f9',OL)+R(7,15,18,9,2,'#8a4a1f')+R(8,3,16,7,1.500,'#f2b632')+T('カレー',16,8.500,4.500));
const ricepack=S(P('M4 14h24l-3 13q-.4 2-2.500 2h-13q-2.100 0-2.500-2z','#fff',OL)+E(16,14,12,4.500,'#fffdf5',OL)+T('ごはん',16,23.500,5.500));
const gyozaskin=S(E(16,19,13,9,'#e8d19a')+E(16,16,13,9,'#fbeec8','stroke="#cfae6a" stroke-width="1"')+T('皮',16,18.500,7,'#a8833a'));
/* お菓子 */
const manju=S(E(16,26,13,3,'#e4d3b8')+P('M5 24q0-16 11-16t11 16q-11 4-22 0z','#a9673a')+E(13,13,3,1.800,'#c98a5a'));
const baum=S(E(16,16,13.500,13.500,'#a9652c')+E(16,16,11,11,'#f4cd7a')+E(16,16,4.500,4.500,'#fff'));
const scone=S(P('M16 4l13 22q-13 5-26 0z','#d9a358','stroke="#9a6a2a" stroke-width="1" stroke-linejoin="round"')+L('M14 11l-6 11','#eec382',2.200));
const jelly=cup(P('M8 15h16l-1.800 12q-.2 1-1.200 1h-10q-1 0-1.200-1z','#f79ac0')+E(13,19,1.500,3,'#ffd3e6')+E(16,12,9,2,'#fbc4da'));
const I={can,pork_bara,pork_loin,beef,tori_mune,tori_momo,sausage,wedge,slice,kona,creamcheese,babycheese,margarine,shiitake,shimeji,enoki,hijiki,mozuku,mekabu,wakame,cabbage,moyashi,paprika,takuan,kimchi,beans,satoimo,quail,karaage,nanban,korokke,meatball,hamburg,fry,sabamiso,nikujaga,chikuzen,taco,risotto,roux,ricepack,gyozaskin,manju,baum,scone,jelly,
  grain:pack('雑穀','#a0703a'),flour:pack('粉','#8a9aa6'),furikake:pack('ふりかけ','#c9901a'),nori:S(R(7,5,18,22,2,'#26382c')+L('M11 10h6','#5f7a66',2.200)),mochi:S(E(16,21,13,8,'#fffdf5',OL)+E(16,14,8,6,'#fffdf5',OL)),
  pumpkin:soup('#f2a93a'),vegsoup:soup('#cfe0a0'),
  pastasauce:jar('#d6402f',tomato(16,19.500,4.500)),
  soy:bottle('#3a1c10','#c9302c','醤油'),mirin:bottle('#e7a93c','#c9302c','みりん',4),ponzu:bottle('#b07a1c','#3f8a3a','ぽん酢',3.900),oyster:bottle('#2e1a0c','#f2b632','牡蠣'),
  olive:bottle('#9aab2e','#4a5a18','OLIVE',3.600),dressing:bottle('#f3e2b0','#c9302c','ドレ'),sauce:bottle('#7a3a1c','#c9302c','たれ'),vinegar:bottle('#f0d98a','#3f74b5','酢'),tuna:S(E(16,11,11,4,'#cfd6da',OL)+R(5,11,22,12,0,'#3f74b5')+E(16,23,11,3.500,'#b9c2c7')+T('ツナ',16,20,7,'#fff')),bakingp:pack('BP','#c9302c'),sakucchi:pack('焼菓子','#a5672f'),
  lemon:S(R(13,3,6,5,1,'#3f8a3a')+P('M16 7q12 6 11 13q-1 10-11 10T5 20q-1-7 11-13z','#ffe03a','stroke="#c9a400" stroke-width="1"')+T('レモン',16,22,5.500)),
  tartar:S(P('M11 2h10v5H11z','#c9302c')+P('M10 7h12l3 19q0 4-9 4t-9-4z','#fff4c4',OL)+T('タルタル',16,19,4.200)),
  bbq:S(E(16,13,13,5,'#fff',OL)+P('M3 13q1 14 13 14t13-14q-3 6-13 6T3 13z','#d9433a')+E(16,13,10,3.500,'#8a2a14')+T('BBQ',16,24.500,5,'#fff')),
  milk:carton('#3f74b5','牛乳'),soymilk:carton('#5a9a3c','豆乳'),cream:carton('#c9527a','生ク')};
const bowlrice=top=>bowl('#fffdf5',top,'#5f93b5');
const smooth={
  '🧀':wedge,
  '🥦':S(R(13,17,6,12,2.500,'#a5c96a')+P('M4 16q0-12 12-12t12 12q-2 5-12 5T4 16z','#4f8f3a')+L('M9 11q3-4 8-4','#86bb6a',2.200)),
  '🍓':S(P('M16 30Q4 21 5 13q2-6 11-4q9-2 11 4q1 8-11 17z','#e8394a')+P('M9 9l7 2 7-2-4-1 1-4-4 3-4-3 1 4z','#4a9a3a')+L('M9 14q1-2 4-2','#f7919a',2)),
  '🍚':bowlrice(P('M6 14q2-8 10-8t10 8q-10 4-20 0z','#fffdf5',OL)),
  '🍙':S(P('M16 4q4 0 12 18q2 7-5 7H9q-7 0-5-7Q12 4 16 4z','#fffdf5',OL)+R(11,20,10,9,1,'#2f4034')),
  '🍛':plate(E(11,19,9,6,'#fffaf0',OL)+P('M15 14q14-1 14 7q-8 7-17 3q4-4 3-10z','#c9861f')),
  '🌽':S(P('M16 3q8 6 6 22q-6 4-12 0q-2-16 6-22z','#ffd93b')+P('M6 14q2 12 10 16q-12 1-10-16zM26 14q-2 12-10 16q12 1 10-16z','#7cb342')),
  '🍪':S(E(16,16,12.500,12.500,'#d9a358','stroke="#9a6a2a" stroke-width="1"')+L('M10 12q2-3 6-3','#eec382',2.200)),
  '🍣':plate(R(7,17,18,7,3.500,'#fffdf5',OL)+P('M5 17q11-10 22 0q-2 3-11 2t-11-2z','#f08a5d')),
  '🍕':S(P('M5 8q11-6 22 0L16 30z','#f8c93c')+L('M5 8q11-6 22 0','#c98a3a',3.500)),
  '🥒':S(L('M7 25q14-2 19-18','#4f8f3a',7.500)+L('M9 22q9-3 13-11','#8fc06a',1.800)),
  '🍔':S(P('M4 13q1-9 12-9t12 9z','#d9973f')+R(3,14,26,3,1.500,'#7cb342')+R(4,18,24,5,2,'#7c4522')+P('M4 24h24q0 5-5 5H9q-5 0-5-5z','#d9973f')),
  '🥔':S(E(16,17,12.500,10,'#d3a96a','transform="rotate(-20 16 17)"')+L('M9 15q2-4 7-5','#ead0a0',2.200)),
  '🍊':S(E(16,18,12,11,'#f59a23')+P('M16 7q4-4 8-2q-3 5-8 2z','#4a9a3a')+L('M9 15q1-3 4-4','#fbc57a',2.200)),
  '🍋':S(P('M3 17q3-10 13-10t13 10q-3 10-13 10T3 17z','#ffe03a')+L('M9 14q2-3 6-3','#fff3a6',2.200)),
  '🍐':S(P('M16 5q5 0 5 9q6 3 5 9q-2 7-10 7t-10-7q-1-6 5-9q0-9 5-9z','#c6d65a')+L('M16 6V2','#6d4a30',2)),
  '🍇':pack('ぶどう','#7a4a9a'),'🫐':pack('ベリー','#3f4f8a'),'🥝':pack('キウイ','#6a8f2a'),'🍉':pack('すいか','#3f8a5a'),'🍈':pack('メロン','#6fa35a'),'🍍':pack('パイン','#c9901a'),
  '🌾':pack('米','#b08a45'),'🫛':pack('豆','#4f8f3a'),'🐙':pack('たこ','#c4566a'),'🦑':pack('いか','#8a6a8a'),'🦪':pack('かき','#6f8290'),'🥗':pack('サラダ','#5a9a3c'),'🥘':pack('おかず','#b5652a'),
  '🍄':shimeji,'🍿':pack('菓子','#c9302c'),'🫧':pack('洗剤','#3f74b5'),'🧽':S(R(4,9,24,15,4,'#ffd94f')+R(4,20,24,6,2,'#5a9a3c')),'🧂':S(P('M10 10h12l2 18q0 2-2 2H10q-2 0-2-2z','#fff',OL)+R(10,4,12,6,2,'#3f74b5')+T('塩',16,23,8)),
  'svg:konnyaku':S(R(5,9,22,15,3,'#8f8b86')+L('M9 13h8','#b7b3ad',2.200)),
  'svg:natto':pack('納豆','#b08a45'),'svg:cereal':pack('シリアル','#c9861f'),'svg:consomme':pack('コンソメ','#c9861f'),'svg:pepper':pack('こしょう','#5a5550'),'svg:sponge':pack('パフ','#c9788a'),
  '🥣':bowl('#fbe3b0',L('M11 14q4-3 9-1','#fff3d6',2.200)),'🍱':pack('弁当','#b5452f'),
  'svg:packrice':pack('ごはん','#8a9aa6'),
  'svg:aburaage':S(R(4,9,24,15,4,'#e0a646','stroke="#9a6517" stroke-width="1"')+L('M8 14q5-3 11-2','#f4cd7a',2.200)),
  'svg:eyeshadow':S(R(3,8,26,17,3,'#3a2e33')+R(6,11,9,11,1.500,'#e8b9a6')+R(17,11,9,11,1.500,'#a8705a'))};
const dish=(b,c='#fff')=>S(P('M2 19h28q-2 10-14 10T2 19z',c,'stroke="#8fb3c7" stroke-width="1"')+E(16,19,14,3.500,c,'stroke="#8fb3c7" stroke-width="1"')+b);
const leaf=(d,c)=>P(d,c,'stroke="#3f6b35" stroke-width=".8"');
Object.assign(I,{
  enoki:S([[10,8],[16,4],[22,8]].map(([x,y])=>L(`M16 27Q${x} 20 ${x} ${y+2}`,'#d9c38a',4.500)+L(`M16 27Q${x} 20 ${x} ${y+2}`,'#fff6dc',2.800)+E(x,y+1,3.800,3,'#f1dc9f',OL)).join('')+R(10,23,12,6,3,'#b89a54')),
  hijiki:dish(L('M7 18q5-9 11-5M10 19q8-3 14-9M14 19q2-8 11-5','#26221f',3.200)),
  mozuku:cup(L('M9 16q4-5 7 0t7 0M10 21q4 4 6 0t6 0','#8a5f22',2.800),'#eaf6fc'),
  mekabu:dish(P('M5 19q-1-7 6-6q2-6 8-3q7-2 7 4q4 3 1 5z','#4f8a35')+L('M9 17q4-5 7-1t8-2','#a9cf7a',2)),
  moyashi:S([[8,8],[17,5],[26,9]].map(([x,y])=>L(`M${x-4} 28q9-7 ${4} ${y-26}`,'#bdb392',5)+L(`M${x-4} 28q9-7 ${4} ${y-26}`,'#fffdf2',3.400)+E(x,y,3.200,2.500,'#f2cf4a')).join('')),
  beans:S(E(11,13,7.500,6,'#efd59a','stroke="#b08a45" stroke-width="1" transform="rotate(-25 11 13)"')+E(20,21,8,6.500,'#efd59a','stroke="#b08a45" stroke-width="1" transform="rotate(20 20 21)"')+L('M8 11q2-2 4-2M17 19q2-2 4-1','#fdf0c8',1.800)),
  grain:dish(P('M5 19q1-11 11-11t11 11z','#b98aa6')+L('M10 14q3-4 8-3','#d9b3c9',2.200)+L('M25 8V3M25 5q-3-1-3-3M25 5q3-1 3-3','#c99a2e',1.600),'#5f93b5'),
  furikake:dish(P('M5 19q1-10 11-10t11 10z','#fffdf5',OL)+P('M10 12q6-6 12 0q-6 4-12 0z','#f08a7a'),'#5f93b5')});
Object.assign(smooth,{
  'svg:natto':S(P('M3 13h26l-3 15H6z','#fff',OL)+P('M7 16q9-8 18 0q-2 8-9 8t-9-8z','#b9813f')+L('M13 14Q18 6 25 3M18 15q4-6 10-8','#e9d3a8',1.200)+L('M20 2l9 5M22 1l9 3','#7a4a2a',1.400)),
  '🥗':S(leaf('M5 17q-3-9 7-8q4-6 9-1q9-2 7 9z','#8bc34a')+E(21,13,4.500,4,'#e5432f')+P('M3 16h26q-2 13-13 13T3 16z','#e8f1f6','stroke="#8fb3c7" stroke-width="1"')),
  'svg:cereal':bowl('#fffdf5',P('M8 14l5-3 3 4-5 2z','#e8a23a')+P('M15 12l6-1 1 4-5 1z','#d98a22')+P('M20 16l4-3 2 3-3 2z','#e8a23a'),'#e8714a'),
  'svg:consomme':S(P('M4 14l6-4h9l-5 4z','#ffe08a',OL)+R(4,14,10,12,1,'#f2b632',OL)+P('M14 14l5-4v12l-5 4z','#c9861f',OL)+R(19,17,10,10,1,'#f2b632',OL)+P('M19 17l3-3h9l-2 3z','#ffe08a',OL)),
  'svg:pepper':S(R(12,3,8,5,2,'#4a4440')+P('M10 9h12l-2 7 3 13H9l3-13z','#a5744a',OL)+L('M10 16h12','#6d4a30',2)),
  '🍱':S(R(2,7,28,20,3,'#7a2f25')+R(5,10,11,14,1.500,'#fffdf5')+R(18,10,9,6,1,'#f2b632')+R(18,18,9,6,1,'#6aa84f')+E(10.500,17,2.500,2.500,'#d9433a')),
  '🌾':S(P('M8 8h16q6 10 3 21H5Q2 18 8 8z','#e9d7ae',OL)+P('M11 3h10l-2 5h-6z','#d6bd84',OL)+T('米',16,23,11,'#7a5a2a'))});
Object.assign(I,{
  harusame:dish(L('M6 18q5-10 10-3t10-3M7 19q6-6 11-1t9-3','#cfdfe8',2.600)),
  kiriboshi:dish(L('M6 18l9-8M11 19l11-9M18 19l8-6','#e8cf8f',3.200)),
  koya:S(P('M4 12l5-5h19l-5 5z','#f6e6bd',OL)+R(4,12,19,15,2,'#efd9a2',OL)+P('M23 12l5-5v15l-5 5z','#d9bd7c',OL)),
  fu:S(E(16,16,13,12,'#d99a4a')+E(16,16,9.500,8.500,'#fbe9bd')+L('M12 16q4-6 8 0q-2 4-5 1','#d99a4a',1.600)),
  nuts:S(P('M11 4q9 8 6 17t-11 5q-5-9 5-22z','#b97a42',OL)+P('M23 12q8 7 4 14t-10 2q-2-9 6-16z','#c98a4e',OL))});
/* 野菜と果物(点々・穴・種は描かない) */
Object.assign(I,{
  okra:S([[0,0],[9,3]].map(([x,y])=>P(`M${9+x} ${7+y}q6-2 8 1q0 9-9 21q-4-10 1-22z`,'#6fae45','stroke="#3f7a2a" stroke-width="1"')+L(`M${13+x} ${10+y}q0 7-4 14`,'#a9d481',1.3)+R(10+x,3+y,5,5,2,'#3f7a2a')).join('')),
  gobo:S(L('M5 27Q16 20 27 4','#8a6440',5)+L('M9 29Q21 22 29 10','#a57c52',4)+L('M9 23q7-6 11-12','#c9a57c',1.2)),
  renkon:S(E(10,21,8,6,'#e9d3ae','stroke="#a9875a" stroke-width="1" transform="rotate(-30 10 21)"')+E(22,12,9,6.500,'#f1ddb9','stroke="#a9875a" stroke-width="1" transform="rotate(-30 22 12)"')+L('M15 16l2 2','#a9875a',3)),
  kabocha:S(E(16,19,13.500,10,'#3f6b35','stroke="#2c4d25" stroke-width="1"')+L('M16 10q-7 9 0 18M16 10q7 9 0 18','#7fa463',1.500)+L('M16 10q0-4 4-6','#8a6440',3)),
  asupara:S([[9,6],[16,3],[23,7]].map(([x,y])=>L(`M${x} 29V${y+5}`,'#7cb342',4)+P(`M${x-3} ${y+7}q0-5 3-7q3 2 3 7z`,'#558b2f')).join('')+R(5,19,22,4,2,'#8e5a9a')),
  celery:S([[11,-3],[16,0],[21,3]].map(([x,d])=>L(`M16 29Q${x} 20 ${x+d} 11`,'#b7d98a',4.500)+E(x+d,8,4.500,4,'#6aa84f')).join('')),
  kaki:S(E(16,18,12.500,11,'#f28c28')+P('M9 8q4-3 7 0q3-3 7 0q-3 5-7 3q-4 2-7-3z','#5a7a2a')+L('M9 15q1-3 4-4','#fbc57a',2.200))});
const wrap=svg=>`<span class="ticon svgi" aria-hidden="true">${svg}</span>`;
window.MochiSmooth=ref=>{
  const r=String(ref||'');
  if(r.startsWith('mince:')){const a=r.slice(6);return wrap(a.includes('🐔')?mince('鶏','#c2701c'):a.includes('🐮')&&a.includes('🐷')?mince('合','#8a4a3a'):a.includes('🐷')?mince('豚','#c4566a'):a.includes('🐮')?mince('牛','#9c2f2f'):mince('肉','#8a4a3a'))}
  const k=r.split('|')[0].replace(/\uFE0F/g,'');
  return smooth[k]?wrap(smooth[k]):'';
};
const RULES=[
  [/シーチキン|ツナ/,'tuna'],[/ベーキング/,'bakingp'],[/^お?酢$/,'vinegar'],[/サクッチ/,'sakucchi'],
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
  [/オクラ|おくら/,'okra'],[/ごぼう|ゴボウ|牛蒡/,'gobo'],[/れんこん|レンコン|蓮根/,'renkon'],[/かぼちゃ|カボチャ|南瓜/,'kabocha'],[/アスパラ/,'asupara'],[/セロリ/,'celery'],[/^柿$/,'kaki'],
  [/ズッキーニ|ゴーヤ/,'🥒'],[/水菜|チンゲン|ニラ$|^にら$|カット野菜/,'🥬'],[/枝豆|いんげん|インゲン/,'🫛'],[/とうもろこし|コーン$/,'🌽'],[/かぶ$|蕪/,'svg:daikon'],[/長芋|山芋/,'🥔'],
  [/キャベツ|レタス/,'cabbage'],[/ほうれん草|小松菜/,'🥬'],[/白菜|はくさい/,'svg:hakusai'],[/大根|だいこん/,'svg:daikon'],[/もやし|豆苗/,'moyashi'],[/サラダ/,'🥗'],
  [/納豆/,'svg:natto'],[/豆腐|とうふ/,'svg:tofu'],[/油揚げ|厚揚げ/,'svg:aburaage'],[/大豆|豆水煮|ビーンズ/,'beans'],[/こんにゃく|しらたき/,'svg:konnyaku'],
  [/ばなな|バナナ/,'🍌'],[/りんご|林檎/,'🍎'],[/みかん|蜜柑/,'🍊'],[/いちご|苺/,'🍓'],
  [/春雨|はるさめ|マロニー/,'harusame'],[/切り?干し?大根/,'kiriboshi'],[/高野豆腐/,'koya'],[/お?麩$/,'fu'],[/ナッツ|アーモンド/,'nuts'],
  [/こしょう|胡椒|ペッパー$/,'svg:pepper'],[/弁当/,'🍱'],[/^米$|^お米$/,'🌾'],
  [/十穀|雑穀|五穀|穀米|玄米$|白米|無洗米|もち麦|押し麦/,'grain'],[/味噌|みそ/,'svg:miso'],[/砂糖|てんさい糖|きび糖/,'svg:sugar'],[/塩$|^塩/,'🧂'],
  [/小麦粉|薄力粉|強力粉/,'flour'],[/片栗粉/,'svg:katakuri'],[/パン粉/,'svg:panko'],[/コンソメ/,'svg:consomme'],[/鶏ガラ|がらスープ/,'svg:torigara'],[/めんつゆ/,'svg:mentsuyu'],[/ジャム/,'svg:jam'],[/はちみつ|蜂蜜|ハチミツ/,'🍯'],[/わさび/,'svg:wasabi'],[/からし|マスタード/,'svg:karashi'],
  [/シリアル|グラノーラ|オートミール/,'svg:cereal'],[/ホットケーキ|パンケーキ/,'🥞'],[/海苔|のり$/,'nori'],[/ふりかけ/,'furikake'],[/もち$|餅/,'mochi'],[/えび|エビ|海老/,'🦐'],
  [/パン$|食パン/,'🍞'],[/ごはん|ご飯|^米$/,'ricepack'],[/うどん|そば$|ラーメン|麺/,'🍜'],[/お茶|茶$|コーヒー|ジュース/,'🥤']];
window.MochiFoodIcon=(name,onlyKnown)=>{
  const n=String(name||'').replace(/\s*[-|｜]\s*(Google\s*検索|商品紹介|無印良品|冷凍食品).*$/i,'');
  const hit=RULES.find(x=>x[0].test(n));
  if(!hit){ /* 絵が決まらない物は、名前の頭を書いた袋にする */
    if(onlyKnown)return '';
    const t=[...n.replace(/無印良品|冷凍|レトルト|[\s<>&"'「」【】()（）]/g,'')].slice(0,3).join('');
    return t?wrap(pack(t,'#5f93b5')):'';
  }
  let k=hit[1], svg=I[k];
  if(window.MochiSmooth(k))return window.MochiSmooth(k);
  if(k==='mince')svg=/あいびき|合い/.test(n)?mince('合','#8a4a3a'):/鶏|とり/.test(n)?mince('鶏','#c2701c'):/豚/.test(n)?mince('豚','#c4566a'):/牛/.test(n)?mince('牛','#9c2f2f'):mince('肉','#8a4a3a');
  if(svg)return `<span class="ticon svgi" aria-hidden="true">${svg}</span>`;
  return window.MochiIco?window.MochiIco(k):'';
};
})();
