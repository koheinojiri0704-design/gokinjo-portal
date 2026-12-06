# データソースと出典確認方針 (`docs/data-sources.md`)

原則として公式・一次情報のみを掲載し、すべての動的・静的レコードに `sources: [{ name, url, fetchedAt }]` を付与しています。

| 分野 | 主な公式取得先 | 確認・更新方法 |
|---|---|---|
| 鉄道・バス・道路 | TfL Unified API (`api.tfl.gov.uk`) | リアルタイム路線状態、14日先までの計画運休・ストライキ予告、Road Disruptions（Blackwall Tunnel・City 規制）を日次＋画面確認時に取得。 |
| 治安統計 | Police.uk API (`data.police.uk`) | 自宅エリア・職場エリアの公開中心座標（半径 1 マイル）から最新 6 ヶ月分を月次集計。 |
| 安全発表 | City of London Police / Metropolitan Police | Met Police 最新ニュースを日次取得。City of London Police は WAF (`403`) により自動 HTML 取得が拒否される場合があるため、個別記事 URL 確認済みデータを統合して鮮度を維持。 |
| 自宅周辺イベント | Barbican Centre / London Museum | 一覧ページから各イベントの個別公式ページを取得し、`<h1>` と日時記述を確認して登録。 |
| 職場周辺イベント | Leadenhall Market (`wp-json`) | 公式 WordPress REST API から季節催事・ガイドウォーク等を取得し、過去月の記事を除外。 |
| ロンドン必見（エリア C） | 各劇場・会場・Premier League クラブ公式サイト | Savoy / LW Theatres / Hadestown / Sadler's Wells / National Theatre / Somerset House / Chelsea FC / Spurs 公式ページで日時・チケットを確認。 |
| 天気予報 | Open-Meteo UK Met Office (`ukmo_seamless`) | 公開エリア中心座標を使って取得し、15 分間サーバーキャッシュ。 |
| 徒歩分数 | FOSSGIS OSM Foot Routing (`routing.openstreetmap.de/routed-foot`) | `.env` のアンカー座標からサーバー側のみで計算（標準歩行速度 `4.8 km/h` 固定）。 |
| 地図表示 | Esri World Topo Map (`server.arcgisonline.com`, OSM / OS 貢献データ含む) | Leaflet 遅延読込でスポットと一般エリア半径円のみを描画（自宅ピン非表示）。 |
