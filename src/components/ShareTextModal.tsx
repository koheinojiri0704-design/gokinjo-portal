import { useState } from "react";
import { Check, Copy, X } from "lucide-react";

interface Props {
  title: string;
  text: string;
  onClose: () => void;
}

export function ShareTextModal({ title, text, onClose }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <h2 className="serif" style={{ fontSize: "1.2rem" }}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="閉じる">
            <X size={20} />
          </button>
        </div>
        <p style={{ fontSize: "13px", color: "var(--ink-muted)", marginBottom: "10px" }}>
          個人情報保護のため、自宅番地や職場の階数は含まず一般エリア表記（Aldersgate St, EC1A 一帯 / Leadenhall Building 一帯）のみで書き出します。
        </p>
        <textarea className="textarea-field" readOnly value={text} style={{ minHeight: "180px", fontSize: "13px" }} />
        <div style={{ marginTop: "12px", display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <button type="button" className="btn" onClick={onClose}>
            閉じる
          </button>
          <button type="button" className="btn btn-primary" onClick={handleCopy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span>{copied ? "コピーしました" : "テキストをコピー"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
