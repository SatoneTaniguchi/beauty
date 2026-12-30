/* mochimono-api : 持ち物アプリと Notion の中継(Cloudflare Worker)
   Secret を2つ登録する(コードには書かない)
     NOTION_SECRET … Notion インテグレーションのシークレット(「持ち物チェック」ページと「want to ＆ property list」に接続する)
     APP_TOKEN     … 合言葉(長めの文字列)。未登録のあいだは何も受け付けない
     YAHOO_APPID   … (任意) Yahoo!デベロッパーの Client ID。画像検索に使う
     INBOX_KEY     … 注文メールの取り込み窓口(/inbox)の鍵。gmail-import.gs と同じ値。未登録のあいだ窓口は閉じている
     MUSE_KEY      … (任意) Muse が読むための窓口(/muse)の鍵。読むだけ。未登録のあいだ窓口は閉じている */
const ORIGIN = 'https://satonetaniguchi.github.io';
const SOURCES = [ // 「持ち物チェック」の10個の表だけを扱う
  '43d61552-809a-8195-b410-000ba51c89bb', '43d61552-809a-8169-839e-000bef9e2408',
  '43d61552-809a-815b-ba01-000b046d8812', '43d61552-809a-8134-a28b-000b65822a37',
  '43d61552-809a-81de-bbf0-000b4ef60dcb', '43d61552-809a-8186-9975-000bdc928f03',
  '43d61552-809a-81d9-a739-000b73a91985', '43d61552-809a-81b6-a427-000b8d704b54',
  '44261552-809a-8195-a058-000b649552bd', '44261552-809a-810c-a104-000b3f87c047', // 捨てた記録, 好みの設定
];
/* 「want to ＆ property list」(持ち物・欲しい物の本体)。読むのと、状態・使用頻度・個数の変更、追加だけ。削除はしない */
const LIST = '0d39c61f-fe57-4dd1-a65a-ef7c6bcfd27e';
const STATUSES = ['持ち物リスト', '欲しい！', '捨てた'];
const FREQS = ['1軍', '2軍', 'ストック', '手放し候補'];
const SUBS = { 'メイク用品': 'メイク種類', '洋服': '洋服種類', 'バス用品': 'バスルーム種類', 'キッチン': 'キッチン種類', '日用品': '日用品種類', 'インテリア': 'インテリア種類' };
const CORS = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-app-token',
};
/* 購入日。日付が分からない時は日本時間の今日 */
const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const reply = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (status, msg) => Object.assign(new Error(msg), { status });

async function notion(env, method, path, body) {
  for (let i = 0; ; i++) {
    const r = await fetch('https://api.notion.com/v1' + path, {
      method,
      headers: { Authorization: 'Bearer ' + env.NOTION_SECRET, 'Notion-Version': '2025-09-03', 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    if (r.status === 429 && i < 2) { await new Promise(s => setTimeout(s, 1000 * (+r.headers.get('retry-after') || 1))); continue; }
    const j = await r.json();
    if (!r.ok) throw fail(502, 'Notion: ' + (j.message || r.status));
    return j;
  }
}
const source = id => { if (!SOURCES.includes(id)) throw fail(403, 'この表は扱えません'); return id; };
const plain = a => (a || []).map(t => t.plain_text).join('');
function row(page) {
  const o = { url: page.url };
  for (const [name, p] of Object.entries(page.properties)) {
    if (p.type === 'title' || p.type === 'rich_text') o[name] = plain(p[p.type]);
    else if (p.type === 'select') o[name] = p.select ? p.select.name : null;
    else if (p.type === 'number') o[name] = p.number;
    else if (p.type === 'url') o[name] = p.url;
    else if (p.type === 'checkbox') o[name] = p.checkbox ? '__YES__' : '__NO__';
    else if (p.type === 'date') o['date:' + name + ':start'] = p.date ? p.date.start : null;
    else if (p.type === 'files') o[name] = p.files.map(f => f.name);
  }
  return o;
}
async function upload(env, base64) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const up = await notion(env, 'POST', '/file_uploads', { filename: 'photo.jpg', content_type: 'image/jpeg' });
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'image/jpeg' }), 'photo.jpg');
  const r = await fetch(`https://api.notion.com/v1/file_uploads/${up.id}/send`, { method: 'POST', headers: { Authorization: 'Bearer ' + env.NOTION_SECRET, 'Notion-Version': '2025-09-03' }, body: form });
  if (!r.ok) throw fail(502, '写真を保存できませんでした(' + r.status + ')');
  return up.id;
}
const chunks = s => { const a = []; for (let i = 0; i < s.length; i += 2000) a.push({ text: { content: s.slice(i, i + 2000) } }); return a; };
async function properties(env, id, values) {
  const schema = (await notion(env, 'GET', '/data_sources/' + id)).properties;
  const out = {};
  for (const [key, v] of Object.entries(values)) {
    const name = key.startsWith('date:') ? key.split(':')[1] : key.replace(/^userDefined:/, '');
    const type = schema[name] && schema[name].type;
    const empty = v === null || v === undefined || v === '';
    if (type === 'title' || type === 'rich_text') out[name] = { [type]: empty ? [] : chunks(String(v)) };
    else if (type === 'select') out[name] = { select: empty ? null : { name: String(v) } };
    else if (type === 'number') out[name] = { number: empty ? null : Number(v) };
    else if (type === 'url') out[name] = { url: empty ? null : String(v) };
    else if (type === 'checkbox') out[name] = { checkbox: v === '__YES__' };
    else if (type === 'date') out[name] = { date: empty ? null : { start: v } };
  }
  return out;
}
async function sourceOfPage(env, pageId) {
  if (!/^[0-9a-f-]{32,36}$/.test(pageId)) throw fail(400, 'ID が不正です');
  const page = await notion(env, 'GET', '/pages/' + pageId);
  return source(page.parent && page.parent.data_source_id);
}
async function photoPage(env, pageId) {
  if (!/^[0-9a-f-]{32,36}$/.test(pageId || '')) throw fail(400, 'ID が不正です');
  const page = await notion(env, 'GET', '/pages/' + pageId);
  const ds = String((page.parent && page.parent.data_source_id) || '').replace(/-/g, '');
  if (![...SOURCES, LIST, RECIPES, BOOK].some(x => x.replace(/-/g, '') === ds)) throw fail(403, 'このページは扱えません');
}
const formula = p => (p && p.formula && p.formula.string) || '';
const fileUrl = f => (f && ((f.file && f.file.url) || (f.external && f.external.url))) || '';
function listRow(page) {
  const p = page.properties;
  return {
    id: page.id,
    url: page.url,
    name: plain(p['名前'] && p['名前'].title),
    short: formula(p['表示名']),
    cat: formula(p['分類']),
    status: (p['ステータス'] && p['ステータス'].status && p['ステータス'].status.name) || '',
    freq: (p['使用頻度'] && p['使用頻度'].select && p['使用頻度'].select.name) || '',
    qty: p['個数'] ? p['個数'].number : null,
    places: ((p['保管場所'] && p['保管場所'].multi_select) || []).map(x => x.name),
    price: p['価格'] ? p['価格'].number : null,
    link: (p.URL && p.URL.url) || '',
    shop: (p['購入場所'] && p['購入場所'].select && p['購入場所'].select.name) || '',
    cover: fileUrl(page.cover),
    rating: ((p['評価'] && p['評価'].select && p['評価'].select.name) || '').length,
    memo: plain(p['感想'] && p['感想'].rich_text),
    ingredients: plain(p['成分'] && p['成分'].rich_text),
    brand: plain(p['ブランド'] && p['ブランド'].rich_text),
    ext: plain(p['外部評価'] && p['外部評価'].rich_text),
    added: (p['購入日'] && p['購入日'].date && p['購入日'].date.start) || page.created_time || '', created: page.created_time || '',
    bought: !!(p['購入日'] && p['購入日'].date),
    exp: (p['期限'] && p['期限'].date && p['期限'].date.start) || '',
  };
}
/* 写真を取ってくるのは、お店とブランドの商品ページだけ */
const SHOPS = ('amazon.co.jp amzn.asia shopping.yahoo.co.jp lohaco.yahoo.co.jp rakuten.co.jp zozo.jp muji.com daisonet.com shein.com ikea.com nitori-net.jp cainz.com francfranc.com askul.co.jp yodobashi.com edion.com matsukiyo.co.jp nidrug.co.jp gyomusuper.jp qoo10.jp buyma.com ' +
  'lipscosme.com cosme.net cosme.com stylekorean.com koreadepart.com shiseido.co.jp isehan.co.jp kiehls.jp etvos.com uzu.team wonjungyobeauty.jp muice.jp anccibrush.jp queen-eyes.com beautifulskin.jp suisavon.jp aras-jp.com ' +
  'armuje.com rili.tokyo palcloset.jp grail.bz n7-jp.com junonline.jp milaowen.com uneven.tokyo sixty-percent.com acka.shop amrofficial.com lagunamoon.net muguetofficial.store suzette-shop.jp shop.grapee.jp joint-space.co.jp tkj.jp kokubo.co.jp kikkoman.co.jp maruha-nichiro.co.jp daiichisankyo-hc.co.jp okusurinavi.shop').split(' ');
