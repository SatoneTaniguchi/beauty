# 返済ノート（hensai）

URLを知っている人だけが開ける、2人用の返済管理アプリ。Cloudflare Workers + D1。
データはD1に保存し、このリポジトリには入らない。

## 公開のしかた（初回のみ）
1. Cloudflare → Workers & Pages → Create application → リポジトリをインポート → `beauty`
2. プロジェクト名を `hensai` にする（`wrangler.toml` の name と一致させる）
3. 詳細設定の Root directory を `hensai` にして Deploy

以後は `main` に push すると自動で反映される。

## 使いかた
- 公開URLを開き、タイトルと総額を入れて作成 → `#` 以降まで含めたURLを相手に送る
- URLを知っている人は誰でも閲覧・編集できる。他の場所に貼らないこと
- ノートは3冊まで（`src/worker.js` の `MAX_LEDGERS`）
