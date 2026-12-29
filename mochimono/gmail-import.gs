/**
 * 持ち物：Gmail の注文メール → 取り込み窓口（/inbox）
 *
 * Google Apps Script で動かします（無料。AIは使いません）。くらしログの gmail-import.gs と同じしくみです。
 * このファイルはメールを窓口に送るだけです。お店ごとの読み方と分類は worker.js で直すので、ここは貼り直し不要です。
 *
 * 設定（最初の1回だけ）
 *   1. https://script.google.com を、注文メールが届くアカウントで開き、「新しいプロジェクト」にこのファイルの中身を貼って保存。
 *   2. 「プロジェクトの設定」→「スクリプト プロパティ」に INBOX_KEY（Cloudflare に登録した値と同じ）を追加。
 *   3. 関数 setup を実行して許可する。10分おきの実行が登録されます。
 *
 * ラベル
 *   持ち物取込済み … 追加した／対象外だった
 *   持ち物AI待ち   … プログラムで読めないので、毎日の AI の取り込みが担当する
 *                    （AI が読めるのは AI_TO の Gmail だけなので、そのメールは AI_TO に転送する）
 */
var API = 'https://mochimono-api.fituni19taniguchi.workers.dev/inbox';
var DONE = '持ち物取込済み';
var AI = '持ち物AI待ち';
var AI_TO = 'sasamochi.jyuyo@gmail.com';
/* 2026/12/27 より前の分は、お店の購入履歴から取り込み済み(二重にしない) */
var QUERY = 'newer_than:14d after:2026/12/27 {subject:注文 subject:購入 "注文番号" "注文ID"}';

function setup() {
  GmailApp.createLabel(DONE);
  GmailApp.createLabel(AI);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'run') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('run').timeBased().everyMinutes(10).create();
  run();
}

function run() {
  var key = PropertiesService.getScriptProperties().getProperty('INBOX_KEY');
  if (!key) throw new Error('スクリプト プロパティに INBOX_KEY を登録してください');
  var done = GmailApp.createLabel(DONE), ai = GmailApp.createLabel(AI);
  var threads = GmailApp.search(QUERY + ' -label:' + DONE + ' -label:' + AI, 0, 30).reverse();
  threads.forEach(function (th) {
    var needAi = false, ok = true;
    th.getMessages().forEach(function (msg) {
      var res = UrlFetchApp.fetch(API, {
        method: 'post', contentType: 'application/json', headers: { 'X-Inbox-Key': key }, muteHttpExceptions: true,
        payload: JSON.stringify({ id: msg.getId(), subject: msg.getSubject(), body: msg.getPlainBody().slice(0, 60000) }),
      });
      var text = res.getContentText();
      Logger.log(msg.getSubject() + ' → ' + res.getResponseCode() + ' ' + text.slice(0, 120));
      if (res.getResponseCode() !== 200) { ok = false; return; }
      if (JSON.parse(text).status === 'ai') {
        needAi = true;
        if (msg.getTo().indexOf(AI_TO) < 0) msg.forward(AI_TO);
      }
    });
    if (ok) th.addLabel(needAi ? ai : done);   // 失敗した分は次回やり直す
  });
}