const isShop = u => { try { const h = new URL(u).hostname; return SHOPS.some(d => h === d || h.endsWith('.' + d)); } catch (e) { return false; } };
/* 商品ページから商品画像を探す */
async function shopImage(link) {
  if (!/^https?:\/\//.test(link || '') || !isShop(link)) return '';
  try {
    const host = new URL(link).hostname;
    const asin = /(^|\.)amazon\.co\.jp$/.test(host) && link.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/);
    if (asin) return `https://images-na.ssl-images-amazon.com/images/P/${asin[1]}.09.LZZZZZZZ.jpg`;
    const r = await fetch(link, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; mochimono/1.0)', 'Accept': 'text/html', 'Accept-Language': 'ja' }, signal: AbortSignal.timeout(4000) });
    if (!r.ok || !isShop(r.url || link) || !(r.headers.get('content-type') || '').includes('html') || !r.body) return '';
    const reader = r.body.getReader(), dec = new TextDecoder();
    let html = '';
    while (html.length < 400000) { const { done, value } = await reader.read(); if (done) break; html += dec.decode(value, { stream: true }); }
    reader.cancel().catch(() => {});
    for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
      if (!/(property|name)\s*=\s*["'](og:image(:secure_url)?|twitter:image)["']/i.test(tag)) continue;
      const m = tag.match(/content\s*=\s*["']([^"']+)["']/i);
      if (!m) continue;
      const u = new URL(m[1].replace(/&amp;/g, '&'), r.url || link).href.replace(/^http:/, 'https:');
      return u;
    }
  } catch (e) { /* 読めないサイトは画像なし */ }
  return '';
}
const BOOK = '869306bf-c888-4d5e-974f-6ec4165c4909'; // Bookmarklist
/* AI が Notion に書いた確認の結果 */
const NUT = [['kcal', 'エネルギーkcal'], ['carb', '糖質g'], ['fat', '脂質g'], ['protein', 'たんぱく質g'], ['salt', '塩分g'], ['fiber', '食物繊維g']];
function checked(p, ingsName) {
  const text = k => ((p[k] && p[k].rich_text) || []).map(x => x.plain_text).join('');
  const lines = k => text(k).split('\n').map(x => x.trim()).filter(Boolean);
  const n = {};
  for (const [k, name] of NUT) if (p[name] && p[name].number != null) n[k] = p[name].number;
  return { tools: ((p['調理器具'] && p['調理器具'].multi_select) || []).map(x => x.name), check: (p['確認'] && p['確認'].select && p['確認'].select.name) || '', note: text('確認メモ'), servings: (p['人分'] && p['人分'].number) || 0,
    made: lines(ingsName), how: lines('作り方').map(x => x.replace(/^\d+[.．、)]\s*/, '')), n: Object.keys(n).length ? n : null, other: text('その他の栄養') };
}
/* 保存してあるページの行から、材料と手順だけを取り出す(最初にある1組だけ。宣伝や「おすすめ」は拾わない) */
function readRecipe(lines) {
  const out = { ings: [], steps: [], servings: 0 };
  let mode = '', box = '', home = null;
  for (const l of lines) {
    if (l.box !== box) { box = l.box; mode = ''; }
    const t = l.t.replace(/https?:\/\/\S+/g, '').replace(/⇒\s*$/, '').trim();
    const m = !out.servings && t.match(/([0-9０-９]+)\s*(?:servings)?\s*(?:人分|人前)/);
    if (m) out.servings = +m[1].replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
    const item = ['to_do', 'bulleted_list_item', 'numbered_list_item'].includes(l.type);
    const label = !item && t.length < 30 && t.match(/^[【■●◆⚪︎○\s]*(材料|ざいりょう|分量|ingredients)|^[【■●◆\s]*(手順|作り方|つくり方|作りかた|instructions|directions)/i);
    if (label) { mode = label[1] ? 'ings' : 'steps'; if (home !== null && home !== box) mode = ''; continue; }
    if (/^heading/.test(l.type)) { mode = ''; continue; }
    if (!t || !mode || /フォロー|保存して|つくれぽ|おすすめ|いいね/.test(t)) continue;
    if (mode === 'ings' && (item || l.type === 'paragraph') && t.length < 40 && out.ings.length < 60) { out.ings.push(t); home = box; }
    else if (mode === 'steps' && (item || l.type === 'paragraph') && out.steps.length < 30) { out.steps.push(t); home = box; }
  }
  return out;
}
/* 公開されているウェブページだけ(IP アドレスや社内向けの名前は読まない) */
const publicUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.includes('.') && !/^[\d.]+$|[:\[]|\.(local|internal)$/.test(x.hostname); } catch (e) { return false; } };
async function webRecipe(link) {
  if (!publicUrl(link)) return null;
  try {
    const r = await fetch(link, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; mochimono/1.0)', 'Accept': 'text/html', 'Accept-Language': 'ja' }, signal: AbortSignal.timeout(6000) });
    if (!r.ok || !publicUrl(r.url || link) || !(r.headers.get('content-type') || '').includes('html') || !r.body) return null;
    const reader = r.body.getReader(), dec = new TextDecoder();
    let html = '';
    while (html.length < 900000) { const { done, value } = await reader.read(); if (done) break; html += dec.decode(value, { stream: true }); }
    reader.cancel().catch(() => {});
    const clean = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    const meta = key => { for (const tag of html.match(/<meta\b[^>]*>/gi) || []) if (new RegExp(`(property|name)\\s*=\\s*["']${key}["']`, 'i').test(tag)) { const m = tag.match(/content\s*=\s*["']([^"']*)["']/i); if (m) return clean(m[1]); } return ''; };
    let found = null;
    const find = o => {
      if (!o || found) return;
      if (Array.isArray(o)) return o.forEach(find);
      if (typeof o !== 'object') return;
      if ([].concat(o['@type']).includes('Recipe')) { found = o; return; }
      find(o['@graph']);
    };
    for (const m of html.matchAll(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) { try { find(JSON.parse(m[1].trim())); } catch (e) { /* 壊れた JSON は飛ばす */ } }
    const imgOf = v => typeof v === 'string' ? v : Array.isArray(v) ? imgOf(v[0]) : (v && v.url) || '';
    const stepsOf = v => typeof v === 'string' ? v.split(/\n+/).map(clean) : [].concat(v || []).flatMap(x => typeof x === 'string' ? [clean(x)] : x.itemListElement ? stepsOf(x.itemListElement) : [clean(x.text || x.name)]);
    const o = found || {};
    let image = imgOf(o.image) || meta('og:image');
    try { image = image ? new URL(image, r.url || link).href.replace(/^http:/, 'https:') : ''; } catch (e) { image = ''; }
    const name = clean(o.name) || meta('og:title');
    if (!name) return null;
    return { name: name.slice(0, 100), image, text: (meta('og:description') || meta('description')).slice(0, 4000), ings: [].concat(o.recipeIngredient || []).map(clean).filter(Boolean).slice(0, 60),
      steps: stepsOf(o.recipeInstructions).filter(Boolean).slice(0, 40), servings: parseInt(String([].concat(o.recipeYield || '')[0]).match(/\d+/), 10) || 0 };
  } catch (e) { return null; }
}
const RECIPES = '43d61552-809a-81b6-a427-000b8d704b54', PREFS = '44261552-809a-810c-a104-000b3f87c047';
const line = (type, text) => ({ object: 'block', type, [type]: { rich_text: chunks(String(text).slice(0, 1900)) } });
/* レシピ1件・まとめ1件を、Notion で開いて読める形にする(1つの枠にまとめるので、書き直すときは枠ごと入れ替える) */
function recipeBody(source, props) {
  const list = v => String(v || '').split('\n').map(x => x.trim()).filter(Boolean);
  let title = '', kids = [];
  if (source === RECIPES && ('材料' in props || '作り方' in props)) {
    title = '材料と作り方';
    const ings = list(props['材料']), steps = list(props['作り方']).map(x => x.replace(/^\d+[.．、)]\s*/, ''));
    if (ings.length) kids.push(line('heading_3', '材料'), ...ings.map(x => line('bulleted_list_item', x)));
    if (steps.length) kids.push(line('heading_3', '作り方'), ...steps.map(x => line('numbered_list_item', x)));
  } else if (source === PREFS && String(props['アプリID'] || '').startsWith('recipe:set:')) {
    title = '献立まとめ';
    let v; try { v = JSON.parse(props['メモ']); } catch (e) { return null; }
    const all = [];
    for (const d of v.days || []) {
      kids.push(line('heading_3', d.label || 'メニュー'));
      for (const q of d.dishes || []) { kids.push(line('bulleted_list_item', q.name + ((q.ings || []).length ? ':' + q.ings.join('、') : ''))); all.push(...(q.ings || [])); }
    }
    if (all.length) kids.push(line('heading_3', '全部の材料'), ...all.map(x => line('bulleted_list_item', x)));
  }
  if (!kids.length) return null;
  return { object: 'block', type: 'callout', callout: { rich_text: chunks(title), icon: { type: 'emoji', emoji: '📋' }, color: 'blue_background', children: kids.slice(0, 100) } };
}
async function listPage(env, pageId) {
  if (!/^[0-9a-f-]{32,36}$/.test(pageId || '')) throw fail(400, 'ID が不正です');
  const page = await notion(env, 'GET', '/pages/' + pageId);
  if (!page.parent || page.parent.data_source_id !== LIST) throw fail(403, 'この表は扱えません');
  return page;
}
/* ---------- 小さい画像を Cloudflare KV に保存する(KV の名前は IMG) ----------
   アプリが縮めた画像を置き、上限に近づいたら更新していない古いものから消す */
