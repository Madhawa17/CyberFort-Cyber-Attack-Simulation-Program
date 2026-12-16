import React, { useState } from "react";

export function CourseSidebar({
  activeStage,
  onSelectStage,
  completedIds,
  attackStatus,
  mitigated,
  boxName,
  boxOs,
  onSelectBoxLab,
  onOpenStage1
}) {
  const [mod1Open, setMod1Open] = useState(true);
  const [mod2Open, setMod2Open] = useState(true);

  const m2DoneCount =
    (completedIds.includes("video-flood") ? 1 : 0) +
    (completedIds.includes("reading-netsh") ? 1 : 0) +
    (mitigated ? 1 : 0);
  const goalDone = Math.min(3, m2DoneCount + (completedIds.includes("video-ports") ? 1 : 0));

  return (
    <aside className="course-sidebar" aria-label="Course syllabus">
      <div className="cp-telemetry-strip" style={{ fontSize: 10 }}>
        // COURSERA_TRACK · 02
      </div>
      <h2 style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.35, margin: 0 }}>
        Network Defense &amp; Live VM Operations
      </h2>

      {/* Coursera "Today's Goal" Card */}
      <div className="goal-card">
        <div className="goal-card__top">
          <span className="goal-card__label">Today&apos;s Goal · {goalDone}/3</span>
          <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <circle cx="14" cy="14" r="9" stroke="currentColor" style={{ color: "var(--accent-400)" }} strokeWidth="1.5" strokeDasharray="4 2" />
            <path d="M14 2V8M14 20V26M2 14H8M20 14H26" stroke="currentColor" style={{ color: "var(--accent-400)" }} strokeWidth="1.5" />
            <circle cx="14" cy="14" r="2.5" fill="var(--danger-500)" />
          </svg>
        </div>
        <p className="goal-card__sub">
          {goalDone >= 3
            ? "Daily target cleared! Week 2 streak locked in."
            : `Complete ${3 - goalDone} more item${3 - goalDone === 1 ? "" : "s"} today to stay on track.`}
        </p>
      </div>

      {/* Module 1 Accordion */}
      <div className="module-group">
        <button
          type="button"
          onClick={() => setMod1Open((o) => !o)}
          style={{
            width: "100%",
            background: "none",
            border: 0,
            padding: 0,
            textAlign: "left",
            color: "inherit",
            cursor: "pointer"
          }}
          aria-expanded={mod1Open}
        >
          <div className="module-group__head">
            <span className="module-group__kicker">Module 1 · Cleared</span>
            <span className="mono" style={{ fontSize: 10.5, color: "var(--success-300)" }}>
              100% {mod1Open ? "▾" : "▸"}
            </span>
          </div>
          <div className="module-group__title">Network Telemetry &amp; Ports</div>
        </button>

        {mod1Open && (
          <div className="syllabus-list">
            <button
              type="button"
              className={`syllabus-item ${completedIds.includes("video-ports") ? "is-done" : ""} ${activeStage === "video-ports" ? "is-active" : ""}`}
              onClick={() => onSelectStage("video-ports")}
            >
              <span className="syllabus-check">{completedIds.includes("video-ports") ? "✓" : "1"}</span>
              <div>
                <div className="syllabus-item__name">Listening Ports &amp; Sockets</div>
                <div className="syllabus-item__meta">Video · 3 min</div>
              </div>
            </button>

            <button
              type="button"
              className={`syllabus-item ${completedIds.includes("reading-firewall") ? "is-done" : ""} ${activeStage === "reading-firewall" ? "is-active" : ""}`}
              onClick={() => onSelectStage("reading-firewall")}
            >
              <span className="syllabus-check">{completedIds.includes("reading-firewall") ? "✓" : "2"}</span>
              <div>
                <div className="syllabus-item__name">Host Firewall Playbook</div>
                <div className="syllabus-item__meta">Reading · 4 min</div>
              </div>
            </button>

            <button
              type="button"
              className="syllabus-item is-done"
              onClick={onOpenStage1}
            >
              <span className="syllabus-check">✓</span>
              <div>
                <div className="syllabus-item__name">Stage 1: Port Inspection Drill</div>
                <div className="syllabus-item__meta">Container Lab · 25 pts</div>
              </div>
            </button>
          </div>
        )}
      </div>

      {/* Module 2 Accordion */}
      <div className="module-group">
        <button
          type="button"
          onClick={() => setMod2Open((o) => !o)}
          style={{
            width: "100%",
            background: "none",
            border: 0,
            padding: 0,
            textAlign: "left",
            color: "inherit",
            cursor: "pointer"
          }}
          aria-expanded={mod2Open}
        >
          <div className="module-group__head">
            <span className="module-group__kicker">
              Module 2 · {mitigated ? "Cleared" : "Active"}
            </span>
            <span className="mono" style={{ fontSize: 10.5, color: "var(--accent-400)" }}>
              {Math.round((m2DoneCount / 3) * 100)}% {mod2Open ? "▾" : "▸"}
            </span>
          </div>
          <div className="module-group__title">DoS Floods &amp; Live Range</div>
        </button>

        {mod2Open && (
          <div className="syllabus-list">
            <button
              type="button"
              className={`syllabus-item ${completedIds.includes("video-flood") ? "is-done" : ""} ${activeStage === "video-flood" ? "is-active" : ""}`}
              onClick={() => onSelectStage("video-flood")}
            >
              <span className="syllabus-check">{completedIds.includes("video-flood") ? "✓" : "1"}</span>
              <div>
                <div className="syllabus-item__name">Anatomy of a Packet Flood</div>
                <div className="syllabus-item__meta">Video Briefing · 2 min</div>
              </div>
            </button>

            <button
              type="button"
              className={`syllabus-item ${completedIds.includes("reading-netsh") ? "is-done" : ""} ${activeStage === "reading-netsh" ? "is-active" : ""}`}
              onClick={() => onSelectStage("reading-netsh")}
            >
              <span className="syllabus-check">{completedIds.includes("reading-netsh") ? "✓" : "2"}</span>
              <div>
                <div className="syllabus-item__name">Windows Firewall (netsh) Guide</div>
                <div className="syllabus-item__meta">Reading + Quiz · 4 min</div>
              </div>
            </button>

            <button
              type="button"
              className={`syllabus-item ${mitigated ? "is-done" : attackStatus === "live" ? "is-live" : ""} ${activeStage === "lab-defense" ? "is-active" : ""}`}
              onClick={() => onSelectBoxLab("bulwark", "lab-defense")}
            >
              <span className="syllabus-check">{mitigated ? "✓" : "!"}</span>
              <div>
                <div className="syllabus-item__name">
                  Live Lab: {boxName || "Bulwark"} ({boxOs || "Win 10"})
                </div>
                <div
                  className="syllabus-item__meta"
                  style={{ color: mitigated ? "var(--success-300)" : "var(--danger-300)" }}
                >
                  {mitigated ? "Mitigated · 100 pts" : "Live VM · 100 pts"}
                </div>
              </div>
            </button>

            <button
              type="button"
              className="syllabus-item"
              onClick={() => onSelectBoxLab("cs-recon", "lab-defense")}
            >
              <span className="syllabus-check">◷</span>
              <div>
                <div className="syllabus-item__name">Offense Lab: Nightjar (Kali)</div>
                <div className="syllabus-item__meta" style={{ color: "var(--text-muted)" }}>
                  Coming soon · 3 Flags
                </div>
              </div>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
