/* 返済ノート API。
   アクセス制御は Walica と同じ「URLを知っている人だけ」方式：
   台帳ID（128bitの乱数）が合言葉の代わり。IDは X-Ledger ヘッダで受け取り、URLのパスには載せない。 */

const MAX_LEDGERS = 3;          // 公開URLから勝手に台帳を量産されないための上限
const MAX_YEN = 1_000_000_000;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

const isYen = (v, min) => Number.isInteger(v) && v >= min && v <= MAX_YEN;
const isDate = (v) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const newId = () =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function snapshot(db, id) {
  const ledger = await db.prepare('SELECT title, total, monthly FROM ledgers WHERE id=?').bind(id).first();
  const { results } = await db
    .prepare('SELECT id, amount, paid_on, memo FROM payments WHERE ledger_id=? ORDER BY paid_on DESC, created_at DESC')
    .bind(id).all();
  return { ...ledger, payments: results };
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    const db = env.DB;
    const method = req.method;

    let body = {};
    if (method === 'POST' || method === 'PATCH') {
      // JSON 以外は受けない（他サイトのフォームからの送信を防ぐ）
      if (!req.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: '形式が違います' }, 415);
      try { body = await req.json(); } catch { return json({ error: '形式が違います' }, 400); }
      if (!body || typeof body !== 'object') return json({ error: '形式が違います' }, 400);
    }

    if (pathname === '/api/ledgers' && method === 'POST') {
      const title = text(body.title, 40) || '返済ノート';
      if (!isYen(body.total, 1)) return json({ error: '返済総額を正しく入力してください' }, 400);
      const id = newId();
      const r = await db
        .prepare('INSERT INTO ledgers (id, title, total) SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM ledgers) < ?')
        .bind(id, title, body.total, MAX_LEDGERS).run();
      if (!r.meta.changes) return json({ error: 'これ以上ノートを作れません。共有されたURLから開いてください' }, 403);
      return json({ id }, 201);
    }

    const id = req.headers.get('X-Ledger') || '';
    const exists = /^[0-9a-f]{32}$/.test(id) && (await db.prepare('SELECT 1 FROM ledgers WHERE id=?').bind(id).first());
    if (!exists) return json({ error: 'ノートが見つかりません。URLを確認してください' }, 404);

    if (pathname === '/api/ledger' && method === 'GET') return json(await snapshot(db, id));

    if (pathname === '/api/ledger' && method === 'PATCH') {
      // 送られた項目だけ更新（2人が別々の項目を同時に直しても上書きしない）
      const sets = [], vals = [];
      if ('title' in body) { const t = text(body.title, 40); if (!t) return json({ error: 'タイトルを入力してください' }, 400); sets.push('title=?'); vals.push(t); }
      if ('total' in body) { if (!isYen(body.total, 1)) return json({ error: '返済総額を正しく入力してください' }, 400); sets.push('total=?'); vals.push(body.total); }
      if ('monthly' in body) { if (!isYen(body.monthly, 0)) return json({ error: '月の金額を正しく入力してください' }, 400); sets.push('monthly=?'); vals.push(body.monthly); }
      if (sets.length) await db.prepare(`UPDATE ledgers SET ${sets.join(', ')} WHERE id=?`).bind(...vals, id).run();
      return json(await snapshot(db, id));
    }

    if (pathname === '/api/payments' && method === 'POST') {
      if (!isYen(body.amount, 1)) return json({ error: '金額を正しく入力してください' }, 400);
      if (!isDate(body.paid_on)) return json({ error: '日付を入力してください' }, 400);
      // id は端末側で発行：通信エラーで押し直しても二重登録にならない
      if (!/^[0-9a-f-]{32,36}$/.test(body.id || '')) return json({ error: '形式が違います' }, 400);
      await db.prepare('INSERT OR IGNORE INTO payments (id, ledger_id, amount, paid_on, memo) VALUES (?,?,?,?,?)')
        .bind(body.id, id, body.amount, body.paid_on, text(body.memo, 60)).run();
      return json(await snapshot(db, id), 201);
    }

    const m = pathname.match(/^\/api\/payments\/([0-9a-f-]{32,36})$/);
    if (m && method === 'DELETE') {
      await db.prepare('DELETE FROM payments WHERE id=? AND ledger_id=?').bind(m[1], id).run();
      return json(await snapshot(db, id));
    }

    return json({ error: 'not found' }, 404);
  },
};