const THUMB_LIMIT = 500e6, THUMB_MAX = 60000; // 合計の上限(無料枠1GBの半分)と1枚の上限
const srcKey = async (cover, link) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(cover || '').split('?')[0] || String(link || ''))));
const hex = buf => [...new Uint8Array(buf)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
async function sign(env, id) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.NOTION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(id)));
}
async function thumbKeys(env) {
  const keys = []; let cursor;
  do { const r = await env.IMG.list({ prefix: 't/', cursor }); keys.push(...r.keys); cursor = r.list_complete ? '' : r.cursor; } while (cursor);
  return keys;
}
async function trimThumbs(env, limit = THUMB_LIMIT) {
  const keys = await thumbKeys(env);
  let total = keys.reduce((a, k) => a + ((k.metadata && k.metadata.n) || THUMB_MAX), 0);
  if (total <= limit) return;
  keys.sort((a, b) => ((a.metadata && a.metadata.at) || 0) - ((b.metadata && b.metadata.at) || 0));
  for (const k of keys) {
    if (total <= limit * 0.8) break;
    await env.IMG.delete(k.name);
    total -= (k.metadata && k.metadata.n) || THUMB_MAX;
  }
}
async function addThumbs(env, rows) {
  if (!env.IMG) return;
  const meta = new Map((await thumbKeys(env)).map(k => [k.name.slice(2), k.metadata || {}]));
  for (const r of rows) {
    const id = r.id.replace(/-/g, ''), m = meta.get(id);
    if (m && m.src === await srcKey(r.cover, r.link)) r.thumb = `img/${id}.${await sign(env, id)}?v=${m.at}`;
  }
}
async function tipPage(env, pageId, readOnly) {
  if (!/^[0-9a-f-]{32,36}$/.test(pageId || '')) throw fail(400, 'ID が不正です');
  const page = await notion(env, 'GET', '/pages/' + pageId);
  const tags = ((page.properties && page.properties['詳細タグ'] && page.properties['詳細タグ'].multi_select) || []).map(x => x.name);
  if (!page.parent || String(page.parent.data_source_id).replace(/-/g, '') !== BOOK.replace(/-/g, '') || (!readOnly && !tags.includes('豆知識'))) throw fail(403, 'このページは扱えません');
}
const TOOLS = {
  /* アプリのデータの控え(元のデータは Notion)。空になった端末がすぐ表示するために使う */
  async 'snap-get'(env) {
    if (!env.IMG) return { unset: true };
    return { data: await env.IMG.get('s/app', 'json') };
  },
  async 'snap-put'(env, { data }) {
    if (!env.IMG) return { unset: true };
    const text = JSON.stringify(data || null);
    if (!data || !data.state || text.length > 3e6) throw fail(400, '控えが不正です');
    await env.IMG.put('s/app', text);
    return {};
  },
  /* 縮める前の画像を渡す(ブラウザからは直接読めないお店や Notion の画像のため) */
  async 'thumb-source'(env, { page_id, noLink }) {
    if (!env.IMG) return { unset: true };
    const page = await listPage(env, page_id);
    const row = listRow(page), link = noLink ? '' : row.link;
    let u = row.cover || await shopImage(link);
    if (!u) {
      const j = await notion(env, 'GET', `/blocks/${page_id}/children?page_size=20`);
      const b = j.results.find(x => x.type === 'image');
      u = b ? fileUrl(b.image) : '';
    }
    if (!/^https:\/\//.test(u)) return {};
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; mochimono/1.0)' }, signal: AbortSignal.timeout(8000) });
    const type = (r.headers.get('content-type') || '').split(';')[0];
    if (!r.ok || !/^image\/(jpeg|png|webp|gif)$/.test(type)) return {};
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length < 200 || bytes.length > 6e6) return {};
    let bin = '';
    for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return { data: btoa(bin), type, src: await srcKey(row.cover, row.link) };
  },
  async 'thumb-put'(env, { page_id, data, src }) {
    if (!env.IMG) return { unset: true };
    await listPage(env, page_id);
    if (typeof data !== 'string' || data.length > THUMB_MAX * 1.4 || !data.startsWith('/9j/') || !/^[0-9a-f]{24}$/.test(src || '')) throw fail(400, '画像が不正です');
    const id = page_id.replace(/-/g, ''), bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0)), at = Date.now();
    await env.IMG.put('t/' + id, bytes, { metadata: { at, src, n: bytes.length } });
    if (Math.random() < 0.1) await trimThumbs(env); // 毎回は一覧を数えない(無料枠の節約)
    return { thumb: `img/${id}.${await sign(env, id)}?v=${at}` };
  },
  /* ページ本文の画像を全部(箇条書きなどの中も)。1回の呼び出し数に上限があるので、読む数と枚数を絞る */
  /* 食材・調味料・レシピ・持ち物のページの写真(本文)を読む・足す */
  async 'photo-list'(env, { page_id }) {
    await photoPage(env, page_id);
    const photos = [];
    let cursor = '';
    for (let i = 0; i < 5; i++) {
      const j = await notion(env, 'GET', `/blocks/${page_id}/children?page_size=100` + (cursor ? '&start_cursor=' + cursor : ''));
      for (const b of j.results) if (b.type === 'image') { const u = fileUrl(b.image); if (u.startsWith('https://')) photos.push({ block: b.id, u }); }
      if (!j.has_more) break;
      cursor = j.next_cursor;
    }
    return { photos };
  },
  async 'photo-add'(env, { page_id, images }) {
    await photoPage(env, page_id);
    const imgs = [].concat(images || []).slice(0, 4);
    if (!imgs.length || imgs.some(u => !/^data:image\/jpeg;base64,/.test(u)) || imgs.join('').length > 8000000) throw fail(400, '画像の形式か大きさが違います');
    const kids = [];
    for (const u of imgs) kids.push({ object: 'block', type: 'image', image: { type: 'file_upload', file_upload: { id: await upload(env, u.slice(u.indexOf(',') + 1)) } } });
    await notion(env, 'PATCH', `/blocks/${page_id}/children`, { children: kids });
    return { added: kids.length };
  },
  async 'list-photos'(env, { page_id }) {
    await listPage(env, page_id);
    const photos = [];
    let calls = 0;
    const walk = async (id, depth) => {
      let cursor = '';
      while (calls < 25 && photos.length < 40) {
        calls++;
        const j = await notion(env, 'GET', `/blocks/${id}/children?page_size=100` + (cursor ? '&start_cursor=' + cursor : ''));
        for (const b of j.results) {
          if (photos.length >= 40) return;
          if (b.type === 'image') { const u = fileUrl(b.image); if (u.startsWith('https://')) photos.push({ block: b.id, u }); }
          else if (b.has_children && depth < 3 && b.type !== 'child_page' && b.type !== 'child_database') await walk(b.id, depth + 1);
        }
        if (!j.has_more) return;
        cursor = j.next_cursor;
      }
    };
    await walk(page_id, 0);
    return { photos };
  },
  /* 本文の画像を1枚消す(Notion のゴミ箱に入る)。そのページの中の画像だけ */
  async 'list-photo-remove'(env, { page_id, block }) {
    await listPage(env, page_id);
    if (!/^[0-9a-f-]{32,36}$/.test(block || '')) throw fail(400, 'ID が不正です');
    const plainId = s => String(s || '').replace(/-/g, '');
    const b = await notion(env, 'GET', '/blocks/' + block);
    if (b.type !== 'image') throw fail(400, '画像ではありません');
    let parent = b.parent;
    for (let i = 0; i < 6 && parent && parent.type === 'block_id'; i++) parent = (await notion(env, 'GET', '/blocks/' + parent.block_id)).parent;
    if (!parent || plainId(parent.page_id) !== plainId(page_id)) throw fail(403, 'このページの画像ではありません');
    await notion(env, 'DELETE', '/blocks/' + block);
    return {};
  },
  async 'list-query'(env, { status, start_cursor }) {
    if (!STATUSES.includes(status)) throw fail(400, '状態が不正です');
    const j = await notion(env, 'POST', `/data_sources/${LIST}/query`, { page_size: 100, start_cursor, filter: { property: 'ステータス', status: { equals: status } } });
    const rows = j.results.map(listRow);
    try { await addThumbs(env, rows); } catch (e) { /* 小さい画像が使えなくても一覧は返す */ }
    return { results: rows, has_more: j.has_more, next_cursor: j.next_cursor };
  },
  async 'list-update'(env, { page_id, status, freq, qty, rating, memo, ingredients, bought }) {
    const page = await listPage(env, page_id);
    const props = {};
    if (status !== undefined) { if (!STATUSES.includes(status)) throw fail(400, '状態が不正です'); props['ステータス'] = { status: { name: status } }; }
    /* 買い直し(bought)と、欲しい物を手に入れた時は購入日を入れる */
    const before = page.properties['ステータス'] && page.properties['ステータス'].status && page.properties['ステータス'].status.name;
    if (isDay(bought)) props['購入日'] = { date: { start: bought } };
    else if (status === '持ち物リスト' && before === '欲しい！') props['購入日'] = { date: { start: today() } };
    if (freq !== undefined) { if (freq && !FREQS.includes(freq)) throw fail(400, '使用頻度が不正です'); props['使用頻度'] = { select: freq ? { name: freq } : null }; }
    if (qty !== undefined) props['個数'] = { number: Math.max(0, Math.min(999, Math.round(Number(qty)) || 0)) };
    if (rating !== undefined) { const n = Math.max(0, Math.min(5, Math.round(Number(rating)) || 0)); props['評価'] = { select: n ? { name: '♡'.repeat(n) } : null }; }
    if (memo !== undefined) props['感想'] = { rich_text: chunks(String(memo).slice(0, 2000)) };
    if (ingredients !== undefined) props['成分'] = { rich_text: chunks(String(ingredients).slice(0, 6000)) };
    await notion(env, 'PATCH', '/pages/' + page_id, { properties: props });
    return {};
  },
  async 'list-create'(env, { name, status, type, sub, url, bought }) {
    name = String(name || '').trim().slice(0, 200);
    if (!name || !STATUSES.includes(status)) throw fail(400, '名前か状態が不正です');
    const props = { '名前': { title: chunks(name) }, 'ステータス': { status: { name: status } } };
    if (status === '持ち物リスト') props['購入日'] = { date: { start: isDay(bought) ? bought : today() } };
    if (Object.hasOwn(SUBS, type)) {
      props['種類'] = { select: { name: type } };
      if (sub) {
        const schema = (await notion(env, 'GET', '/data_sources/' + LIST)).properties;
        if (!schema[SUBS[type]].select.options.some(o => o.name === sub)) throw fail(400, '種類が不正です');
        props[SUBS[type]] = { select: { name: sub } };
      }
    }
    if (/^https?:\/\//.test(url || '')) props.URL = { url: String(url).slice(0, 2000) };
    const r = await notion(env, 'POST', '/pages', { parent: { type: 'data_source_id', data_source_id: LIST }, properties: props });
    return { row: listRow(await notion(env, 'GET', '/pages/' + r.id)) };
  },
  /* 内容と画像の編集。写真は Notion に保存して、ページのカバー画像にする */
  async 'list-edit'(env, { page_id, brand, name, type, sub, places, price, url, photo, imageUrl, removeImage, bought, shop }) {
    await listPage(env, page_id);
    const props = {}, body = {};
    if (name !== undefined) {
      name = String(name).trim().slice(0, 200);
      if (!name) throw fail(400, '名前を入れてください');
      props['名前'] = { title: chunks(name) };
    }
    if (Object.hasOwn(SUBS, type)) {
      const schema = (await notion(env, 'GET', '/data_sources/' + LIST)).properties;
      if (!schema[SUBS[type]].select.options.some(o => o.name === sub)) throw fail(400, '種類が不正です');
      props['種類'] = { select: { name: type } };
      props[SUBS[type]] = { select: { name: sub } }; for (const k of Object.values(SUBS)) if (k !== SUBS[type]) props[k] = { select: null };
    }
    if (bought !== undefined) {
      if (bought && !isDay(bought)) throw fail(400, '購入日が不正です');
      props['購入日'] = { date: bought ? { start: bought } : null };
    }
    if (shop !== undefined) { const n = shopName(shop); props['購入場所'] = { select: n ? { name: n } : null }; }
    if (brand !== undefined) props['ブランド'] = { rich_text: chunks(String(brand).trim().slice(0, 100)) };
    if (Array.isArray(places)) props['保管場所'] = { multi_select: places.map(x => String(x).trim().slice(0, 100)).filter(Boolean).slice(0, 10).map(x => ({ name: x })) };
    if (price !== undefined) props['価格'] = { number: price === null || price === '' ? null : Math.max(0, Math.round(Number(price)) || 0) };
    if (url !== undefined) {
      if (url && !/^https?:\/\//.test(url)) throw fail(400, 'URL は https:// で始めてください');
      props.URL = { url: url ? String(url).slice(0, 2000) : null };
    }
    if (photo) {
      if (String(photo).length > 5e6) throw fail(400, '写真が大きすぎます');
      body.cover = { type: 'file_upload', file_upload: { id: await upload(env, String(photo)) } };
    } else if (imageUrl) {
      if (!/^https:\/\//.test(imageUrl)) throw fail(400, '画像の URL は https:// で始めてください');
      body.cover = { type: 'external', external: { url: String(imageUrl).slice(0, 2000) } };
    } else if (removeImage) body.cover = null;
    if (Object.keys(props).length) body.properties = props;
    await notion(env, 'PATCH', '/pages/' + page_id, body);
    return { row: listRow(await notion(env, 'GET', '/pages/' + page_id)) };
  },
  /* 一覧の画像。速いので先に商品ページから取り、無ければ Notion のページに貼ってある最初の画像。
     Notion に保存した画像の URL は1時間で切れる */
  async 'list-images'(env, { items, ids }) {
    const list = Array.isArray(items) ? items : (Array.isArray(ids) ? ids : []).map(id => ({ id }));
    const out = {};
    await Promise.all(list.slice(0, 8).map(async ({ id, link }) => {
      try {
        const shop = await shopImage(link);
        if (shop) { out[id] = { u: shop, temp: false }; return; }
        const page = await listPage(env, id);
        const j = await notion(env, 'GET', `/blocks/${id}/children?page_size=20`);
        const b = j.results.find(x => x.type === 'image');
        const u = b ? fileUrl(b.image) : '';
        out[id] = u.startsWith('https://') ? { u, temp: !!b.image.file } : { u: items ? '' : await shopImage(page.properties.URL && page.properties.URL.url), temp: false };
      } catch (e) { /* この1件は次に表示した時にまた試す */ }
    }));
    return { images: out };
  },
  /* Yahoo!ショッピングの商品画像(ブラウザから直接は呼べないのでここで中継) */
  async 'yahoo-image-search'(env, { query, genre, hits }) {
    if (!env.YAHOO_APPID) return { unset: true, images: [] };
    const q = new URLSearchParams({ appid: env.YAHOO_APPID, query: String(query || '').slice(0, 100), results: String(Math.min(Number(hits) || 1, 10)), image_size: '300' });
    if (genre === 'makeup') q.set('genre_category_id', '2501'); // コスメ、美容、ヘアケア
    const r = await fetch('https://shopping.yahooapis.jp/ShoppingWebService/V3/itemSearch?' + q);
    if (!r.ok) throw fail(502, 'Yahoo ' + r.status);
    const j = await r.json();
    return { images: (j.hits || []).map(h => (h.exImage && h.exImage.url) || (h.image && h.image.medium)).filter(u => typeof u === 'string' && u.startsWith('https://')) };
  },
  /* レシピ: Notion の Bookmarklist のうち「料理」を読むだけ(書きかえない) */
  async 'book-list'(env, { cache }) {
    if (cache) { const c = env.IMG && await env.IMG.get('book:list', 'json'); return { results: (c && c.results) || [], cached: true }; }
    const names = v => ((v && v.multi_select) || []).map(x => x.name);
    const results = [];
    let cursor;
    for (let i = 0; i < 30; i++) {
      const j = await notion(env, 'POST', `/data_sources/${BOOK}/query`, { page_size: 100, start_cursor: cursor, filter: { property: 'サブタグ', multi_select: { contains: '料理' } } });
      for (const pg of j.results) {
        const p = pg.properties;
        results.push({ id: pg.id, name: plain(p['名前'] && p['名前'].title), url: (p.URL && p.URL.url) || '', memo: plain(p['MEMO'] && p['MEMO'].rich_text),
          rate: (p['評価'] && p['評価'].select && p['評価'].select.name) || '', tags: names(p['詳細タグ']).concat(names(p['サブタグ']).filter(x => x !== '料理')),
          ings: names(p['材料(肉/魚) ']).concat(names(p['材料(野菜)']), names(p['材料(調味料/その他)'])), at: pg.created_time, week: !!(p['今週のメニュー'] && p['今週のメニュー'].checkbox), source: plain(p['出典'] && p['出典'].rich_text), ...checked(p, '材料と分量'),
          rel: [...new Set([p['関連レシピ'], p['関連元']].flatMap(v => ((v && v.relation) || []).map(x => x.id)))], relNote: plain(p['関連メモ'] && p['関連メモ'].rich_text) });
      }
      if (!j.has_more) break;
      cursor = j.next_cursor;
    }
    if (env.IMG) await env.IMG.put('book:list', JSON.stringify({ results })).catch(() => {});
    return { results };
  },
  /* アプリで登録したレシピの、AI が確認した結果(確認・人分・栄養) */
  /* 今の献立と買い物リストは、毎回変わるのでサーバー(KV)に置く。Notion には行を作らない */
  /* アプリで削除したレシピの控え(Notion は消さない)。端末ごとの変更を、新しい方を残して合わせる */
  async 'recipe-hidden'(env, { changes }) {
    if (!env.IMG) return { unset: true };
    const all = (await env.IMG.get('recipe:hidden', 'json')) || {};
    let dirty = false;
    for (const [k, v] of Object.entries(changes || {}).slice(0, 2000)) {
      if (k.length > 80 || !v || !Number.isFinite(v.t) || (all[k] && all[k].t >= v.t)) continue;
      all[k] = { on: !!v.on, t: v.t }; dirty = true;
    }
    if (dirty) await env.IMG.put('recipe:hidden', JSON.stringify(all));
    return { hidden: all };
  },
  async 'plan-get'(env) {
    if (!env.IMG) throw fail(500, 'サーバーの保存場所(KV)がありません');
    return { data: await env.IMG.get('recipe:plan', 'json') };
  },
  async 'plan-put'(env, { plan, buy }) {
    if (!env.IMG) throw fail(500, 'サーバーの保存場所(KV)がありません');
    if (!Array.isArray(plan) || !Array.isArray(buy)) throw fail(400, '献立の形が違います');
    const v = JSON.stringify({ plan: plan.slice(-300), buy: buy.slice(-300) });
    if (v.length > 200000) throw fail(400, '献立が大きすぎます');
    await env.IMG.put('recipe:plan', v);
    return {};
  },
  /* 要確認をはずす(確認済にする)。Bookmarklist と「レシピ」のページだけ */
  async 'recipe-check'(env, { page_id }) {
    if (!/^[0-9a-f-]{32,36}$/.test(page_id || '')) throw fail(400, 'ID が不正です');
    const page = await notion(env, 'GET', '/pages/' + page_id);
    const ds = String((page.parent && page.parent.data_source_id) || '').replace(/-/g, '');
    if (![BOOK, RECIPES].some(x => x.replace(/-/g, '') === ds)) throw fail(403, 'このページは扱えません');
    await notion(env, 'PATCH', '/pages/' + page_id, { properties: { '確認': { select: { name: '確認済' } } } });
    return {};
  },
  async 'recipe-mine'(env) {
    const results = [];
    let cursor;
    for (let i = 0; i < 10; i++) {
      const j = await notion(env, 'POST', `/data_sources/${RECIPES}/query`, { page_size: 100, start_cursor: cursor });
      for (const pg of j.results) {
        const c = checked(pg.properties, '材料');
        results.push({ aid: plain(pg.properties['アプリID'] && pg.properties['アプリID'].rich_text), page: pg.id, check: c.check, note: c.note, servings: c.servings, n: c.n, other: c.other });
      }
      if (!j.has_more) break;
      cursor = j.next_cursor;
    }
    return { results };
  },
  /* スクショや文章をそのまま「要確認」で残す。読み取るのは、定期的に確認する AI(アプリの中では AI を使わない) */
  async 'recipe-inbox'(env, { name, text, images }) {
    const imgs = [].concat(images || []).slice(0, 6);
    if (imgs.some(u => !/^data:image\/jpeg;base64,/.test(u)) || imgs.join('').length > 8000000) throw fail(400, '画像の形式か大きさが違います');
    if (!imgs.length && !text) throw fail(400, '保存する内容がありません');
    const kids = [];
    for (const u of imgs) kids.push({ object: 'block', type: 'image', image: { type: 'file_upload', file_upload: { id: await upload(env, u.slice(u.indexOf(',') + 1)) } } });
    const t = String(text || '').slice(0, 20000);
    for (let i = 0; i < t.length; i += 1900) kids.push(line('paragraph', t.slice(i, i + 1900)));
    const r = await notion(env, 'POST', '/pages', { parent: { type: 'data_source_id', data_source_id: RECIPES }, properties: await properties(env, RECIPES, { '名前': String(name || '読み取り待ち').slice(0, 100), '確認': '要確認' }), children: kids });
    return { id: r.id };
  },
  /* 料理の豆知識。Bookmarklist に サブタグ=料理・詳細タグ=豆知識 で保存し、写真は本文に置く */
  async 'tip-save'(env, { name, text, url, source: from, images }) {
    name = String(name || '').trim().slice(0, 100);
    if (!name) throw fail(400, 'タイトルを入れてください');
    const imgs = [].concat(images || []).slice(0, 6);
    if (imgs.some(u => !/^data:image\/jpeg;base64,/.test(u)) || imgs.join('').length > 8000000) throw fail(400, '画像の形式か大きさが違います');
    const kids = [];
    for (const u of imgs) kids.push({ object: 'block', type: 'image', image: { type: 'file_upload', file_upload: { id: await upload(env, u.slice(u.indexOf(',') + 1)) } } });
    const props = { '名前': { title: chunks(name) }, 'サブタグ': { multi_select: [{ name: '料理' }] }, '詳細タグ': { multi_select: [{ name: '豆知識' }] },
      'MEMO': { rich_text: chunks(String(text || '').slice(0, 6000)) }, '出典': { rich_text: chunks(String(from || '').slice(0, 200)) }, '確認': { select: { name: '確認済' } } };
    if (/^https?:\/\//.test(url || '')) props.URL = { url: String(url).slice(0, 2000) };
    const r = await notion(env, 'POST', '/pages', { parent: { type: 'data_source_id', data_source_id: BOOK }, properties: props, children: kids });
    return { id: r.id };
  },
  /* お役立ち(豆知識)の写真を全部返す。Notion の URL は1時間で切れるので、控えずに毎回読む */
  async 'tip-images'(env, { page_id }) {
    await tipPage(env, page_id, true); // 写真を読むだけなら、レシピのページ全部でよい
    const images = [];
    let calls = 0;
    const walk = async (id, depth) => {
      let cursor = '';
      while (calls < 20) {
        calls++;
        const j = await notion(env, 'GET', `/blocks/${id}/children?page_size=100` + (cursor ? '&start_cursor=' + cursor : ''));
        for (const b of j.results) {
          if (b.type === 'image') { const u = fileUrl(b.image); if (u.startsWith('https://')) images.push(u); }
          else if (b.has_children && depth < 3 && b.type !== 'child_page' && b.type !== 'child_database') await walk(b.id, depth + 1);
        }
        if (!j.has_more) break;
        cursor = j.next_cursor;
      }
    };
    await walk(page_id, 0);
    return { images };
  },
  /* 写真を後ろに足す(1回に4枚まで) */
  async 'tip-add'(env, { page_id, images }) {
    await tipPage(env, page_id);
    const imgs = [].concat(images || []).slice(0, 4);
    if (!imgs.length || imgs.some(u => !/^data:image\/jpeg;base64,/.test(u)) || imgs.join('').length > 8000000) throw fail(400, '画像の形式か大きさが違います');
    const kids = [];
    for (const u of imgs) kids.push({ object: 'block', type: 'image', image: { type: 'file_upload', file_upload: { id: await upload(env, u.slice(u.indexOf(',') + 1)) } } });
    await notion(env, 'PATCH', `/blocks/${page_id}/children`, { children: kids });
    if (env.IMG) await env.IMG.delete('book:d4:' + page_id.replace(/-/g, '')).catch(() => {});
    return {};
  },
  /* 1件の中身。読み取った結果はサーバー(KV)に1日置いて、次からすぐ返す */
  async 'book-detail'(env, { page_id }) {
    if (!/^[0-9a-f-]{32,36}$/.test(page_id || '')) throw fail(400, 'ID が不正です');
    const key = 'book:d4:' + page_id.replace(/-/g, '');
    const hit = env.IMG && await env.IMG.get(key, 'json');
    if (hit) {
      /* Notion の写真の URL は1時間で切れるので、写真だけ取り直す */
      if (hit.block && Date.now() - hit.at > 45 * 60e3) { try { hit.image = fileUrl((await notion(env, 'GET', '/blocks/' + hit.block)).image); } catch (e) { hit.image = ''; } }
      return hit;
    }
    const page = await notion(env, 'GET', '/pages/' + page_id);
    if (!page.parent || String(page.parent.data_source_id).replace(/-/g, '') !== BOOK.replace(/-/g, '')) throw fail(403, 'このページは扱えません');
    const lines = [], out = { image: '', block: '', ings: [], steps: [], servings: 0, at: Date.now() };
    let calls = 0;
    const walk = async (id, depth, box) => {
      let cursor = '';
      while (calls < 14) {
        calls++;
        const j = await notion(env, 'GET', `/blocks/${id}/children?page_size=100` + (cursor ? '&start_cursor=' + cursor : ''));
        for (const b of j.results) {
          if (b.type === 'image') { const u = fileUrl(b.image); if (!out.image && u.startsWith('https://')) { out.image = u; out.block = b.id; } continue; }
          lines.push({ type: b.type, t: blockText(b).trim(), box });
          if (b.has_children && depth < 3 && b.type !== 'child_page' && b.type !== 'child_database') await walk(b.id, depth + 1, b.type === 'callout' ? b.id : box);
        }
        if (!j.has_more) return;
        cursor = j.next_cursor;
      }
    };
    await walk(page_id, 0, '');
    Object.assign(out, readRecipe(lines));
    out.text = lines.map(l => l.t).filter(Boolean).join('\n').slice(0, 6000); // 豆知識は本文をそのまま出す
    const link = page.properties.URL && page.properties.URL.url;
    if (link && !/instagram|youtu|tiktok/.test(link) && (!out.ings.length || !out.image)) {
      const w = await webRecipe(link);
      if (w) { out.image = out.image || w.image; if (!out.ings.length) { out.ings = w.ings; out.steps = w.steps; out.servings = w.servings || out.servings; } }
    }
    if (env.IMG) await env.IMG.put(key, JSON.stringify(out), { expirationTtl: out.image ? 86400 : 120 }).catch(() => {});
    return out;
  },
  /* レシピのページの URL から、料理名・材料・作り方・写真を読む */
  async 'recipe-url'(env, { url }) {
    const w = await webRecipe(url);
    if (!w) throw fail(400, 'このページは読み取れませんでした');
    return w;
  },
  async 'notion-query-data-sources'(env, { data }) {
    const id = source(data.data_source_url.replace('collection://', ''));
    const j = await notion(env, 'POST', `/data_sources/${id}/query`, { page_size: 100, start_cursor: data.start_cursor });
    return { results: j.results.map(row), has_more: j.has_more, next_cursor: j.next_cursor };
  },
  async 'notion-create-pages'(env, { parent, pages }) {
    const id = source(parent.data_source_id), done = [];
    if (pages.length > 20) throw fail(400, '一度に作れるのは20件までです');
    for (const p of pages) {
      if (id === RECIPES && !p.properties['確認']) p.properties['確認'] = '要確認';
      const body = recipeBody(id, p.properties);
      const r = await notion(env, 'POST', '/pages', { parent: { type: 'data_source_id', data_source_id: id }, properties: await properties(env, id, p.properties), ...(body ? { children: [body] } : {}) });
      done.push({ id: r.id, url: r.url, properties: { アプリID: p.properties['アプリID'] } });
    }
    return { pages: done };
  },
  async 'notion-update-page'(env, input) {
    const id = await sourceOfPage(env, input.page_id);
    await notion(env, 'PATCH', '/pages/' + input.page_id, { properties: await properties(env, id, input.properties) });
    const body = recipeBody(id, input.properties);
    if (body) {
      try {
        const old = (await notion(env, 'GET', `/blocks/${input.page_id}/children?page_size=50`)).results.filter(b => b.type === 'callout' && /^(材料と作り方|献立まとめ)$/.test(blockText(b).trim()));
        for (const b of old.slice(0, 5)) await notion(env, 'DELETE', '/blocks/' + b.id);
        await notion(env, 'PATCH', `/blocks/${input.page_id}/children`, { children: [body] });
      } catch (e) { /* 本文は見た目用。表の中身は保存できている */ }
    }
    return {};
  },
  async 'notion-delete-pages'(env, { page_ids }) {
    if (page_ids.length > 20) throw fail(400, '一度に消せるのは20件までです');
    for (const p of page_ids) {
      await sourceOfPage(env, p);
      await notion(env, 'PATCH', '/pages/' + p, { in_trash: true }); // ゴミ箱へ(Notion から戻せる)
    }
    return {};
  },
};

/* ===== 注文メールの取り込み窓口 /inbox =====
   gmail-import.gs がメールをそのまま送ってくる。読み方と分類はここだけで直す。
   読めない・迷うものは status:'ai' を返し、毎日の AI の取り込みに回す。メール本文は保存しない */
const LOG_PAGE = '44261552-809a-8159-ac71-caf9c440a2fe';      // 注文メール取り込みの記録(二重防止)
const RULES_TITLE = '分類キーワード';                           // 記録ページの下に置く子ページ。「言葉 → 種類/細かい種類」
/* 上から順に当てる。[言葉, 種類, 細かい種類] */
const RULES = [
  [/アイシャドウ|シャドウパレット/, 'メイク用品', 'アイシャドウ'],
  [/アイライナー/, 'メイク用品', 'アイライナー'],
  [/マスカラ|まつげ下地/, 'メイク用品', 'マスカラ'],
  [/アイブロウ|眉ペンシル|眉マスカラ/, 'メイク用品', 'アイブロウ'],
  [/カラコン|カラーコンタクト/, 'メイク用品', 'カラコン'],
  [/チーク|ハイライト|シェーディング/, 'メイク用品', 'ハイライト・チーク・シェーディング'],
  [/ファンデーション|化粧下地|コンシーラー|フェイスパウダー|クッションファンデ/, 'メイク用品', 'ベースメイク'],
  [/リップ|口紅|ティント/, 'メイク用品', 'リップ'],
  [/ネイル|マニキュア/, 'メイク用品', 'ネイル'],
  [/香水|オードトワレ|オードパルファム/, 'メイク用品', '香水'],
  [/化粧水|美容液|セラム|トナー/, 'バス用品', '化粧水・美容液'],
  [/乳液|フェイスクリーム|バーム/, 'バス用品', '乳液・バーム'],
  [/クレンジング|洗顔/, 'バス用品', '洗顔・クレンジング'],
  [/シャンプー|トリートメント|コンディショナー|ボディソープ/, 'バス用品', 'シャンプー・トリートメント・ボディソープ'],
  [/ヘアオイル|ヘアワックス|ヘアミルク/, 'バス用品', 'ヘアオイル・ワックス'],
  [/ヘアカラー|カラー剤/, 'バス用品', 'ヘアカラー'],
  [/ワンピース|ワンピ(?!ー)/, '洋服', 'ワンピース'],
  [/カーディガン/, '洋服', 'カーディガン'],
  [/スウェット|パーカー|トレーナー/, '洋服', 'スウェット'],
  [/ニット|セーター/, '洋服', 'ニット'],
  [/コート|ダウンジャケット|ブルゾン|アウター/, '洋服', 'アウター'],
  [/ジャケット/, '洋服', 'ジャケット'],
  [/スカート/, '洋服', 'スカート'],
  [/パンツ(?!ライナー)|デニム|ジーンズ|キュロット|スラックス/, '洋服', 'ボトムス'],
  [/ルームウェア|パジャマ/, '洋服', 'ルームウェア'],
  [/靴下|ソックス|タイツ/, '洋服', '靴下'],
  [/スニーカー|ブーツ|パンプス|サンダル|ローファー/, '洋服', '靴'],
  [/キャップ(?=.*帽)|帽子|ハット(?!ン)|ニット帽|マフラー|手袋|ベルト/, '洋服', '洋服用小物'],
  [/バッグ|バック(?=パック)|リュック|トート|ポシェット/, '洋服', 'バック'],
  [/ピアス|イヤリング|ネックレス|指輪|ブレスレット/, '洋服', 'アクセサリー'],
  [/ヘアゴム|シュシュ|ヘアクリップ|カチューシャ/, '洋服', 'ヘアアクセサリー'],
  [/Tシャツ|ロンT|カットソー/, '洋服', 'Tシャツ・ロンT'],
  [/ブラジャー|キャミソール|インナー|ショーツ/, '洋服', 'インナー'],
  [/ブラウス|シャツ/, '洋服', 'その他'],
];
/* 食べ物らしい注文は AI に回す(食材の表に入れるため) */
const FOOD = /食品|お菓子|菓子詰|チョコレート(?!色)|グミ|飲料|ドリンク|お茶|コーヒー豆|お米|精米|麺|冷凍|レトルト|調味料|ふるさと納税|サプリ/;
const yen = s => Number(String(s).replace(/,/g, ''));
function mailText(body) {
  return String(body || '').slice(0, 60000).replace(/^[ \t]*(>[ \t]?)+/gm, '')
    .replace(/&yen;/g, '¥').replace(/&amp;/g, '&').replace(/&copy;|&nbsp;/g, ' ').normalize('NFKC');
}
function shortName(s) {
  const words = String(s).replace(/[\[【（(][^\]】）)]*(セット品|送料|クーポン|爆買|セール|OFF|ポイント|期間限定|公式|正規)[^\]】）)]*[\]】）)]/g, ' ').split(/\s+/).filter(Boolean);
    return words.join(' ').slice(0, 200);
}
/* お店ごとの読み方。読めたら { shop, order, date, items:[{name,price,qty,hint}] } */
function parseYahoo(t) {
  if (!/Yahoo!?ショッピング/.test(t)) return null;
  const flat = t.replace(/\s+/g, ' ');
  const h = flat.match(/ストア名 ?: ?(.+?) 注文ID ?: ?(\S+) 注文日時 ?: ?(\d{4})年(\d{1,2})月(\d{1,2})日/);
  const block = flat.match(/支払方法 ?: ?(?:PayPay[^ ]*|Apple Pay|[^ ]+) (.+?) 商品合計/);
  if (!h || !block) return null;
  const items = [], re = /(.+?) ([\d,]+)円 ?[×x] ?(\d+) ?= ?[\d,]+円/g;
  let m, last = 0;
  while ((m = re.exec(block[1]))) {
    const before = m[1], color = block[1].slice(re.lastIndex).match(/^ ?(?:カラー|色) ?: ?(\S+)/);
    const name = before.replace(/(カラー|色|サイズ|発送目安|オプション|お届け[^ :]*) ?: ?\S+( に発送)?/g, ' ').trim();
    items.push({ name: shortName(name), price: yen(m[2]), qty: +m[3], color: color ? color[1] : '', hint: name });
    last = re.lastIndex;
  }
  if (!items.length || /[\d,]+円 ?[×x]/.test(block[1].slice(last))) return null;
  return { shop: 'Yahoo!ショッピング ' + h[1], order: h[2], date: `${h[3]}-${h[4].padStart(2, '0')}-${h[5].padStart(2, '0')}`, items };
}
function parseZozo(t) {
  if (!/ZOZOTOWN|zozo\.jp/.test(t)) return null;
  const order = t.match(/注文番号 ?: ?(\d+)/), date = t.match(/注文日時 ?: ?(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (!order || !date) return null;
  const lines = t.split(/\r?\n/).map(x => x.trim()).filter(Boolean), items = [];
  for (let i = 2; i < lines.length; i++) {
    const m = lines[i].match(/^¥ ?([\d,]+) ?税込 ?\/ ?数量 ?: ?(\d+)/);
    if (!m) continue;
    const parts = lines[i - 1].split(',');
    if (parts.length < 4) return null;
    const [cat, , color] = parts.slice(-3), title = parts.slice(0, -3).join(','), brand = lines[i - 2];
    const col = color && color !== 'その他' ? ' ' + color : '';
    items.push({ name: shortName(title) + col + `(${brand})`, price: yen(m[1]), qty: +m[2], hint: title + ' ' + cat });
  }
  const count = (t.match(/数量 ?: ?\d+/g) || []).length;
  if (!items.length || items.length !== count) return null;
  return { shop: 'ZOZOTOWN', order: order[1], date: `${date[1]}-${date[2].padStart(2, '0')}-${date[3].padStart(2, '0')}`, items };
}
const PARSERS = [parseYahoo, parseZozo];
/* 購入元(Notion の「購入場所」)。選択肢の名前にカンマは使えない */
const shopName = s => { s = String(s || '').replace(/[,、，]/g, ' ').trim().slice(0, 50); return s.startsWith('Yahoo!ショッピング') ? 'Yahoo!ショッピング' : s; };
function parseOrder(subject, body) {
  const t = mailText(body), head = String(subject || '') + '\n' + t;
  if (!/注文|購入|お買い上げ/.test(head)) return { skip: true };
  if (/キャンセル|返品|返金/.test(String(subject || ''))) return { ai: 'キャンセル・返品' };
  for (const p of PARSERS) {
    const o = p(t);
    if (o) {
      for (const it of o.items) if (it.color && it.color !== 'その他' && !it.name.includes(it.color)) it.name += ` ${it.color.replace(/系その他|系$/, '系')}`;
      return o;
    }
  }
  return { ai: '読み方がまだ無いメール' };
}
function classify(text, learned) {
  for (const [word, type, sub] of learned) if (text.includes(word)) return { type, sub };
  for (const [re, type, sub] of RULES) if (re.test(text)) return { type, sub };
  return null;
}
async function blocks(env, id) {
  const out = [];
  let cursor = '';
  for (let i = 0; i < 10; i++) {
    const j = await notion(env, 'GET', `/blocks/${id}/children?page_size=100` + (cursor ? '&start_cursor=' + cursor : ''));
    out.push(...j.results);
    if (!j.has_more) break;
    cursor = j.next_cursor;
  }
  return out;
}
const blockText = b => plain(b[b.type] && b[b.type].rich_text);
async function inbox(env, mail) {
  const order = parseOrder(mail.subject, mail.body);
  if (order.skip) return { status: 'skip' };
  if (order.ai) return { status: 'ai', reason: order.ai };
  if (order.items.some(i => FOOD.test(i.hint))) return { status: 'ai', reason: '食べ物を含む' };
  if (order.items.length > 15) return { status: 'ai', reason: '点数が多い' };
  const log = await blocks(env, LOG_PAGE);
  if (log.some(b => blockText(b).split(/[｜|]/)[0].trim() === order.order)) return { status: 'dup' };
  const learned = [];
  const rulesPage = log.find(b => b.type === 'child_page' && b.child_page.title === RULES_TITLE);
  if (rulesPage) for (const b of await blocks(env, rulesPage.id)) {
    const m = blockText(b).match(/^\s*(.+?)\s*→\s*(.+?)\s*[\/／]\s*(.+?)\s*$/);
    if (m && Object.hasOwn(SUBS, m[2])) learned.push([m[1], m[2], m[3]]);
  }
  const schema = (await notion(env, 'GET', '/data_sources/' + LIST)).properties;
  const merged = new Map();
  for (const it of order.items) {
    const k = it.name + '|' + it.price;
    if (merged.has(k)) merged.get(k).qty += it.qty; else merged.set(k, { ...it });
  }
  const since = new Date(Date.now() - 2 * 864e5).toISOString(), check = [];
  for (const it of merged.values()) {
    /* 途中で失敗してやり直した時に、二重に作らない */
    const same = await notion(env, 'POST', `/data_sources/${LIST}/query`, { page_size: 1, filter: { and: [{ property: '名前', title: { equals: it.name } }, { timestamp: 'created_time', created_time: { on_or_after: since } }] } });
    if (same.results.length) continue;
    const c = classify(it.hint + ' ' + it.name, learned);
    const props = { '名前': { title: chunks(it.name) }, 'ステータス': { status: { name: '持ち物リスト' } }, '価格': { number: it.price }, '個数': { number: it.qty }, '購入日': { date: { start: isDay(order.date) ? order.date : today() } } };
    const ok = c && schema[SUBS[c.type]].select.options.some(o => o.name === c.sub);
    if (schema['購入場所']) props['購入場所'] = { select: { name: shopName(order.shop) } };
    if (ok) { props['種類'] = { select: { name: c.type } }; props[SUBS[c.type]] = { select: { name: c.sub } }; }
    const made = await notion(env, 'POST', '/pages', { parent: { type: 'data_source_id', data_source_id: LIST }, properties: props,
      children: [{ type: 'paragraph', paragraph: { rich_text: chunks(`購入：${order.shop}　${order.date}（${order.order}）`) } }] });
    if (!ok) check.push(made.id);
  }
  const line = `${order.order}｜${order.shop}｜${order.date}｜${merged.size}点｜プログラム` + (check.length ? '｜AI分類待ち: ' + check.join(' ') : '');
  await notion(env, 'PATCH', `/blocks/${LOG_PAGE}/children`, { children: [{ type: 'bulleted_list_item', bulleted_list_item: { rich_text: chunks(line) } }] });
  return { status: 'added', count: merged.size, unclassified: check.length };
}

/* ===== Muse が読む窓口 /muse(読むだけ。何も書き換えない) =====
   着用・買い物の紐づけ・棚卸しの記録と持ち物の一覧を、まとめて返す */
async function allPages(env, id, filter) {
  const out = []; let start_cursor;
  for (let i = 0; i < 30; i++) {
    const j = await notion(env, 'POST', `/data_sources/${id}/query`, { page_size: 100, start_cursor, filter });
    out.push(...j.results);
    if (!j.has_more) break; start_cursor = j.next_cursor;
  }
  return out;
}
async function museData(env) {
  const [items, prefs] = await Promise.all([
    allPages(env, LIST, { property: 'ステータス', status: { equals: '持ち物リスト' } }),
    allPages(env, '44261552-809a-810c-a104-000b3f87c047'),
  ]);
  const list = items.map(listRow), names = new Map(list.map(r => [r.id.replace(/-/g, ''), r.name]));
  const out = {
    generated: new Date().toISOString(),
    items: list.map(r => ({ id: r.id.replace(/-/g, ''), name: r.name, brand: r.brand, category: r.cat, places: r.places, qty: r.qty, price: r.price, exp: r.exp })),
    wear: [], purchases: [], stocktake: [],
  };
  for (const p of prefs) {
    const r = row(p), m = String(r['アプリID'] || '').match(/^(wear|buy|chk):(.+)$/);
    if (!m) continue;
    let v; try { v = JSON.parse(r['メモ']); } catch (e) { continue; }
    const [, kind, id] = m;
    if (kind === 'wear') {
      const dates = v.dates || [];
      out.wear.push({ item: id, name: names.get(id) || r['名前'], total: (v.base || 0) + dates.length, dates, color: v.color || '' });
    } else if (kind === 'buy') {
      out.purchases.push({ payment: id, store: v.store || '', amount: v.amount, items: v.items || [] });
    } else out.stocktake.push({ item: id, name: names.get(id) || r['名前'], opened: v.start || '', snooze: v.snooze || '' });
  }
  return out;
}

/* ---------- アプリの通知(Web Push) ----------
   鍵は初回にここで作って KV に置く(手で登録するものはない)。
   中身の無い通知を送り、アプリ側(sw.js)が /push-msg から文面を読む。毎朝の実行は GitHub Actions(.github/workflows/mochimono-push.yml)が /push-cron を呼ぶ */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const enc = t => new TextEncoder().encode(t);
const PUSH_HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const kvJson = async (env, key, other) => { const t = await env.IMG.get(key); try { return t ? JSON.parse(t) : other; } catch (e) { return other; } };
async function vapid(env) {
  let v = await kvJson(env, 'push/vapid', null);
  if (v) return v;
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  v = { jwk: await crypto.subtle.exportKey('jwk', k.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)) };
  await env.IMG.put('push/vapid', JSON.stringify(v));
  return v;
}
async function pushAll(env, msg) {
  const subs = await kvJson(env, 'push/subs', []);
  if (!subs.length) return { sent: 0 };
  await env.IMG.put('push/msg', JSON.stringify(msg));
  const v = await vapid(env);
  const key = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const keep = [], errors = [];
  let sent = 0;
  for (const endpoint of subs) {
    const head = b64u(enc(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
    const body = b64u(enc(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: ORIGIN })));
    const sig = b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc(head + '.' + body)));
    const r = await fetch(endpoint, { method: 'POST', headers: { Authorization: `vapid t=${head}.${body}.${sig}, k=${v.pub}`, TTL: '86400', Urgency: 'normal' } });
    if (r.status !== 404 && r.status !== 410) keep.push(endpoint);
    if (r.ok) sent++; else errors.push(r.status);
  }
  if (keep.length !== subs.length) await env.IMG.put('push/subs', JSON.stringify(keep));
  return { sent, errors };
}
/* 棚卸しの目安(アプリの shelf.js と同じ考え方。開けてからの月数の2倍) */
const NOEXP = /道具|グッズ|日用品|ブラシ|パフ|スポンジ|カーラー|ミラー|鏡|ドライヤー|ケース|コットン|タオル|クリップ|ローラー/;
const MONTHS = [[/マスカラ(?!.*下地)|まつ毛|まつげ|ライナー/, 3], [/ペンシル|アイブロウ|眉|アイシャドウ|パレット|チーク|ハイライト|パウダー|ネイル/, 12], [/香水|コロン|ヘアカラー|ヘアスプレー/, 36], [/シャンプー|トリートメント|ヘア|ボディ|ハンド|石鹸/, 12], [/./, 6]];
const addMonths = (s, n) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)); t.setUTCDate(Math.min(d, new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate())); return t.toISOString().slice(0, 10); };
const names = list => list.slice(0, 3).map(n => n.slice(0, 18)).join('、') + (list.length > 3 ? ` ほか${list.length - 3}点` : '');
/* ── レシート未登録の確認 ──
   スーパーの支払い(くらしログの家計簿・取引候補)があるのに、その日から2日後までに食材・調味料が1件も登録されていないものを拾う。家計簿は読むだけ。
   NOTION_SECRET のインテグレーションを「家計簿-お金アクティビティ」と「家計簿-取引候補」にも接続しておくこと */
