# 運用メモ (`docs/operations.md`)

## 1. 朝のチェックと更新サイクル（08:31 ロンドン時間）
- **GitHub Pages 運用時**: `.github/workflows/deploy-pages.yml` が毎日ロンドン時間 `08:00` と `08:25` 前後（GMT/BST 両対応の cron）に `jobs/run-daily.ts` を実行して静的バンドル (`static-data/bundle.json`) を再生成・自動デプロイします。アプリ起動時には TfL 運行状況と天気予報をクライアントから直接最新取得します。
- **Node.js サーバー運用時**: サーバープロセス (`server/index.ts`) 上の `node-cron` が毎日 `08:00` と `08:25` (`Europe/London`) に `jobs/run-daily.ts` を実行します。
- 各ソースは障害隔離されており、1 つのサイトがエラーやタイムアウトになっても他のソースの更新を継続し、失敗したソースは前回の成功データ (`data/generated/*.json`) を保持します。
- 実行結果は `data/generated/pipeline-meta.json` に記録され、アプリ内の「設定」および `/sources`（「出典一覧と更新状況」）からいつでも確認・手動更新できます。

## 2. 公開 URL で運用する場合の保護
- **GitHub Pages（Public リポジトリ）運用時**: リポジトリには公開エリア情報（`Aldersgate St, EC1A 一帯` / `Leadenhall Building 一帯`）・一般店舗・イベント・安全統計のみが含まれ、自宅の番地・建物名・部屋番号や職場階数は一切含まれません。保存リスト等の個人記録は各端末の `localStorage` にのみ保存されます。
- **独自サーバー + HTTPS 運用時**: 自宅外のスマートフォンからアクセスする場合は、`.env` に以下を設定して再起動してください。
  - `APP_PASSCODE=...`: 画面起動時のパスコード入力ゲートを有効化
  - `APP_ACCESS_TOKEN=...`: `?token=...` 付きのホーム画面ブックマーク URL でシームレス認証
  - `APP_SESSION_SECRET=...`: 長いランダム文字列（Cookie の HMAC-SHA256 署名鍵）

※ HTTP リバースプロキシ配下で動かす場合、`X-Robots-Tag: noindex, nofollow, noarchive` および `/robots.txt` (`Disallow: /`) が自動で有効になります。

## 3. 夫婦 2 端末での共有とバックアップ
- **GitHub Pages 運用時**: 各端末のブラウザ内に保存された「行きたい」「行った」「クイズ進捗」を、**「保存」または「設定」画面の「パートナーへ同期リンクを送る」** から URL ハッシュ（`#/saved?sync=...`）として書き出し、LINE 等で共有して開くだけで重複なく統合できます（ハッシュフラグメントはサーバーログへ送信されません）。
- **Node.js サーバー運用時**: `data/state/couple-state.json` にアトミック書き込みでリアルタイム共有されます。
- どちらのモードでも「保存」または「設定」の「JSONバックアップ」から `gokinjo-portal-backup.json` をダウンロードできます。

## 4. 新店と終了イベントの自動整理
- **イベント**: `endsAt` が現在時刻（ロンドン時間）を過ぎたものは自動整理され、通常一覧からは外れて横断検索でのみ「終了」ラベル付きで参照できます。
- **新店**: `openedOn` から 90 日を超過した店舗は `partitionOpeningsBy90Days` により「新店」一覧から外れます。
- **継続案件**: 行方不明者情報などの `isOngoing: true` アラートは `resolved: true` が確認されるまで自動削除されません。
