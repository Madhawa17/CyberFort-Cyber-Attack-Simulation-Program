import React from "react";

export function formatTime(totalSeconds) {
  const mins = Math.floor(Math.max(0, totalSeconds) / 60);
  const secs = Math.max(0, totalSeconds) % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function LabHud({ status, elapsedSeconds, onStopAndReset }) {
  const isOffense = status.boxType === "offense";
  const isComplete = status.score >= status.maxScore;

  let chipClass = "status-chip is-stopped";
  let chipText = "Stopped";

  if (isOffense) {
    if (status.boxState === "running") {
      chipClass = "status-chip is-held";
      chipText = "Target: Online";
    } else if (status.boxState === "spawning") {
      chipClass = "status-chip is-waiting";
      chipText = "Booting VM";
    }
  } else if (status.attackStatus === "live") {
    chipClass = "status-chip is-live";
    chipText = "Attack: LIVE";
  } else if (status.attackStatus === "waiting") {
    chipClass = "status-chip is-waiting";
    chipText = "Attack: Waiting";
  } else if (status.attackStatus === "held") {
    chipClass = "status-chip is-held";
    chipText = "Mitigated · Held";
  }

  return (
    <div className="lab-hud" role="region" aria-label="Lab telemetry">
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <span className="cp-telemetry-strip" style={{ fontSize: 10 }}>
          // BOX.{status.boxId?.toUpperCase()}
        </span>
        <h1
          className="kinetic-heading kinetic-heading--accent kinetic-heading--slash cp-glitch-text"
          data-text={status.boxName}
          style={{ margin: 0, fontSize: 24 }}
        >
          {status.boxName}
        </h1>
        <span className={`badge ${isOffense ? "badge--offense" : "badge--defense"}`}>
          {status.boxType}
        </span>
        <span className="badge badge--os">{status.boxOs}</span>
      </div>

      <div className="hud-tiles">
        <div className="hud-tile">
          <span className="hud-tile__lbl">Elapsed</span>
          <span className="hud-tile__val">{formatTime(elapsedSeconds)}</span>
        </div>

        <div className={`hud-tile hud-tile--score ${isComplete ? "is-complete" : ""}`}>
          <span className="hud-tile__lbl">Score</span>
          <span className="hud-tile__val" aria-live="polite">
            {status.score} / {status.maxScore}
          </span>
        </div>

        <div className={chipClass} role="status" aria-live="assertive">
          <span className="status-chip__dot" aria-hidden="true" />
          <span>{chipText}</span>
        </div>

        <button
          type="button"
          className="btn btn--danger btn--sm"
          onClick={onStopAndReset}
        >
          Stop &amp; reset box
        </button>
      </div>
    </div>
  );
}
