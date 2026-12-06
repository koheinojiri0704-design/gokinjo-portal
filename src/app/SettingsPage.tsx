import { useEffect, useState } from "react";
import { ArrowLeft, Bell, Download, Link2, RefreshCw, Share2, Smartphone, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { AnchorId, CoupleState, PipelineMeta, UserRole } from "../../lib/types.ts";
import { api, IS_STATIC_MODE } from "../lib/api.ts";
import { buildAppShareUrl, buildPartnerSyncUrl } from "../lib/coupleSync.ts";
import {
  getCurrentPushSubscription,
  isIosSafariWithoutStandalone,
  subscribeWebPush,
  unsubscribeWebPush
} from "../lib/push.ts";
import {
  applyThemePreference,
  clearAllClientCaches,
  getThemePreference,
  type ThemePreference
} from "../lib/storage.ts";
import { formatLondonDateTime } from "../../lib/time.ts";

interface Props {
  coupleState: CoupleState | null;
  userRole: UserRole;
  onUserRoleChange: (r: UserRole) => void;
  onStateChange: (s: CoupleState) => void;
}

export function SettingsPage({ coupleState, userRole, onUserRoleChange, onStateChange }: Props) {
  const navigate = useNavigate();
  const [theme, setTheme] = useState<ThemePreference>(() => getThemePreference());
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [meta, setMeta] = useState<PipelineMeta | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const shareUrlWithFallback = async (url: string, title: string, text: string, label: string) => {
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        setShareMsg(`${label}を共有しました`);
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard?.writeText(url);
      setShareMsg(`${label}をコピーしました（そのままパートナーへ送信できます）`);
    } catch {
      setShareMsg(url);
    }
  };

  useEffect(() => {
    getCurrentPushSubscription().then((sub) => setPushSubscribed(Boolean(sub)));
    api.getSources().then((r) => setMeta(r.meta)).catch(() => {});
  }, []);

  const handleTheme = (next: ThemePreference) => {
    setTheme(next);
    applyThemePreference(next);
  };

  const handleDefaultAnchor = async (anchor: AnchorId) => {
    const next = await api.updateSettings({ defaultAnchor: anchor });
    onStateChange(next);
  };

  const handleToggleNotif = async (key: "safetyAndTransport" | "fridayHighlight" | "newOpenings") => {
    if (!coupleState) return;
    const next = await api.updateSettings({
      notifications: { [key]: !coupleState.notifications[key] }
    });
    onStateChange(next);
  };

  const handlePushSubscribe = async () => {
    if (pushSubscribed) {
      await unsubscribeWebPush();
      setPushSubscribed(false);
      setPushMessage("この端末のPush通知受信を解除しました");
    } else {
      const res = await subscribeWebPush();
      setPushSubscribed(res.ok);
      setPushMessage(res.ok ? "この端末でPush通知を有効にしました" : res.reason ?? "有効化できませんでした");
    }
  };

  const handleSendTestPush = async () => {
    const res = await fetch("/api/push/test", { method: "POST", credentials: "include" });
    const data = (await res.json()) as { sent?: number };
    setPushMessage(
      data.sent && data.sent > 0
        ? `テスト通知を送信しました（${data.sent}端末）`
        : "Push購読済みの端末がないためアプリ内通知基準で動作します"
    );
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    setStatusMsg(null);
    try {
      await api.manualRefresh();
      const s = await api.getSources();
      setMeta(s.meta);
      setStatusMsg("最新の公式情報を取得しました");
    } catch (e) {
      setStatusMsg(`更新エラー: ${(e as Error).message}`);
    } finally {
      setRefreshing(false);
    }
  };

  const handleClearCache = async () => {
    await clearAllClientCaches();
    setStatusMsg("端末内のキャッシュを削除しました（夫婦共有の保存リストはサーバー側に保持されています）");
  };

  return (
    <main className="app-shell" style={{ paddingTop: "14px", paddingBottom: "28px" }}>
      <button type="button" className="btn" onClick={() => navigate(-1)} style={{ marginBottom: "12px" }}>
        <ArrowLeft size={16} /> 戻る
      </button>

      <h1 className="serif" style={{ fontSize: "1.5rem", marginBottom: "12px" }}>
        設定・データ管理
      </h1>

      {/* 利用者・既定アンカー・徒歩前提 */}
      <section className="card card-stack" style={{ gap: "14px" }}>
        <div>
          <div className="small-caps" style={{ marginBottom: "6px" }}>この端末の利用者</div>
          <div className="chip-row">
            <button type="button" className={`filter-btn ${userRole === "husband" ? "active" : ""}`} onClick={() => onUserRoleChange("husband")}>
              自分
            </button>
            <button type="button" className={`filter-btn ${userRole === "wife" ? "active" : ""}`} onClick={() => onUserRoleChange("wife")}>
              香織
            </button>
          </div>
        </div>

        <div>
          <div className="small-caps" style={{ marginBottom: "6px" }}>既定の表示アンカー</div>
          <div className="chip-row">
            <button
              type="button"
              className={`filter-btn ${(coupleState?.defaultAnchor ?? "home") === "home" ? "active" : ""}`}
              onClick={() => handleDefaultAnchor("home")}
            >
              自宅（Aldersgate St, EC1A 一帯）
            </button>
            <button
              type="button"
              className={`filter-btn ${coupleState?.defaultAnchor === "office" ? "active" : ""}`}
              onClick={() => handleDefaultAnchor("office")}
            >
              職場（Leadenhall Building 一帯）
            </button>
          </div>
        </div>

        <div style={{ padding: "10px 12px", background: "var(--surface-muted)", borderRadius: "var(--radius-sm)", fontSize: "13px" }}>
          <strong>徒歩分数の基準:</strong> 標準歩行速度（時速 4.8 km / 分速 80 m）に固定しています。設定での速度変更は行わず、常に同じ基準で比較できます。
        </div>

        <div>
          <div className="small-caps" style={{ marginBottom: "6px" }}>配色（ダークモード対応）</div>
          <div className="chip-row">
            {[
              { id: "auto", label: "端末に合わせる" },
              { id: "light", label: "ライト（生成り）" },
              { id: "dark", label: "ダーク（夜用）" }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={`filter-btn ${theme === t.id ? "active" : ""}`}
                onClick={() => handleTheme(t.id as ThemePreference)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* パートナー共有・ホーム画面追加 */}
      <section className="section-block">
        <div className="section-head">
          <h2 className="section-title">
            <Smartphone size={18} color="var(--accent)" />
            <span>パートナー共有・ホーム画面追加</span>
          </h2>
        </div>
        <div className="card card-stack" style={{ gap: "10px" }}>
          <p style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
            同じ URL を香織さんのスマホでも開くと、いつでも最新の運行状況・おでかけ情報・セール速報を確認できます。iPhone は Safari の「共有ボタン → ホーム画面に追加」、Android は Chrome の「メニュー → ホーム画面に追加」から 1 タップで起動できます。
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                shareUrlWithFallback(
                  buildAppShareUrl(),
                  "ご近所ポータル",
                  "ロンドンおでかけ・イギリス攻略アプリ「ご近所ポータル」（ホーム画面に追加して使えます）",
                  "アプリURL"
                )
              }
            >
              <Share2 size={16} />
              <span>アプリURLを香織へ送る</span>
            </button>
            {coupleState && (
              <button
                type="button"
                className="btn"
                onClick={() =>
                  shareUrlWithFallback(
                    buildPartnerSyncUrl(coupleState),
                    "ご近所ポータル 同期リンク",
                    "このリンクを開くと、保存リスト・行った記録・イギリス攻略進捗をあなたのスマホへ取り込めます。",
                    "保存・攻略同期リンク"
                  )
                }
              >
                <Link2 size={16} />
                <span>保存・攻略リストを同期リンクで送る</span>
              </button>
            )}
          </div>
          {shareMsg && <p style={{ fontSize: "13px", color: "var(--ok)" }}>{shareMsg}</p>}
        </div>
      </section>

      {/* 静かな通知設定 */}
      <section className="section-block">
        <div className="section-head">
          <h2 className="section-title">
            <Bell size={18} color="var(--accent)" />
            <span>通知設定（夜間 22:00〜07:00 は送信しません）</span>
          </h2>
        </div>
        <div className="card card-stack" style={{ gap: "10px" }}>
          <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", minHeight: "40px" }}>
            <span>安全・交通アラート（緊急度「高」のみ・朝1回）</span>
            <input
              type="checkbox"
              checked={coupleState?.notifications.safetyAndTransport ?? true}
              onChange={() => handleToggleNotif("safetyAndTransport")}
              style={{ width: "20px", height: "20px" }}
            />
          </label>
          <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", minHeight: "40px" }}>
            <span>金曜朝の週末ハイライト（最大3件）</span>
            <input
              type="checkbox"
              checked={coupleState?.notifications.fridayHighlight ?? true}
              onChange={() => handleToggleNotif("fridayHighlight")}
              style={{ width: "20px", height: "20px" }}
            />
          </label>
          <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", minHeight: "40px" }}>
            <span>新店情報（既定オフ）</span>
            <input
              type="checkbox"
              checked={coupleState?.notifications.newOpenings ?? false}
              onChange={() => handleToggleNotif("newOpenings")}
              style={{ width: "20px", height: "20px" }}
            />
          </label>

          {IS_STATIC_MODE ? (
            <p style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", fontSize: "13px", color: "var(--ink-muted)" }}>
              GitHub Pages 運用モードでは、GitHub Actions が毎朝ロンドン時間 08:00〜08:30 に公式情報を自動更新し、アプリ起動時に TfL 運行状況と天気予報をリアルタイム取得してホーム画面最上部に重要アラートとバッジを表示します（端末へのサーバープッシュ通知は不要な軽量構成です）。
            </p>
          ) : (
            <>
              <div style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", display: "flex", flexWrap: "wrap", gap: "8px" }}>
                <button type="button" className="btn btn-primary" onClick={handlePushSubscribe}>
                  {pushSubscribed ? "この端末のPush通知を解除" : "この端末でPush通知を有効にする"}
                </button>
                {pushSubscribed && (
                  <button type="button" className="btn" onClick={handleSendTestPush}>
                    テスト通知を送る
                  </button>
                )}
              </div>

              {isIosSafariWithoutStandalone() && (
                <p style={{ fontSize: "13px", color: "var(--warn)" }}>
                  iPhone では Safari の「共有 → ホーム画面に追加」から起動すると Web Push 通知に対応します（通常ブラウザ表示時はアプリ内アラートとバッジ表示で代替します）。
                </p>
              )}
              {pushMessage && <p style={{ fontSize: "13px", color: "var(--ink-muted)" }}>{pushMessage}</p>}
            </>
          )}
        </div>
      </section>

      {/* データ管理・最終更新・キャッシュ */}
      <section className="section-block">
        <div className="section-head">
          <h2 className="section-title">データ更新・出典・バックアップ</h2>
        </div>
        <div className="card card-stack" style={{ gap: "10px" }}>
          <div style={{ fontSize: "14px" }}>
            最終更新日時: {meta?.lastSuccessfulRunAt ? formatLondonDateTime(meta.lastSuccessfulRunAt) : "取得記録なし"} (Europe/London)
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button type="button" className="btn btn-primary" onClick={handleManualRefresh} disabled={refreshing}>
              <RefreshCw size={16} />
              <span>
                {refreshing
                  ? "公式ソースを取得中..."
                  : IS_STATIC_MODE
                    ? "最新データを再取得（天気・TfL・公式情報）"
                    : "今すぐ手動更新"}
              </span>
            </button>
            <Link to="/sources" className="btn">
              出典一覧ページへ
            </Link>
            <button type="button" className="btn" onClick={() => void api.downloadBackup()}>
              <Download size={16} />
              <span>JSONバックアップ</span>
            </button>
            <button type="button" className="btn" onClick={handleClearCache}>
              <Trash2 size={16} />
              <span>端末キャッシュ削除</span>
            </button>
          </div>

          {statusMsg && <p style={{ fontSize: "13px", color: "var(--ok)" }}>{statusMsg}</p>}
        </div>
      </section>
    </main>
  );
}
