import React from "react";

export function DesignSystemScreen({ onTriggerToast, onOpenRange }) {
  return (
    <div className="page-container">
      <div style={{ marginBottom: 22 }}>
        <span className="hazard-tag">/// DESIGN SYSTEM</span>
        <h1
          className="kinetic-heading kinetic-heading--accent"
          style={{ display: "block", fontSize: 30, margin: "8px 0 6px" }}
        >
          Tokens, Components &amp; Annotated States
        </h1>
        <p style={{ margin: 0, color: "var(--text-secondary)" }}>
          React + Python Flask class-driven UI powered by{" "}
          <code className="mono">/api/range/status</code> polling every ~3 seconds.
        </p>
      </div>

      <div style={{ marginBottom: 28 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 17 }}>1. Color Tokens &amp; Controls</h2>
        <div className="ds-grid">
          <div className="ds-card">
            <div className="ds-card__label">Surfaces</div>
            <div className="swatch-row">
              <span className="swatch" style={{ background: "var(--bg-canvas)" }} />
              <span className="mono" style={{ fontSize: 12 }}>--bg-canvas #07080b</span>
            </div>
            <div className="swatch-row">
              <span className="swatch" style={{ background: "var(--bg-surface)" }} />
              <span className="mono" style={{ fontSize: 12 }}>--bg-surface #0d0f15</span>
            </div>
            <div className="swatch-row">
              <span className="swatch" style={{ background: "var(--bg-elevated)" }} />
              <span className="mono" style={{ fontSize: 12 }}>--bg-elevated #141720</span>
            </div>
            <div className="swatch-row">
              <span className="swatch" style={{ background: "var(--bg-terminal)" }} />
              <span className="mono" style={{ fontSize: 12 }}>--bg-terminal #050608</span>
            </div>
          </div>

          <div className="ds-card">
            <div className="ds-card__label">Semantic Accents (Volt &amp; Cyan Modes)</div>
            <div className="swatch-row">
              <span className="swatch" style={{ background: "var(--accent-400)" }} />
              <span className="mono" style={{ fontSize: 12 }}>--accent-400 (Primary Action)</span>
            </div>
            <div className="swatch-row">
              <span className="swatch" style={{ background: "var(--danger-500)" }} />
              <span className="mono" style={{ fontSize: 12 }}>--danger-500 (Under Attack)</span>
            </div>
            <div className="swatch-row">
              <span className="swatch" style={{ background: "var(--success-400)" }} />
              <span className="mono" style={{ fontSize: 12 }}>--success-400 (Held / Solved)</span>
            </div>
          </div>

          <div className="ds-card">
            <div className="ds-card__label">Buttons &amp; Badges</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              <button type="button" className="btn btn--primary btn--sm">Spawn ↗</button>
              <button type="button" className="btn btn--secondary btn--sm">Copy</button>
              <button type="button" className="btn btn--danger btn--sm">Stop &amp; reset</button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <span className="badge badge--defense">Defense</span>
              <span className="badge badge--offense">Offense</span>
              <span className="badge badge--os">Windows 10</span>
              <span className="badge badge--easy">Easy</span>
              <span className="badge badge--medium">Medium</span>
              <span className="badge badge--hard">Hard</span>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 style={{ margin: "0 0 12px", fontSize: 17 }}>2. Annotated System States</h2>
        <div className="ds-grid" style={{ marginBottom: 14 }}>
          <div className="ds-card">
            <div className="ds-card__label">Attack Status Chips</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <div className="status-chip is-waiting"><span className="status-chip__dot" /><span>Attack: Waiting</span></div>
              <div className="status-chip is-live"><span className="status-chip__dot" /><span>Attack: LIVE</span></div>
              <div className="status-chip is-held"><span className="status-chip__dot" /><span>Mitigated · Held</span></div>
              <div className="status-chip is-stopped"><span className="status-chip__dot" /><span>Stopped</span></div>
            </div>
          </div>

          <div className="ds-card">
            <div className="ds-card__label">Task Auto-Detection &amp; Toast</div>
            <div className="detector" style={{ marginBottom: 8 }}>
              <span>⏳</span>
              <span>Waiting for you to do this on the VM — ticks green automatically</span>
            </div>
            <div className="detector is-detected" style={{ marginBottom: 10 }}>
              <span>✓</span>
              <span>Firewall rule detected — attack dropped (+100 pts)</span>
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => onTriggerToast("+25 pts — Attacker IP verified!", "success")}
            >
              Trigger score toast
            </button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="alert-banner alert-banner--attack">
            <div>
              <span className="hazard-tag">/// ALERT</span>
              <strong>Attack is live</strong> — block the source on the target
            </div>
          </div>
          <div className="alert-banner alert-banner--success">
            <div>✓ <strong>Box held</strong> — mitigation detected, inbound flood dropped to 0 pkt/s.</div>
          </div>
          <div className="alert-banner alert-banner--error">
            <div><strong>Failed to start VM</strong> — hypervisor allocation timed out.</div>
          </div>
          <div className="ds-card" style={{ borderStyle: "dashed", textAlign: "center" }}>
            <strong>No active box running</strong>
            <p style={{ margin: "6px 0 12px", fontSize: 13, color: "var(--text-secondary)" }}>
              Select a box from The Range to spin up an isolated VM environment.
            </p>
            <button type="button" className="btn btn--primary btn--sm" onClick={onOpenRange}>
              Browse The Range
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
