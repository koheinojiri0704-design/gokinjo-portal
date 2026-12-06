import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import type { QuizItem } from "../../lib/types.ts";
import { SourceBadge } from "./SourceBadge.tsx";

interface Props {
  quiz: QuizItem;
  alreadyCorrect?: boolean;
  onAnswered?: (quizId: string, correct: boolean) => void;
}

export function QuizCard({ quiz, alreadyCorrect = false, onAnswered }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const isAnswered = selected !== null;
  const isCorrect = selected === quiz.answerIndex;

  const handleSelect = (idx: number) => {
    if (isAnswered) return;
    setSelected(idx);
    onAnswered?.(quiz.id, idx === quiz.answerIndex);
  };

  return (
    <div className="card">
      <div className="chip-row" style={{ marginBottom: "8px" }}>
        <span className="chip chip-accent">{quiz.category}</span>
        {alreadyCorrect && !isAnswered && <span className="chip chip-ok">正解済み</span>}
      </div>
      <h3 className="serif" style={{ fontSize: "1.1rem", marginBottom: "12px" }}>
        {quiz.question}
      </h3>
      <div className="card-stack" style={{ gap: "8px" }}>
        {quiz.choices.map((choice, idx) => {
          let bg = "var(--surface)";
          let border = "var(--border-strong)";
          if (isAnswered) {
            if (idx === quiz.answerIndex) {
              bg = "var(--ok-soft)";
              border = "var(--ok)";
            } else if (idx === selected) {
              bg = "var(--danger-soft)";
              border = "var(--danger)";
            }
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleSelect(idx)}
              disabled={isAnswered}
              style={{
                textAlign: "left",
                minHeight: "44px",
                padding: "10px 14px",
                borderRadius: "var(--radius-md)",
                border: `1px solid ${border}`,
                background: bg,
                fontSize: "14px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px"
              }}
            >
              <span>
                {idx + 1}. {choice}
              </span>
              {isAnswered && idx === quiz.answerIndex && <CheckCircle2 size={16} color="var(--ok)" aria-hidden="true" />}
              {isAnswered && idx === selected && idx !== quiz.answerIndex && (
                <XCircle size={16} color="var(--danger)" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {isAnswered && (
        <div
          style={{
            marginTop: "12px",
            padding: "12px",
            borderRadius: "var(--radius-sm)",
            background: "var(--surface-muted)",
            fontSize: "14px"
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: "4px", color: isCorrect ? "var(--ok)" : "var(--danger)" }}>
            {isCorrect ? "正解！" : `残念（正解は ${quiz.answerIndex + 1} 番）`}
          </div>
          <p style={{ marginBottom: "8px" }}>{quiz.explanation}</p>
          {quiz.relatedPlaceId && (
            <div style={{ marginBottom: "8px" }}>
              <Link to={`/place/${quiz.relatedPlaceId}`} style={{ fontWeight: 600 }}>
                関連スポットを見る →
              </Link>
            </div>
          )}
          <SourceBadge sources={quiz.sources} />
        </div>
      )}
    </div>
  );
}
