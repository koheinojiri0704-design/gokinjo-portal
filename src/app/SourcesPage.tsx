import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, ExternalLink, XCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { PipelineMeta } from "../../lib/types.ts";
import { api } from "../lib/api.ts";
import { formatLondonDateTime } from "../../lib/time.ts";
import photoCredits from "../../data/photo-credits.json";

export function SourcesPage() {
  const navigate = useNavigate();
  const [meta, setMeta] = useState<PipelineMeta | null>(null);
  const [sources, setSources] = useState<{ name: string; urls: string[]; latestFetchedAt: string }[]>([]);

  useEffect(() => {
    api.getSources().then((r) => {
      setMeta(r.meta);
      setSources(r.sources);
    }).catch(() => {});
  }, []);

  return (
    <main className="app-shell" style={{ paddingTop: "14px", paddingBottom: "28px" }}>
      <button type="button" className="btn" onClick={() => navigate(-1)} style={{ marginBottom: "12px" }}>
        <ArrowLeft size={16} /> 戻る
      </button>

      <h1 className="serif" style={{ fontSize: "1.5rem", marginBottom: "8px" }}>
        出典一覧と更新状況
      </h1>
      <p style={{ fontSize: "14px", color: "var(--ink-muted)", marginBottom: "14px" }}>
        すべての情報について、確認した公式ページ URL と取得日時（Europe/London）を記録しています。
      </p>

      {meta && (
        <section className="section-block" style={{ marginTop: "8px" }}>
          <div className="section-head">
            <h2 className="section-title">日次パイプライン状態</h2>
          </div>
          <div className="card card-stack" style={{ gap: "8px" }}>
            <div style={{ fontSize: "13px" }}>
              最終実行: {formatLondonDateTime(meta.lastRunAt)}（前回成功:{" "}
              {meta.lastSuccessfulRunAt ? formatLondonDateTime(meta.lastSuccessfulRunAt) : "—"}）
            </div>
            {meta.sources.map((s) => (
              <div
                key={s.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "13px",
                  paddingTop: "6px",
                  borderTop: "1px solid var(--border)"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  {s.ok ? <CheckCircle2 size={15} color="var(--ok)" /> : <XCircle size={15} color="var(--danger)" />}
                  <span>{s.name}</span>
                </div>
                <span style={{ color: "var(--ink-muted)" }}>
                  {s.itemCount}件 / {s.lastSuccessAt ? formatLondonDateTime(s.lastSuccessAt) : "未成功"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section-block">
        <div className="section-head">
          <h2 className="section-title">登録出典一覧 ({sources.length})</h2>
        </div>
        <div className="card-stack">
          {sources.map((s) => (
            <article key={s.name} className="card">
              <div style={{ fontWeight: 700, fontSize: "14px" }}>{s.name}</div>
              <div style={{ fontSize: "12px", color: "var(--ink-muted)", marginTop: "2px" }}>
                最新確認: {formatLondonDateTime(s.latestFetchedAt)}
              </div>
              <div style={{ marginTop: "6px", display: "flex", flexDirection: "column", gap: "4px" }}>
                {s.urls.map((u) => (
                  <a
                    key={u}
                    href={u}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: "12px", wordBreak: "break-all", display: "inline-flex", alignItems: "center", gap: "4px" }}
                  >
                    <span>{u}</span>
                    <ExternalLink size={11} />
                  </a>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section-block">
        <details className="card">
          <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "14px" }}>
            掲載写真クレジット一覧（Wikimedia Commons / {photoCredits.length}件）
          </summary>
          <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "12px", color: "var(--ink-muted)" }}>
            {photoCredits.map((c) => (
              <div key={c.slug} style={{ borderTop: "1px solid var(--border)", paddingTop: "6px" }}>
                <div style={{ color: "var(--ink)", fontWeight: 600 }}>{c.label}</div>
                <div>
                  Photo: {c.author} ({c.license}) ·{" "}
                  <a href={c.commonsUrl} target="_blank" rel="noopener noreferrer">
                    Wikimedia Commons ↗
                  </a>
                </div>
              </div>
            ))}
          </div>
        </details>
      </section>
    </main>
  );
}
