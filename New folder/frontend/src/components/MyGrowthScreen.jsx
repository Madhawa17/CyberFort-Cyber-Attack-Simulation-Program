import React, { useState } from "react";

export function MyGrowthScreen({
  growth,
  onSpawnBox,
  onOpenStage,
  onNavigate
}) {
  const [tab, setTab] = useState("all"); // all | in_progress | pending | completed

  const courses = growth?.courses || [];
  const skills = growth?.skills || [];
  const weeklyXp = growth?.weeklyXp || [140, 210, 185, 290, 240, 320, 190];
  const days = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

  const inProgressCount = courses.filter((c) => c.status === "in_progress").length;
  const pendingCount = courses.filter((c) => c.status === "pending").length;
  const completedCount = courses.filter((c) => c.status === "completed").length;

  const visibleCourses =
    tab === "all" ? courses : courses.filter((c) => c.status === tab);

  function launchCourse(c) {
    if (c.boxId) {
      onSpawnBox(c.boxId);
    } else if (c.actionView) {
      onNavigate(c.actionView);
    } else if (c.actionStage) {
      onOpenStage(c.actionStage);
    }
  }

  return (
    <div className="page-container">
      {/* Operative Growth Banner */}
      <div
        className="range-hero range-hero--split"
        style={{
          backgroundImage:
            "linear-gradient(95deg, rgba(4, 5, 7, 0.97) 0%, rgba(11, 13, 19, 0.9) 62%, rgba(0, 240, 255, 0.12) 100%), url(/assets/hero-range-banner.jpg)"
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className="hazard-tag">/// MY GROWTH // OPERATIVE RECORD</span>
            <span className="cp-telemetry-strip">{growth?.rank || "NET-SENTINEL · TIER 02"}</span>
          </div>
          <h1
            className="kinetic-heading kinetic-heading--accent kinetic-heading--slash"
            style={{ display: "block", fontSize: 34, margin: "10px 0 8px" }}
          >
            Skill Matrix &amp; Course Progression
          </h1>
          <p style={{ margin: "0 0 16px", color: "var(--text-secondary)", maxWidth: 620 }}>
            Track active labs, pending courses queued in your specialization, and hands-on
            competency scores across Blue Team and Red Team tracks.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn btn--primary" onClick={() => onOpenStage("lab-defense")}>
              Resume Active Course ↗
            </button>
            <button type="button" className="btn btn--secondary" onClick={() => onNavigate("range")}>
              Browse All Range Boxes →
            </button>
          </div>
        </div>

        <div className="hero-progress">
          <div className="mono" style={{ fontSize: 11, color: "var(--cyber-cyan)", fontWeight: 700 }}>
            OPERATIVE TELEMETRY
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
            <div className="hud-tile">
              <span className="hud-tile__lbl">Total XP</span>
              <span className="hud-tile__val" style={{ color: "var(--accent-400)" }}>
                {(growth?.xp || 1420).toLocaleString()}
              </span>
            </div>
            <div className="hud-tile">
              <span className="hud-tile__lbl">Streak</span>
              <span className="hud-tile__val" style={{ color: "var(--success-300)" }}>
                {growth?.streakDays || 6} Days
              </span>
            </div>
            <div className="hud-tile">
              <span className="hud-tile__lbl">Pending</span>
              <span className="hud-tile__val" style={{ color: "var(--warning-300)" }}>
                {pendingCount} Courses
              </span>
            </div>
            <div className="hud-tile">
              <span className="hud-tile__lbl">Completed</span>
              <span className="hud-tile__val">{completedCount} Cleared</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Growth Layout: Enrolled & Pending Courses + Skill Matrix */}
      <div className="growth-grid">
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
            <h2 className="kinetic-heading kinetic-heading--white" style={{ margin: 0, fontSize: 22 }}>
              Enrolled &amp; Pending Courses
            </h2>

            <div style={{ display: "inline-flex", background: "var(--bg-surface)", padding: 3, border: "1px solid var(--border-default)", gap: 2 }}>
              {[
                { id: "all", label: `All (${courses.length})` },
                { id: "in_progress", label: `In Progress (${inProgressCount})` },
                { id: "pending", label: `Pending (${pendingCount})` },
                { id: "completed", label: `Completed (${completedCount})` }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`btn btn--sm ${tab === item.id ? "btn--primary" : "btn--ghost"}`}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {visibleCourses.map((course) => {
              const isPending = course.status === "pending";
              const isDone = course.status === "completed";

              return (
                <article
                  key={course.id}
                  className="ds-card"
                  style={{
                    borderLeft: `4px solid ${
                      isDone
                        ? "var(--success-400)"
                        : isPending
                        ? "var(--warning-400)"
                        : "var(--accent-400)"
                    }`
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14, flexWrap: "wrap" }}>
                    <div style={{ flex: 1, minWidth: 240 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                        <span
                          className={`badge ${
                            isDone ? "badge--easy" : isPending ? "badge--medium" : "badge--defense"
                          }`}
                        >
                          {isDone ? "Completed" : isPending ? "Pending" : "In Progress"}
                        </span>
                        <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                          {course.instructor}
                        </span>
                      </div>

                      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{course.title}</h3>
                      <div className="mono" style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        Target: {course.target} · Est. remaining: {course.hoursLeft}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`btn btn--sm ${isPending ? "btn--secondary" : "btn--primary"}`}
                      onClick={() => launchCourse(course)}
                    >
                      {isDone ? "Review ✓" : isPending ? "Start Pending Course ↗" : "Resume ↗"}
                    </button>
                  </div>

                  <div style={{ marginTop: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 4 }} className="mono">
                      <span style={{ color: "var(--text-muted)" }}>PROGRESS</span>
                      <span style={{ color: isDone ? "var(--success-300)" : "var(--accent-400)" }}>
                        {course.progress}%
                      </span>
                    </div>
                    <div className="pbar" style={{ margin: 0, height: 6 }}>
                      <div className="pbar-fill" style={{ width: `${course.progress}%` }} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Right: Skill Matrix + Weekly XP Activity Wall */}
        <aside style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="ds-card">
            <div className="ds-card__label">// SKILL DOMAIN MATRIX</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {skills.map((sk) => (
                <div key={sk.name}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                    <span>{sk.name}</span>
                    <span className="mono" style={{ color: "var(--cyber-cyan)" }}>{sk.pct}%</span>
                  </div>
                  <div className="pbar" style={{ margin: 0, height: 6 }}>
                    <div className="pbar-fill" style={{ width: `${sk.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="ds-card">
            <div className="ds-card__label">// 7-DAY XP OUTPUT WALL</div>
            <div className="cp-mini-wall">
              {weeklyXp.map((val, idx) => {
                const heightPct = Math.min(100, Math.round((val / 350) * 100));
                return (
                  <div key={days[idx]} className="cp-mini-wall__col" title={`${days[idx]}: ${val} XP`}>
                    <div className="cp-mini-wall__track">
                      <div className="cp-mini-wall__fill" style={{ height: `${heightPct}%` }} />
                    </div>
                    <span className="mono" style={{ fontSize: 10, color: "var(--text-muted)" }}>
                      {days[idx]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="ds-card">
            <div className="ds-card__label">// OPERATIVE CLEARANCES</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <span className="badge badge--easy">✓ Stage 1 Graduate</span>
              <span className="badge badge--defense">⚡ Packet Hunter</span>
              <span className="badge badge--os">⏳ Firewall Master (Pending)</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