const PAY_LEDGER = 'd4dc8a29-7a15-405d-8f09-7b3faf51fa8d', PAY_INBOX = '43a61552-809a-81d1-baf5-000b40c31aa8';
const RECEIPT_FROM = '2026-12-30', RECEIPT_DAYS = 14; // これより前の支払いは見ない
const dayAdd = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
async function queryRows(env, ds, filter) {
  let rows = [], start_cursor;
  for (let i = 0; i < 5; i++) {
    const j = await notion(env, 'POST', `/data_sources/${ds}/query`, { page_size: 100, start_cursor, filter });
    rows = rows.concat(j.results);
    if (!j.has_more) break;
    start_cursor = j.next_cursor;
  }
  return rows;
}
async function receiptMissing(env, now = Date.now()) {
  const day = new Date(now + 9 * 36e5).toISOString().slice(0, 10);
  const from = [dayAdd(day, -RECEIPT_DAYS), RECEIPT_FROM].sort()[1];
  const [done, waiting] = await Promise.all([
    queryRows(env, PAY_LEDGER, { and: [{ property: '(A)日付', date: { on_or_after: from } }, { property: '(B)サブカテゴリー', select: { equals: 'スーパー' } }] }),
    queryRows(env, PAY_INBOX, { and: [{ property: '日付', date: { on_or_after: from } }, { property: 'サブカテゴリー', rich_text: { equals: 'スーパー' } },
      { or: [{ property: '状態', select: { equals: '未確認' } }, { property: '状態', select: { equals: '確定' } }] }] }),
  ]);
  const text = p => ((p && (p.title || p.rich_text)) || []).map(t => t.plain_text).join('');
  const pays = new Map(); // 同じ日・同じ金額は1件(候補を確定すると家計簿にも同じ支払いができる)
  for (const [rows, dk, ak] of [[done, '(A)日付', '(A)金額'], [waiting, '日付', '金額']]) {
    for (const r of rows) {
      const date = String(r.properties[dk]?.date?.start || '').slice(0, 10), yen = r.properties[ak]?.number;
      if (!date || !(yen > 0) || pays.has(date + '|' + yen)) continue;
      pays.set(date + '|' + yen, { id: date + '|' + yen, date, yen, store: text(r.properties['お店・メモ']) });
    }
  }
  if (!pays.size) return [];
  const since = [...pays.values()].map(p => p.date).sort()[0];
  const filter = { or: [{ property: '買った日', date: { on_or_after: since } }, { timestamp: 'created_time', created_time: { on_or_after: since + 'T00:00:00+09:00' } }] };
  const foods = (await Promise.all([SOURCES[0], SOURCES[1]].map(ds => queryRows(env, ds, filter)))).flat();
  const days = foods.map(r => String(r.properties['買った日']?.date?.start || '').slice(0, 10) || new Date(Date.parse(r.created_time) + 9 * 36e5).toISOString().slice(0, 10));
  const skip = new Set(env.IMG ? await kvJson(env, 'receipt/skip', []) : []);
  return [...pays.values()].filter(p => !skip.has(p.id) && !days.some(d => d >= p.date && d <= dayAdd(p.date, 2)))
    .sort((a, b) => b.date.localeCompare(a.date));
}
Object.assign(TOOLS, {
  async 'receipt-check'(env) {
    try { return { list: await receiptMissing(env) }; }
    catch (e) { return { list: [], error: e.message }; }
  },
  async 'receipt-skip'(env, { id }) {
    if (!env.IMG) return { unset: true };
    if (!/^\d{4}-\d{2}-\d{2}\|\d+(\.\d+)?$/.test(String(id))) throw fail(400, '指定が不正です');
    const skip = (await kvJson(env, 'receipt/skip', [])).filter(x => x !== id);
    await env.IMG.put('receipt/skip', JSON.stringify([...skip, id].slice(-200)));
    return {};
  },
});
async function morning(env, now = Date.now()) {
  const jst = new Date(now + 9 * 3600e3), day = jst.toISOString().slice(0, 10), monday = jst.getUTCDay() === 1;
  const ahead = new Date(jst.getTime() + 3 * 864e5).toISOString().slice(0, 10), past = new Date(jst.getTime() - 7 * 864e5).toISOString().slice(0, 10);
  let rows = [], start_cursor;
  for (let i = 0; i < 30; i++) {
    const j = await notion(env, 'POST', `/data_sources/${LIST}/query`, { page_size: 100, start_cursor, filter: { property: 'ステータス', status: { equals: '持ち物リスト' } } });
    rows = rows.concat(j.results.map(listRow));
    if (!j.has_more) break;
    start_cursor = j.next_cursor;
  }
  rows = rows.filter(r => !r.places.includes('削除'));
  const big = r => parseInt(r.cat, 10) || 9, soon = d => d && d.slice(0, 10) <= ahead && d.slice(0, 10) >= past;
  const snap = await kvJson(env, 's/app', null);
  const foods = ((snap && snap.state && snap.state.foods) || []).filter(f => f && !f.noexp && soon(f.exp)).map(f => String(f.name));
  const expiring = [...new Set([...foods, ...rows.filter(r => soon(r.exp)).map(r => r.name)])];
  const lines = [];
  if (expiring.length) lines.push('期限が近い: ' + names(expiring));
  const noReceipt = await receiptMissing(env, now).catch(() => []); // 家計簿に接続していなくても、ほかの通知は送る
  if (noReceipt.length) lines.push(`レシート未登録 ${noReceipt.length}件: ` + names(noReceipt.map(p => `${Number(p.date.slice(5, 7))}/${Number(p.date.slice(8))} ${p.store || 'スーパー'} ¥${p.yen.toLocaleString('ja-JP')}`)));
  const added = rows.filter(r => r.created && now - Date.parse(r.created) < 864e5);
  if (added.length) lines.push(`昨日から追加 ${added.length}点`);
  if (monday) {
    const sort = rows.filter(r => big(r) === 9).length;
    if (sort) lines.push(`仕分け確認 ${sort}点`);
    const old = rows.filter(r => (big(r) === 3 || big(r) === 4) && !r.exp && r.bought && !NOEXP.test(r.name) && addMonths(r.added, MONTHS.find(x => x[0].test(r.name))[1] * 2) <= day);
    if (old.length) lines.push(`棚卸し ${old.length}点: ` + names(old.map(r => r.name)));
  }
  return lines.length ? pushAll(env, { title: '持ち物チェック', body: lines.join('\n') }) : { sent: 0, nothing: true };
}
/* 外から呼ばれても、送るのは日本の8〜21時に1日1回だけ */
async function daily(env, now = Date.now()) {
  const jst = new Date(now + 9 * 3600e3), day = jst.toISOString().slice(0, 10);
  if (!env.IMG || !env.NOTION_SECRET || jst.getUTCHours() < 8 || jst.getUTCHours() >= 21 || (await env.IMG.get('push/last')) === day) return;
  await env.IMG.put('push/last', day);
  try { await morning(env, now); } catch (e) { await env.IMG.delete('push/last'); throw e; }
}
Object.assign(TOOLS, {
  async 'push-key'(env) {
    if (!env.IMG) return { unset: true };
    return { key: (await vapid(env)).pub };
  },
  async 'push-subscribe'(env, { endpoint, remove }) {
    if (!env.IMG) return { unset: true };
    let u;
    try { u = new URL(endpoint); } catch (e) { throw fail(400, '通知の宛先が不正です'); }
    if (u.protocol !== 'https:' || !PUSH_HOSTS.test(u.hostname) || endpoint.length > 1000) throw fail(400, '通知の宛先が不正です');
    const subs = (await kvJson(env, 'push/subs', [])).filter(x => x !== endpoint);
    if (!remove) subs.push(endpoint);
    await env.IMG.put('push/subs', JSON.stringify(subs.slice(-5)));
    return {};
  },
  async 'push-test'(env) {
    if (!env.IMG) return { unset: true };
    return pushAll(env, { title: '持ち物チェック', body: '通知が届きました。毎朝8時ごろ、お知らせがある日に届きます。' });
  },
});

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(daily(env));
  },
  async fetch(req, env) {
    if (new URL(req.url).pathname === '/push-cron') { await daily(env); return reply({}); }
    if (req.method === 'GET' && new URL(req.url).pathname === '/push-msg') {
      /* 通知の宛先(端末だけが知っている長いURL)のハッシュが合う時だけ文面を返す */
      const want = new URL(req.url).searchParams.get('e') || '';
      let ok = false;
      if (env.IMG) for (const x of await kvJson(env, 'push/subs', [])) if (hex(await crypto.subtle.digest('SHA-256', enc(x))) === want) ok = true;
      return ok ? reply(await kvJson(env, 'push/msg', {})) : reply({ error: 'not found' }, 404);
    }
    const img = req.method === 'GET' && new URL(req.url).pathname.match(/^\/img\/([0-9a-f]{32})\.([0-9a-f]{24})$/);
    if (img) {
      if (!env.IMG || !env.APP_TOKEN || img[2] !== await sign(env, img[1])) return new Response('not found', { status: 404 });
      const b = await env.IMG.get('t/' + img[1], 'arrayBuffer');
      return b ? new Response(b, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' } }) : new Response('not found', { status: 404 });
    }
    if (new URL(req.url).pathname === '/inbox') {
      if (req.method !== 'POST') return reply({ error: 'POST only' }, 405);
      if (!env.INBOX_KEY || !env.NOTION_SECRET) return reply({ error: 'INBOX_KEY が未登録です' }, 503);
      if (req.headers.get('x-inbox-key') !== env.INBOX_KEY) return reply({ error: '鍵が違います' }, 401);
      try { return reply(await inbox(env, await req.json())); }
      catch (e) { return reply({ error: e.message }, e.status || 500); }
    }
    if (new URL(req.url).pathname === '/muse') {
      if (req.method !== 'GET') return reply({ error: 'GET only' }, 405);
      if (!env.MUSE_KEY || !env.NOTION_SECRET) return reply({ error: 'MUSE_KEY が未登録です' }, 503);
      if (req.headers.get('x-muse-key') !== env.MUSE_KEY) return reply({ error: '鍵が違います' }, 401);
      try { return reply(await museData(env)); }
      catch (e) { return reply({ error: e.message }, e.status || 500); }
    }
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method !== 'POST') return reply({ error: 'POST only' }, 405);
    if (!env.APP_TOKEN || !env.NOTION_SECRET) return reply({ error: 'Secret が未登録です' }, 503);
    if (decodeURIComponent(req.headers.get('x-app-token') || '') !== env.APP_TOKEN) return reply({ error: '合言葉が違います' }, 401);
    try {
      const { tool, input } = await req.json();
      if (!Object.hasOwn(TOOLS, tool)) return reply({ error: 'unknown tool' }, 400);
      return reply(await TOOLS[tool](env, input));
    } catch (e) {
      return reply({ error: e.message }, e.status || 500);
    }
  },
};
