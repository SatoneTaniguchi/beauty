/* mochimono-api : 持ち物アプリと Notion の中継(Cloudflare Worker)
   Secret を2つ登録する(コードには書かない)
     NOTION_SECRET … Notion インテグレーションのシークレット(「持ち物チェック」ページと「want to ＆ property list」に接続する)
     APP_TOKEN     … 合言葉(長めの文字列)。未登録のあいだは何も受け付けない
     YAHOO_APPID   … (任意) Yahoo!デベロッパーの Client ID。画像検索に使う */
const ORIGIN = 'https://satonetaniguchi.github.io';
const SOURCES = [ // 「持ち物チェック」の8つの表だけを扱う
  '43d61552-809a-8195-b410-000ba51c89bb', '43d61552-809a-8169-839e-000bef9e2408',
  '43d61552-809a-815b-ba01-000b046d8812', '43d61552-809a-8134-a28b-000b65822a37',
  '43d61552-809a-81de-bbf0-000b4ef60dcb', '43d61552-809a-8186-9975-000bdc928f03',
  '43d61552-809a-81d9-a739-000b73a91985', '43d61552-809a-81b6-a427-000b8d704b54',
];
/* 「want to ＆ property list」(持ち物・欲しい物の本体)。読むのと、状態・使用頻度・個数の変更、追加だけ。削除はしない */
const LIST = '0d39c61f-fe57-4dd1-a65a-ef7c6bcfd27e';
const STATUSES = ['持ち物リスト', '欲しい！', '捨てた'];
const FREQS = ['1軍', 'たまに', '使ってない'];
const SUBS = { 'メイク用品': 'メイク種類', '洋服': '洋服種類', 'バス用品': 'バスルーム種類', 'キッチン': 'キッチン種類', '日用品': '日用品種類', 'インテリア': 'インテリア種類' };
const CORS = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-app-token',
};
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
    cover: fileUrl(page.cover),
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
async function listPage(env, pageId) {
  if (!/^[0-9a-f-]{32,36}$/.test(pageId || '')) throw fail(400, 'ID が不正です');
  const page = await notion(env, 'GET', '/pages/' + pageId);
  if (!page.parent || page.parent.data_source_id !== LIST) throw fail(403, 'この表は扱えません');
  return page;
}
const TOOLS = {
  async 'list-query'(env, { status, start_cursor }) {
    if (!STATUSES.includes(status)) throw fail(400, '状態が不正です');
    const j = await notion(env, 'POST', `/data_sources/${LIST}/query`, { page_size: 100, start_cursor, filter: { property: 'ステータス', status: { equals: status } } });
    return { results: j.results.map(listRow), has_more: j.has_more, next_cursor: j.next_cursor };
  },
  async 'list-update'(env, { page_id, status, freq, qty }) {
    await listPage(env, page_id);
    const props = {};
    if (status !== undefined) { if (!STATUSES.includes(status)) throw fail(400, '状態が不正です'); props['ステータス'] = { status: { name: status } }; }
    if (freq !== undefined) { if (freq && !FREQS.includes(freq)) throw fail(400, '使用頻度が不正です'); props['使用頻度'] = { select: freq ? { name: freq } : null }; }
    if (qty !== undefined) props['個数'] = { number: Math.max(0, Math.min(999, Math.round(Number(qty)) || 0)) };
    await notion(env, 'PATCH', '/pages/' + page_id, { properties: props });
    return {};
  },
  async 'list-create'(env, { name, status, type, sub, url }) {
    name = String(name || '').trim().slice(0, 200);
    if (!name || !STATUSES.includes(status)) throw fail(400, '名前か状態が不正です');
    const props = { '名前': { title: chunks(name) }, 'ステータス': { status: { name: status } } };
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
  async 'list-edit'(env, { page_id, name, type, sub, places, price, url, photo, imageUrl, removeImage }) {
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
      props[SUBS[type]] = { select: { name: sub } };
    }
    if (Array.isArray(places)) props['保管場所'] = { multi_select: places.map(x => String(x).trim().slice(0, 100)).filter(Boolean).slice(0, 10).map(x => ({ name: x })) };
    if (price !== undefined) props['価格'] = { number: price === null || price === '' ? null : Math.max(0, Math.round(Number(price)) || 0) };
    if (url !== undefined) {
      if (url && !/^https?:\/\//.test(url)) throw fail(400, 'URL は https:// で始めてください');
      props.URL = { url: url ? String(url).slice(0, 2000) : null };
    }
    if (photo) {
      if (String(photo).length > 5e6) throw fail(400, '写真が大きすぎます');
      const bytes = Uint8Array.from(atob(String(photo)), c => c.charCodeAt(0));
      const up = await notion(env, 'POST', '/file_uploads', { filename: 'photo.jpg', content_type: 'image/jpeg' });
      const form = new FormData();
      form.append('file', new Blob([bytes], { type: 'image/jpeg' }), 'photo.jpg');
      const r = await fetch(`https://api.notion.com/v1/file_uploads/${up.id}/send`, { method: 'POST', headers: { Authorization: 'Bearer ' + env.NOTION_SECRET, 'Notion-Version': '2025-09-03' }, body: form });
      if (!r.ok) throw fail(502, '写真を保存できませんでした(' + r.status + ')');
      body.cover = { type: 'file_upload', file_upload: { id: up.id } };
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
  async 'notion-query-data-sources'(env, { data }) {
    const id = source(data.data_source_url.replace('collection://', ''));
    const j = await notion(env, 'POST', `/data_sources/${id}/query`, { page_size: 100, start_cursor: data.start_cursor });
    return { results: j.results.map(row), has_more: j.has_more, next_cursor: j.next_cursor };
  },
  async 'notion-create-pages'(env, { parent, pages }) {
    const id = source(parent.data_source_id), done = [];
    if (pages.length > 20) throw fail(400, '一度に作れるのは20件までです');
    for (const p of pages) {
      const r = await notion(env, 'POST', '/pages', { parent: { type: 'data_source_id', data_source_id: id }, properties: await properties(env, id, p.properties) });
      done.push({ id: r.id, url: r.url, properties: { アプリID: p.properties['アプリID'] } });
    }
    return { pages: done };
  },
  async 'notion-update-page'(env, input) {
    const id = await sourceOfPage(env, input.page_id);
    await notion(env, 'PATCH', '/pages/' + input.page_id, { properties: await properties(env, id, input.properties) });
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

export default {
  async fetch(req, env) {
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
