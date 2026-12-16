import React, { useState } from "react";

export function RangeScreen({
  boxes,
  onSpawnBox,
  onOpenStage1,
  onResumeActiveLab,
  onJumpToModule,
  mitigated,
  completedIds = []
}) {
  const [filter, setFilter] = useState("all");
  const [diffFilter, setDiffFilter] = useState("all");
  const [search, setSearch] = useState("");

  const visibleBoxes = boxes.filter((b) => {
    if (filter !== "all" && b.type !== filter) return false;
    if (diffFilter !== "all" && b.difficulty !== diffFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        b.name.toLowerCase().includes(q) ||
        b.os.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const clearedCount = 8 + (mitigated ? 1 : 0) + (completedIds.includes("video-flood") ? 1 : 0);
  const pct = Math.min(100, Math.round((clearedCount / 12) * 100));

  return (
    <div className="page-container">
      {/* Cyberpunk.net Signature Hero Showcase + Coursera Specialization Card */}
      <section
        className="range-hero range-hero--split"
        style={{
          backgroundImage:
            "linear-gradient(95deg, rgba(4, 5, 7, 0.97) 0%, rgba(11, 13, 19, 0.9) 56%, rgba(11, 13, 19, 0.52) 100%), url(/assets/hero-range-banner.jpg)"
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className="hazard-tag">/// THE RANGE // V.2.077</span>
            <span className="hazard-ticks" aria-hidden="true" />
            <span className="cp-telemetry-strip">SECTOR_02 // ISOLATED_VM_GRID</span>
          </div>

          <h1
            className="kinetic-heading kinetic-heading--accent kinetic-heading--slash cp-glitch-text"
            data-text="Defend Real Machines Under Live Fire"
            style={{ display: "block", fontSize: 38, margin: "12px 0 8px" }}
          >
            Defend Real Machines Under Live Fire
          </h1>

          <p style={{ margin: "0 0 18px", color: "var(--text-secondary)", maxWidth: 640, fontSize: 14.5 }}>
            Isolated Windows and Linux virtual machines streamed live into your browser.
            Watch real packet floods hit the target, trace the attacker, and deploy kernel
            firewall rules — or pivot from Kali to capture flags.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <button type="button" className="btn btn--primary" onClick={onResumeActiveLab}>
              Resume Active Lab: Bulwark ↗
            </button>
            <button type="button" className="btn btn--secondary" onClick={onOpenStage1}>
              Stage 1 Beginner Drills →
            </button>
          </div>
        </div>

        <div className="hero-progress">
          <svg
            width="36"
            height="36"
            viewBox="0 0 48 48"
            fill="none"
            aria-hidden="true"
            style={{ position: "absolute", right: 16, top: 14, opacity: 0.85 }}
          >
            <circle cx="24" cy="24" r="14" stroke="currentColor" style={{ color: "var(--accent-400)" }} strokeWidth="1.5" strokeDasharray="6 3" />
            <path d="M24 2V14M24 34V46M2 24H14M34 24H46" stroke="currentColor" style={{ color: "var(--accent-400)" }} strokeWidth="2" />
            <circle cx="24" cy="24" r="3" fill="var(--danger-500)" />
          </svg>
          <div className="mono" style={{ fontSize: 11, color: "var(--accent-400)", fontWeight: 700 }}>
            CERTIFICATION PROGRESS // {pct}%
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>
            Blue Team &amp; Intrusion Ops
          </div>
          <div className="pbar">
            <div className="pbar-fill" style={{ width: `${pct}%` }} />
          </div>
          <div
            className="mono"
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 11,
              color: "var(--text-muted)"
            }}
          >
            <span>{clearedCount} / 12 Labs Cleared</span>
            <span style={{ color: "var(--success-300)" }}>
              {mitigated ? "Bulwark Cleared ✓" : "Next Exam: Bulwark VM"}
            </span>
          </div>
        </div>
      </section>

      {/* Cyberpunk.net-style 3-Step Operations Strip */}
      <section className="cp-ops-strip" aria-label="How CyberFort works">
        <div className="cp-ops-card">
          <span className="cp-telemetry-strip">01 // PROVISION</span>
          <strong>Spawn Isolated VM</strong>
          <p>Spin up clean Windows 10, Ubuntu, or Kali containers with live noVNC desktop streaming.</p>
        </div>
        <div className="cp-ops-card">
          <span className="cp-telemetry-strip">02 // OBSERVE &amp; BRIEF</span>
          <strong>Coursera-Guided Intel</strong>
          <p>Watch briefings, verify packet flood sources at checkpoints, and review host firewall syntax.</p>
        </div>
        <div className="cp-ops-card">
          <span className="cp-telemetry-strip">03 // EXECUTE</span>
          <strong>Mitigate or Capture Flags</strong>
          <p>Run commands directly on the target desktop — telemetry verifies mitigation automatically.</p>
        </div>
      </section>

      {/* 2-Column Coursera Syllabus Track + Target Box Grid */}
      <div className="range-academy-grid">
        <aside className="range-syllabus-panel" aria-label="Specialization syllabus">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="kinetic-heading kinetic-heading--accent" style={{ fontSize: 13 }}>
              Course Syllabus
            </span>
            <span className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
              4 WEEKS
            </span>
          </div>

          <button
            type="button"
            className="module-item is-done"
            onClick={() => onJumpToModule("video-ports")}
            style={{ width: "100%", textAlign: "left", cursor: "pointer", color: "inherit" }}
          >
            <div className="module-item__meta">
              <span>MODULE 01 · COMPLETED</span>
              <span style={{ color: "var(--success-300)" }}>100%</span>
            </div>
            <div style={{ fontSize: 13, fontWeight: 600 }}>Network Telemetry &amp; Ports</div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 3 }}>
              Video · Reading · Stage-1 Drill
            </div>
          </button>

          <button
            type="button"
            className={`module-item ${mitigated ? "is-done" : "is-current"}`}
            onClick={() => onJumpToModule("lab-defense")}
            style={{ width: "100%", textAlign: "left", cursor: "pointer", color: "inherit" }}
          >
            <div className="module-item__meta">
              <span style={{ color: mitigated ? "var(--success-300)" : "var(--accent-400)" }}>
                MODULE 02 · {mitigated ? "COMPLETED" : "IN PROGRESS"}
              </span>
              <span style={{ color: mitigated ? "var(--success-300)" : "var(--danger-300)" }}>
                {mitigated ? "HELD ✓" : "LIVE LAB"}
              </span>
            </div>
            <div style={{ fontSize: 13, fontWeight: 600 }}>DoS Floods &amp; Host Firewalls</div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 3 }}>
              Video · Quiz · Bulwark VM
            </div>
          </button>

          <button
            type="button"
            className="module-item"
            onClick={() => onSpawnBox("cs-recon")}
            style={{ width: "100%", textAlign: "left", cursor: "pointer", color: "inherit" }}
          >
            <div className="module-item__meta">
              <span>MODULE 03 · COMING SOON</span>
              <span style={{ color: "var(--cyber-cyan)" }}>OFFENSE</span>
            </div>
            <div style={{ fontSize: 13, fontWeight: 600 }}>Kali Recon &amp; Flag Capture</div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 3 }}>
              nmap Enumeration · Nightjar VM
            </div>
          </button>

          <button
            type="button"
            className="module-item"
            onClick={() => onSpawnBox("cs-ad")}
            style={{ width: "100%", textAlign: "left", cursor: "pointer", color: "inherit" }}
          >
            <div className="module-item__meta">
              <span>MODULE 04 · COMING SOON</span>
              <span>ROADMAP</span>
            </div>
            <div style={{ fontSize: 13, fontWeight: 600 }}>Active Directory Containment</div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 3 }}>
              Timed Incident Response · Ironclad DC
            </div>
          </button>
        </aside>

        <div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 14
            }}
          >
            <h2 className="kinetic-heading kinetic-heading--white" style={{ margin: 0, fontSize: 22 }}>
              The Range · Select Target Box
            </h2>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <input
                type="search"
                className="input-mono"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter boxes or OS…"
                aria-label="Search target boxes"
                style={{ width: 175, height: 32, fontSize: 12 }}
              />

              <div
                style={{
                  display: "inline-flex",
                  background: "var(--bg-surface)",
                  padding: 3,
                  border: "1px solid var(--border-default)",
                  gap: 2
                }}
                role="group"
                aria-label="Filter boxes by type"
              >
                {[
                  { id: "all", label: `All (${boxes.length})` },
                  { id: "defense", label: "Defense" },
                  { id: "offense", label: "Offense" }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`btn btn--sm ${filter === item.id ? "btn--primary" : "btn--ghost"}`}
                    onClick={() => setFilter(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by difficulty"
                value={diffFilter}
                onChange={(e) => setDiffFilter(e.target.value)}
                className="input-mono"
                style={{ width: 115, height: 32, fontSize: 12 }}
              >
                <option value="all">All Levels</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          {visibleBoxes.length === 0 ? (
            <div className="ds-card" style={{ textAlign: "center", padding: 32 }}>
              <strong>No target boxes match your filters</strong>
              <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>
                Clear your search query or reset filters to view all 6 cyber range boxes.
              </p>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => {
                  setFilter("all");
                  setDiffFilter("all");
                  setSearch("");
                }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="box-grid">
              {visibleBoxes.map((box, index) => {
                const artUrl =
                  box.type === "defense"
                    ? "/assets/box-defense-bulwark.jpg"
                    : "/assets/box-offense-nightjar.jpg";
                const nodeCode = `// NODE_0${index + 1}`;

                return (
                  <article key={box.id} className="box-card">
                    <div
                      className="box-card__art"
                      style={{ backgroundImage: `url(${artUrl})` }}
                    >
                      <span
                        className={`badge ${
                          box.type === "defense" ? "badge--defense" : "badge--offense"
                        }`}
                      >
                        {box.type}
                      </span>
                      <span className="cp-telemetry-strip" style={{ fontSize: 10 }}>
                        {nodeCode}
                      </span>
                      <span className={`badge badge--${box.difficulty}`}>
                        {box.difficulty}
                      </span>
                      {box.comingSoon && (
                        <span
                          className="badge"
                          style={{ background: "rgba(0,0,0,0.6)", color: "var(--text-secondary)", border: "1px solid var(--border-default)" }}
                        >
                          SOON
                        </span>
                      )}
                    </div>

                    <div style={{ padding: 16, flex: 1 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 8,
                          gap: 8
                        }}
                      >
                        <h3
                          className="kinetic-heading kinetic-heading--white"
                          style={{ margin: 0, fontSize: 20 }}
                        >
                          {box.name}
                        </h3>
                        <span className="badge badge--os">{box.os}</span>
                      </div>
                      <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
                        {box.description}
                      </p>
                    </div>

                    <div
                      style={{
                        padding: "12px 16px",
                        borderTop: "1px solid var(--border-subtle)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between"
                      }}
                    >
                      <span className="mono" style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {box.difficulty} · {box.points} pts
                      </span>
                      {box.comingSoon ? (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          disabled
                          title="This lab is on the roadmap — not built yet"
                        >
                          Coming soon
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => onSpawnBox(box.id)}
                        >
                          Spawn ↗
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
