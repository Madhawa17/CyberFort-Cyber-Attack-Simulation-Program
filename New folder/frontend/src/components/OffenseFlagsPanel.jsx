import React, { useState } from "react";

export function OffenseFlagsPanel({ status, onSubmitFlag, onCopyText }) {
  const [flagToken, setFlagToken] = useState("");
  const [feedback, setFeedback] = useState(null);

  const flags = status.flags || [];
  const capturedCount = flags.filter((f) => f.captured).length;
  const pct = status.maxScore ? Math.round((status.score / status.maxScore) * 100) : 0;
  const reconCmd = `nmap -sC -sV ${status.targetIp}`;

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (!flagToken.trim()) return;
    const res = await onSubmitFlag({ token: flagToken });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) setFlagToken("");
  }

  return (
    <aside className="lesson-panel" aria-label="Offense objectives and flags">
      <div className="lesson-panel__head">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="kinetic-heading kinetic-heading--accent" style={{ fontSize: 13 }}>
            Offense Objectives
          </span>
          <span className="mono" style={{ fontSize: 11, color: "var(--text-secondary)" }}>
            {capturedCount} / {flags.length} flags
          </span>
        </div>

        <div
          style={{
            height: 7,
            marginTop: 10,
            borderRadius: 99,
            background: "var(--bg-terminal)",
            border: "1px solid var(--border-subtle)",
            overflow: "hidden"
          }}
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            style={{
              width: `${pct}%`,
              height: "100%",
              background: "linear-gradient(90deg, var(--accent-400), var(--success-400))",
              transition: "width 220ms ease"
            }}
          />
        </div>
      </div>

      <div className="lesson-panel__body">
        <div className="cmd-block">
          <div className="cmd-block__head">
            <span>Starter Recon (from Kali)</span>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => onCopyText(reconCmd)}
            >
              Copy
            </button>
          </div>
          <pre className="cmd-block__pre">{reconCmd}</pre>
        </div>

        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "flex",
            flexDirection: "column",
            gap: 8
          }}
        >
          {flags.map((flag) => (
            <li key={flag.id} className={`flag-item ${flag.captured ? "is-captured" : ""}`}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  {flag.captured ? "✓ " : "○ "}
                  {flag.label}
                </div>
                <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  {flag.path}
                </div>
              </div>
              {flag.captured ? (
                <span className="mono" style={{ fontSize: 12, color: "var(--success-300)", fontWeight: 700 }}>
                  {flag.points} pts · Captured
                </span>
              ) : (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => onSubmitFlag({ flagId: flag.id })}
                >
                  {flag.points} pts · Capture
                </button>
              )}
            </li>
          ))}
        </ul>

        <form onSubmit={handleFormSubmit} style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="offense-flag-input" style={{ fontSize: 12, fontWeight: 600 }}>
            Submit captured flag token
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="offense-flag-input"
              type="text"
              className="input-mono"
              value={flagToken}
              onChange={(e) => setFlagToken(e.target.value)}
              placeholder="CF{...}"
            />
            <button type="submit" className="btn btn--primary">
              Submit
            </button>
          </div>
          {feedback && (
            <div
              role="status"
              style={{
                fontSize: 12,
                color: feedback.ok ? "var(--success-300)" : "var(--danger-300)"
              }}
            >
              {feedback.message}
            </div>
          )}
        </form>
      </div>
    </aside>
  );
}
