/* =====================================================================
   VITA ↔ Notion 中継 Worker（Cloudflare Workers・無料）
   Cloudflare 上の Worker「sparkling-bonus-2283」のコードを GitHub に保存したもの。
   PWAはNotion APIを直接叩けない（CORS）ので、この小さなWorkerが中継します。

   ・秘密の値は Cloudflare の Secret に置く（コードには書かない）：
       NOTION_SECRET … Notionインテグレーションのシークレット（1本で5つのDB全部に効く）
       APP_TOKEN     …（任意）合言葉。設定すると、ヘッダ x-app-token が一致したときだけ通す
   ・データベースID（5個）は秘密ではないので、アプリ側に書いてOK。
   ===================================================================== */

const NOTION_VERSION = '2022-06-28';
const ALLOW_ORIGIN = '*'; // 自分用なら '*' でOK。厳しくするなら自分のURL

export default {
  async fetch(req, env) {
    const NOTION_SECRET = env.NOTION_SECRET || '';
    const APP_TOKEN = env.APP_TOKEN || '';

    const headers = {
      'Access-Control-Allow-Origin': ALLOW_ORIGIN,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-app-token',
    };

    if (req.method === 'OPTIONS') return new Response(null, { headers });
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405, headers);

    if (APP_TOKEN && req.headers.get('x-app-token') !== APP_TOKEN) {
      return json({ error: 'unauthorized' }, 401, headers);
    }
    if (!NOTION_SECRET) {
      return json({ error: 'NOTION_SECRET を設定してください' }, 500, headers);
    }

    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400, headers); }

    const base = 'https://api.notion.com/v1';
    const auth = {
      'Authorization': `Bearer ${NOTION_SECRET}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    };

    try {
      if (body.action === 'create') {
        if (!body.dbId) return json({ error: 'dbId required' }, 400, headers);
        const r = await fetch(`${base}/pages`, {
          method: 'POST', headers: auth,
          body: JSON.stringify({ parent: { database_id: body.dbId }, properties: body.properties || {} }),
        });
        return json(await r.json(), r.status, headers);
      }

      if (body.action === 'update') {
        if (!body.pageId) return json({ error: 'pageId required' }, 400, headers);
        const r = await fetch(`${base}/pages/${body.pageId}`, {
          method: 'PATCH', headers: auth,
          body: JSON.stringify({ properties: body.properties || {} }),
        });
        return json(await r.json(), r.status, headers);
      }

      if (body.action === 'query') {
        if (!body.dbId) return json({ error: 'dbId required' }, 400, headers);
        const r = await fetch(`${base}/databases/${body.dbId}/query`, {
          method: 'POST', headers: auth,
          body: JSON.stringify({ filter: body.filter, sorts: body.sorts, page_size: body.page_size || 50 }),
        });
        return json(await r.json(), r.status, headers);
      }

      return json({ error: 'unknown action' }, 400, headers);
    } catch (e) {
      return json({ error: String(e) }, 500, headers);
    }
  },
};

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
