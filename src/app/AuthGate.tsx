import { useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { api } from "../lib/api.ts";

interface Props {
  onSuccess: () => void;
}

export function AuthGate({ onSuccess }: Props) {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.login(passcode);
      onSuccess();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-shell" style={{ paddingTop: "64px", maxWidth: "420px" }}>
      <form className="card card-stack" onSubmit={handleSubmit}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Lock size={20} color="var(--accent)" />
          <h1 className="serif" style={{ fontSize: "1.3rem" }}>ご近所ポータル — 認証</h1>
        </div>
        <p style={{ fontSize: "14px", color: "var(--ink-muted)" }}>
          個人用ポータルです。設定されたパスコードを入力してください。
        </p>
        <input
          type="password"
          className="input-field"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          placeholder="パスコード"
          autoFocus
        />
        {error && <p style={{ fontSize: "13px", color: "var(--danger)" }}>{error}</p>}
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "確認中..." : "開く"}
        </button>
      </form>
    </main>
  );
}
