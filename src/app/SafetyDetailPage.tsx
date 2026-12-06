import { useEffect, useState } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { AlertItem, CommuteLineStatus, CrimeAreaStats } from "../../lib/types.ts";
import { api } from "../lib/api.ts";
import { AlertBanner } from "../components/AlertBanner.tsx";
import { CommuteChips } from "../components/CommuteChips.tsx";
import { CrimeChart } from "../components/CrimeChart.tsx";

export function SafetyDetailPage() {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [lines, setLines] = useState<CommuteLineStatus[]>([]);
  const [stats, setStats] = useState<CrimeAreaStats[]>([]);
  const [selectedArea, setSelectedArea] = useState<"home" | "office">("home");

  useEffect(() => {
    api.getAlerts().then((r) => {
      setAlerts(r.alerts);
      setLines(r.commuteLines);
    }).catch(() => {});
    api.getCrimeStats().then((r) => {
      setStats(r.stats);
    }).catch(() => {});
  }, []);

  const currentStats = stats.find((s) => s.area === selectedArea) ?? stats[0];

  return (
    <main className="app-shell" style={{ paddingTop: "14px", paddingBottom: "24px" }}>
      <button type="button" className="btn" onClick={() => navigate(-1)} style={{ marginBottom: "12px" }}>
        <ArrowLeft size={16} /> 戻る
      </button>

      <h1 className="serif" style={{ fontSize: "1.5rem", marginBottom: "8px" }}>
        安全・交通・治安データ
      </h1>

      <CommuteChips lines={lines} />

      {alerts.length > 0 ? (
        <AlertBanner alerts={alerts} />
      ) : (
        <section className="section-block">
          <div className="card" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <ShieldCheck size={18} color="var(--ok)" />
            <span style={{ fontSize: "14px" }}>現在、重大な安全・交通アラートは発表されていません。</span>
          </div>
        </section>
      )}

      <section className="section-block" aria-label="Police.uk 治安統計">
        <div className="section-head">
          <h2 className="section-title">治安統計グラフ（Police.uk 公式）</h2>
        </div>

        <div className="seg-tabs" style={{ marginBottom: "12px" }}>
          <button
            type="button"
            className={`seg-tab ${selectedArea === "home" ? "active" : ""}`}
            onClick={() => setSelectedArea("home")}
          >
            自宅エリア (Aldersgate)
          </button>
          <button
            type="button"
            className={`seg-tab ${selectedArea === "office" ? "active" : ""}`}
            onClick={() => setSelectedArea("office")}
          >
            職場エリア (Leadenhall)
          </button>
        </div>

        {currentStats ? (
          <CrimeChart stats={currentStats} />
        ) : (
          <div className="card">治安統計を読み込み中...</div>
        )}
      </section>
    </main>
  );
}
