import React, { useState } from "react";

export function Footer({
  apiConnected,
  onNavigate,
  onOpenStage,
  onSpawnBox
}) {
  const [region, setRegion] = useState("English (US)");

  return (
    <footer className="cp-footer" aria-label="CyberFort site footer">
      <div className="cp-footer__inner">
        {/* Top Social / Community Row (matches Cyberpunk.net footer) */}
        <div className="cp-footer__social">
          <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)", letterSpacing: "0.08em" }}>
            FIND OPERATIVES ON
          </span>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {["DISCORD", "GITHUB", "YOUTUBE", "X / FEED", "TWITCH"].map((net) => (
              <span key={net} className="badge badge--os" style={{ fontSize: 10.5 }}>
                {net}
              </span>
            ))}
          </div>
          <div className="cp-telemetry-strip" style={{ fontSize: 10.5 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: apiConnected ? "var(--success-400)" : "var(--warning-400)",
                display: "inline-block"
              }}
            />
            <span>FLASK ENGINE: {apiConnected ? "ONLINE" : "OFFLINE"}</span>
          </div>
        </div>

        {/* Navigation Pillars */}
        <div className="cp-footer__grid">
          <div>
            <div className="cyber-brand" style={{ marginBottom: 10 }}>
              <span className="cyber-brand__main">
                CYBER<span>FORT</span>
              </span>
              <span className="cyber-brand__sub">RANGE // ACADEMY</span>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)", maxWidth: 320 }}>
              Hands-on blue-team &amp; red-team cyber range training inside isolated virtual
              machines streamed live to your browser.
            </p>
          </div>

          <div className="cp-footer__col">
            <h4>THE RANGE</h4>
            <button type="button" onClick={() => onNavigate("home")}>Home Showcase</button>
            <button type="button" onClick={() => onNavigate("range")}>All Target Boxes (6)</button>
            <button type="button" onClick={() => onSpawnBox("bulwark")}>Defense Lab · Bulwark</button>
            <button type="button" onClick={() => onSpawnBox("nightjar")}>Offense Lab · Nightjar</button>
          </div>

          <div className="cp-footer__col">
            <h4>ACADEMY &amp; GROWTH</h4>
            <button type="button" onClick={() => onNavigate("growth")}>My Growth &amp; Pending</button>
            <button type="button" onClick={() => onOpenStage("video-flood")}>Video: Packet Floods</button>
            <button type="button" onClick={() => onOpenStage("reading-netsh")}>Firewall Reference + Quiz</button>
            <button type="button" onClick={() => onNavigate("stage1")}>Stage 1 Beginner Drills</button>
          </div>

          <div className="cp-footer__col">
            <h4>SYSTEM &amp; LANGUAGE</h4>
            <button type="button" onClick={() => onNavigate("design")}>Design System &amp; States</button>
            <select
              aria-label="Select region language"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="input-mono"
              style={{ width: 155, height: 32, fontSize: 11.5, marginTop: 4 }}
            >
              <option value="English (US)">English (US)</option>
              <option value="English (EU)">English (EU)</option>
              <option value="Polski">Polski</option>
              <option value="日本語">日本語</option>
            </select>
          </div>
        </div>

        {/* Cyan Legal / Policy Bar + Studio Stack Badges */}
        <div className="cp-footer__legal">
          <span>Terms of Range Use</span>
          <span>Privacy Policy</span>
          <span>Isolated Lab Safety Rules</span>
          <span>Instructor Portal</span>
          <span>Cookie Declaration</span>
        </div>

        <div className="cp-footer__bottom">
          <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
            © 2026 CYBERFORT ACADEMY // ALL RIGHTS RESERVED · {region.toUpperCase()}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <span className="badge badge--os">noVNC LIVE STREAM</span>
            <span className="badge badge--os">KALI + WIN10 VMS</span>
            <span className="badge badge--os">PYTHON FLASK API</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
