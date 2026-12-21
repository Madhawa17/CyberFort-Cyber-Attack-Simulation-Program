import React, { useEffect, useState } from "react";
import { rangeApi } from "../api/rangeApi";

// Icons + labels for each event type in a session's timeline.
const EVENT_META = {
  spawn: { icon: "⬢", label: "VM spawned", color: "var(--accent-400)" },
  attack_start: { icon: "⚠", label: "Flood launched", color: "var(--danger-400)" },
  attack_stop: { icon: "■", label: "Flood ended", color: "var(--text-muted)" },
  checkpoint_solved: { icon: "◎", label: "Attacker IP identified", color: "var(--cyber-cyan)" },
  mitigation_detected: { icon: "✓", label: "Firewall block confirmed", color: "var(--success-300)" },
  session_stop: { icon: "⏻", label: "Lab ended", color: "var(--text-muted)" }
};

const OUTCOME_BADGE = {
  mitigated: { cls: "badge--defense", text: "HELD" },
  timeout: { cls: "badge--hard", text: "TIMED OUT" },
  stopped: { cls: "badge--os", text: "STOPPED" },
  running: { cls: "badge--medium", text: "LIVE" }
};

function fmtSecs(s) {
  if (s == null) return "—";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${r.toString().padStart(2, "0")}s`;
}

function fmtTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso + (iso.endsWith("Z") ? "" : "Z"));
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
  });
}

function StatCard({ label, value, sub, accent }) {
  return (
    <div className="ds-card" style={{ padding: 16, minWidth: 0 }}>
      <div className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: ".06em" }}>
        {label}
      </div>
      <div className="mono" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1, marginTop: 4, color: accent || "var(--text-primary)" }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

export function OpsLogScreen({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [board, setBoard] = useState([]);
  const [available, setAvailable] = useState(true);
  const [openId, setOpenId] = useState(null);

  async function load() {
    try {
      const [s, h, l] = await Promise.all([
        rangeApi.getStats(),
        rangeApi.getHistory(),
        rangeApi.getLeaderboard()
      ]);
      setStats(s && s.available ? s : null);
      setSessions(h.sessions || []);
      setBoard(l.leaderboard || []);
      setAvailable((s && s.available) || h.available !== false);
    } catch {
      setAvailable(false);
    }
  }

  useEffect(() => {
    load();
    const id = window.setInterval(load, 4000); // reflects live runs as they land
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="opslog-screen">
      <div className="page-container" style={{ paddingTop: 28, paddingBottom: 48 }}>
        {/* ---- header ---- */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
          <div>
            <div className="mono" style={{ fontSize: 11, color: "var(--cyber-cyan)" }}>
              // SECTOR_03 · PERSISTENT OPERATIONS RECORD
            </div>
            <h1 className="kinetic-heading kinetic-heading--accent" style={{ margin: "4px 0 2px", fontSize: 30 }}>
              Attack Operations Log
            </h1>
            <p style={{ color: "var(--text-secondary)", fontSize: 13.5, margin: 0, maxWidth: 640 }}>
              Every spawn of the live DoS lab is recorded to a SQLite database on the
              CyberFort host — the attack timeline, how fast the flood was blocked, and
              the final score. This dashboard reads straight from that store.
            </p>
          </div>
          <span className="mono" style={{ fontSize: 11, color: available ? "var(--success-300)" : "var(--danger-300)" }}>
            {available ? "● DB CONNECTED · cyberfort.db" : "● DB OFFLINE"}
          </span>
        </div>

        {/* ---- stat cards ---- */}
        {stats && (
          <div className="opslog-stats" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 24 }}>
            <StatCard label="Total runs" value={stats.totalSessions} sub={`${stats.totalEvents} events logged`} />
            <StatCard label="Success rate" value={`${stats.successRate}%`} sub={`${stats.mitigated} floods held`} accent="var(--success-300)" />
            <StatCard label="Best score" value={stats.bestScore} sub={`avg ${stats.avgScore} pts`} accent="var(--accent-400)" />
            <StatCard label="Fastest block" value={fmtSecs(stats.fastestBlockSecs)} sub={stats.avgBlockSecs != null ? `avg ${fmtSecs(stats.avgBlockSecs)}` : "no blocks yet"} accent="var(--cyber-cyan)" />
            <StatCard label="Peak flood" value={stats.peakPps.toLocaleString()} sub="packets / sec" accent="var(--danger-400)" />
          </div>
        )}

        <div className="opslog-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 20, alignItems: "start" }}>
          {/* ---- sessions table ---- */}
          <section className="ds-card" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-subtle)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 14 }}>Recent Lab Runs</strong>
              <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>{sessions.length} records</span>
            </div>

            {sessions.length === 0 ? (
              <div style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)", fontSize: 13 }}>
                No runs recorded yet. Spawn the Bulwark lab and the run will appear here.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="opslog-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: "left", color: "var(--text-muted)", fontSize: 11 }}>
                      <th style={{ padding: "8px 16px", fontWeight: 600 }}>Operative</th>
                      <th style={{ padding: "8px 10px", fontWeight: 600 }}>Started</th>
                      <th style={{ padding: "8px 10px", fontWeight: 600 }}>Block time</th>
                      <th style={{ padding: "8px 10px", fontWeight: 600 }}>Score</th>
                      <th style={{ padding: "8px 16px", fontWeight: 600 }}>Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((s) => {
                      const badge = OUTCOME_BADGE[s.outcome] || OUTCOME_BADGE.stopped;
                      const open = openId === s.id;
                      return (
                        <React.Fragment key={s.id}>
                          <tr
                            onClick={() => setOpenId(open ? null : s.id)}
                            style={{ borderTop: "1px solid var(--border-subtle)", cursor: "pointer", background: open ? "var(--bg-surface)" : "transparent" }}
                          >
                            <td style={{ padding: "10px 16px", fontWeight: 600 }}>
                              <span style={{ color: "var(--text-muted)", marginRight: 6 }}>{open ? "▾" : "▸"}</span>
                              {s.operative}
                            </td>
                            <td style={{ padding: "10px 10px", color: "var(--text-secondary)" }}>{fmtTime(s.started_at)}</td>
                            <td style={{ padding: "10px 10px" }} className="mono">{fmtSecs(s.block_secs)}</td>
                            <td style={{ padding: "10px 10px" }} className="mono">{s.score}</td>
                            <td style={{ padding: "10px 16px" }}>
                              <span className={`badge ${badge.cls}`}>{badge.text}</span>
                            </td>
                          </tr>
                          {open && (
                            <tr>
                              <td colSpan={5} style={{ padding: "0 16px 14px", background: "var(--bg-surface)" }}>
                                <div className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)", margin: "4px 0 8px" }}>
                                  // EVENT TIMELINE · {s.target_ip} ← {s.attacker_ip}
                                </div>
                                <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                                  {(s.events || []).map((e, i) => {
                                    const meta = EVENT_META[e.event_type] || { icon: "•", label: e.event_type, color: "var(--text-muted)" };
                                    return (
                                      <li key={i} style={{ display: "flex", alignItems: "baseline", gap: 10, fontSize: 12.5 }}>
                                        <span style={{ color: meta.color, width: 16, textAlign: "center" }}>{meta.icon}</span>
                                        <span className="mono" style={{ color: "var(--text-muted)", fontSize: 11, minWidth: 128 }}>{fmtTime(e.ts)}</span>
                                        <span>{e.detail || meta.label}{e.pps ? ` · ${e.pps.toLocaleString()} pps` : ""}</span>
                                      </li>
                                    );
                                  })}
                                </ol>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ---- leaderboard ---- */}
          <section className="ds-card" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-subtle)" }}>
              <strong style={{ fontSize: 14 }}>Defender Leaderboard</strong>
              <div className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)", marginTop: 2 }}>
                top held runs · score, then fastest block
              </div>
            </div>
            {board.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)", fontSize: 13 }}>
                No successful defenses recorded yet.
              </div>
            ) : (
              <ol style={{ listStyle: "none", margin: 0, padding: 8 }}>
                {board.map((r, i) => (
                  <li key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", borderRadius: 6, background: i < 3 ? "var(--accent-soft)" : "transparent" }}>
                    <span className="mono" style={{ fontSize: 15, fontWeight: 800, width: 22, color: i === 0 ? "var(--accent-400)" : "var(--text-muted)" }}>
                      {i + 1}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{r.operative}</div>
                      <div className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                        blocked in {fmtSecs(r.block_secs)}
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: 15, fontWeight: 800, color: "var(--success-300)" }}>
                      {r.score}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <div style={{ padding: "12px 16px", borderTop: "1px solid var(--border-subtle)" }}>
              <button type="button" className="btn btn--primary btn--sm" style={{ width: "100%" }} onClick={() => onNavigate("range")}>
                Spawn a lab to climb the board ↗
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
