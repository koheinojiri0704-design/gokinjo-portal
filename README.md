# ご近所ポータル（PWA）

ロンドン在住夫婦（自宅: **Aldersgate St, EC1A 一帯** / 職場: **Leadenhall Building 一帯**）のための、ホーム画面から 1 タップで開ける個人専用ご近所情報誌 PWA です。

---

## 1. 技術構成と設計書第13章からの判断事項（第18章）

| 項目 | 採用構成 | 選定・変更理由 |
|---|---|---|
| フロントエンド | React 19 + TypeScript + Vite + `vite-plugin-pwa` (`injectManifest`) | 軽量な初期表示（体感 2 秒以内）とカスタム Service Worker によるオフラインキャッシュ・Push・バッジ制御を両立するため。 |
| スタイリング | Vanilla CSS（CSS Variables によるデザインシステム） | Tailwind ではなく、明朝見出し・生成り紙面調の細罫・ダークモードの写真明度抑制・44px 以上タップ領域を精緻に制御するため（`src/styles/`）。 |
| 地図 | Leaflet + Esri World Topo Map（`React.lazy` 遅延読込） | 初期表示のモバイル性能（第15章）を落とさないよう `LazyMap.tsx` を別チャンクへ分離。商用 API キー不要で公開タイルを利用。 |
| バックエンド | Node.js + Express + TypeScript + `node-cron` + `web-push` | 秘密座標・VAPID 鍵管理・`Europe/London` 基準の定期更新・天気プロキシ・夫婦 2 端末の保存共有状態を同一オリジンで簡潔に運用するため。 |
| 認証・索引防止 | 任意簡易認証（`APP_PASSCODE` / `APP_ACCESS_TOKEN`）＋ `robots.txt` ＋ `X-Robots-Tag: noindex, nofollow` | 個人利用専用のため大げさな認証を省きつつ、公開 URL 運用時は `.env` でパスコード／トークン保護を即有効化可能。 |
| アクセス解析 | **導入しない** | 夫婦 2 人のみの個人利用であり、第15章のプライバシー方針に基づき検索語や行動ログの外部送信・収集を一切行わない。 |
| 歩行時間算出 | FOSSGIS OSM 徒歩ルーティング + Haversine 迂回係数フォールバック（4.8 km/h 固定） | デモ OSRM (`router.project-osrm.org`) は車道一方通行ルートを返すことが判明したため、実歩道対応の `routing.openstreetmap.de/routed-foot` を採用。 |

### iOS Push 通知に関する制約（第11章）
- **iOS 16.4 以降の Safari** で Web Push とアイコンバッジを使うには、Safari の共有メニューから **「ホーム画面に追加」したスタンドアロン PWA として開く** 必要があります。
- 通常ブラウザタブや未対応端末で通知購読ができない場合は、アプリ内の最上部アラート表示＋バッジ代替表示（および設定画面のガイド）で安全情報を確認できる設計としています。
- 夜間（ロンドン時間 `22:00〜07:00`）は、緊急アラートを含め自動 Push 送信を抑止します。

---

## 2. 個人情報非掲載ルール（第3.3章）

1. **自宅住所の非掲載**: UI・HTML・`manifest.webmanifest`・地図・ログ・共有テキストのどこにも自宅の番地・建物名・部屋番号、および職場の階数は記載しません。一般表記の `Aldersgate St, EC1A 一帯` / `Leadenhall Building 一帯` のみを使用します。
2. **座標の隔離**: 正確な自宅・職場座標はサーバー側の `.env` (`HOME_ANCHOR_LAT/LNG`, `OFFICE_ANCHOR_LAT/LNG`) のみに保持し、`.gitignore` によりリポジトリへコミットしません（`.env.example` はダミー座標のみ）。
3. **地図と API**: クライアントにはサーバー側で算出した「徒歩分数と距離帯」のみを返します。地図上のアンカーは公開交差点・地区中心を使った半透明の半径円のみを描画し、正確な自宅ピンは置きません。

---

## 3. セットアップと起動手順

```bash
# 1. 依存インストール
npm install

# 2. 環境変数ファイルを用意（実座標・VAPID鍵・任意パスコードを設定）
cp .env.example .env

# 3. 徒歩分数・日次データ・治安統計を取得
npm run job:walktimes
npm run job:daily
npm run job:police

# 4. 本番PWAビルドとサーバー起動（ポート3000）
npm run build
npm start
```

### 主要 npm スクリプト
- `npm run typecheck`: TypeScript 型検査
- `npm run build`: 本番バンドル・Service Worker (`sw.js`)・`manifest.webmanifest` 生成
- `npm run build:pages`: GitHub Pages 向け静的データバンドル出力 (`export:static`) + Vite ビルド
- `npm test`: Vitest 全スイート（DST/年末年始、徒歩分数、重複排除、空状態UI、通知抑制、夫婦同期リンク、個人情報監査）
- `npm run verify:sources`: 全データの出典・徒歩分数・プライバシー検査（`-- --live` で URL 到達確認）
- `npm run job:daily`: TfL / Police / Barbican / London Museum / Leadenhall / Area C / 新店の日次更新実行
- `npm run job:police`: Police.uk 月次治安統計更新

---

## 4. GitHub Pages 運用とパートナー共有

GitHub Actions（`.github/workflows/deploy-pages.yml`）により、サーバー契約なしで HTTPS の PWA として毎日自動更新・公開できます。

- **自動更新スケジュール**: 毎日ロンドン時間 08:00 / 08:25 前後に公式データ（TfL・Police・イベント・新店）を再取得して GitHub Pages を自動更新します（毎月 1〜3 日には Police.uk 治安統計も更新）。
- **リアルタイム情報**: アプリを開いた時点で、天気予報（Open-Meteo）と TfL 運行状況をブラウザから直接リアルタイム取得します。
- **ホーム画面への追加**: iPhone（Safari → 共有ボタン →「ホーム画面に追加」）または Android（Chrome → メニュー →「ホーム画面に追加」）で、ネイティブアプリのように 1 タップで起動できます。
- **パートナーとの共有・同期**: 同じ公開 URL をパートナーと共有して双方のスマホで使えます。「保存」タブまたは「設定」画面の **「パートナーへ同期リンクを送る」** から、保存した「行きたい」「行った」「クイズ進捗」を 1 タップで安全に統合できます（同期データは URL のハッシュフラグメント `#/saved?sync=...` にのみ載り、サーバーには送信されません）。

---

## 5. 定期運用スケジュール（Node.js サーバーモード / `Europe/London`）

自前サーバーで `npm start` 運用する場合は、`server/scheduler.ts` がロンドン時間基準で自動実行します。
- **毎日 08:00 / 08:25 (`Europe/London`)**: 日次更新パイプライン（08:31 までに当日分を反映）＋条件を満たす場合の朝通知配信
- **毎月1日 09:00 (`Europe/London`)**: Police.uk 月次治安統計の最新月確認・更新
- **天気予報**: 画面表示時にサーバー経由で Open-Meteo（UK Met Office UKV モデル）を取得し、15 分間キャッシュ

詳細は [docs/operations.md](docs/operations.md) と [docs/data-sources.md](docs/data-sources.md) を参照してください。
