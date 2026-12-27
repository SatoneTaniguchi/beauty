/* Claude の中で使っていた Notion 接続を、中継サーバー(worker.js)への通信に置き換える */
(function(){
  const API='https://mochimono-api.fituni19taniguchi.workers.dev/', KEY='mochimono-token';
  const get=()=>{try{return localStorage.getItem(KEY)||''}catch(e){return''}};
  const set=v=>{try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch(e){}};
  async function post(tool,input){
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','x-app-token':encodeURIComponent(get())},body:JSON.stringify({tool,input})});
    if(r.status===401){set('');throw {code:'needs_reauth'}} // 次に開いたとき、もう一度聞く
    if(!r.ok){ // サーバーが返した理由も画面に出せるようにする
      let why='';try{why=(await r.json()).error||''}catch(e){}
      throw {code:'error',message:'サーバー '+r.status+' '+tool+(why?' '+why:'')};
    }
    return r.json();
  }
  const mcp={async callTool(server,tool,input){
    const key=tool==='notion-create-pages'?'pages':tool==='notion-delete-pages'?'page_ids':null;
    if(!key)return {payload:await post(tool,input)};
    let pages=[]; // サーバーの上限に合わせて15件ずつ送る
    for(let i=0;i<input[key].length;i+=15){const res=await post(tool,Object.assign({},input,{[key]:input[key].slice(i,i+15)}));pages=pages.concat(res.pages||[])}
    return {payload:{pages}};
  }};
  window.claude={async use(name){
    if(name!=='mcp')return null;
    /* 起動中に入力ダイアログを出すと、ホーム画面のアプリが白いまま止まることがあるので出さない */
    return get()?mcp:null;
  }};
})();
