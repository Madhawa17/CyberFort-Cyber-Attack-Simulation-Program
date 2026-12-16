import React, { useState } from "react";

const COURSE_CARDS = [
  {
    id: "course-kali",
    tag: "RED TEAM // 3 FLAGS",
    title: "KALI INTRUSION & FLAG CAPTURE",
    meta: "Cmdr. Kurosawa · Nightjar VM",
    img: "/assets/box-offense-nightjar.jpg",
    boxId: "nightjar"
  },
  {
    id: "course-bastion",
    tag: "BLUE TEAM // LINUX",
    title: "LINUX BASTION & SSH HARDENING",
    meta: "Cmdr. Vance · Bastion Gate",
    img: "/assets/box-defense-bulwark.jpg",
    boxId: "bastion-gate"
  },
  {
    id: "course-stage1",
    tag: "ACADEMY // BEGINNER",
    title: "STAGE 1: PORT & PACKET DRILLS",
    meta: "Core Faculty · 3 Containers",
    img: "/assets/video-packet-flood.jpg",
    view: "stage1"
  },
  {
    id: "course-ad",
    tag: "CAPSTONE // HARD",
    title: "ACTIVE DIRECTORY CONTAINMENT",
    meta: "Dr. Takahashi · Ironclad DC",
    img: "/assets/hero-range-banner.jpg",
    boxId: "ironclad-dc"
  }
];

export function HomeScreen({
  status,
  telemetry,
  onNavigate,
  onOpenStage,
  onSpawnBox,
  onNotify
}) {
  const [email, setEmail] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const sectors = [
    {
      code: "SEC_01 // BLUE TEAM",
      name: "BULWARK · WINDOWS 10",
      loadPct: status.mitigated ? 12 : 94,
      metric: status.mitigated ? "0 pkt/s · HELD" : "14,820 pkt/s · FLOOD",
      tone: status.mitigated ? "is-ok" : "is-crit",
      boxId: "bulwark"
    },
    {
      code: "SEC_02 // RED TEAM",
      name: "NIGHTJAR · KALI LINUX",
      loadPct: 68,
      metric: "2,410 pkt/s · 3 FLAGS",
      tone: "is-cyan",
      boxId: "nightjar"
    },
    {
      code: "SEC_03 // HARDENING",
      name: "BASTION GATE · UBUNTU",
      loadPct: 76,
      metric: "4,190 pkt/s · SSH BRUTE",
      tone: "is-warn",
      boxId: "bastion-gate"
    },
    {
      code: "SEC_04 // CAPSTONE",
      name: "IRONCLAD DC · SERVER 2019",
      loadPct: 84,
      metric: "8,940 pkt/s · SMB ENUM",
      tone: "is-crit",
      boxId: "ironclad-dc"
    }
  ];

  function handleDispatchSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !agreed) return;
    setSubscribed(true);
    setEmail("");
    onNotify("Subscribed to CyberFort Intel Dispatch!", "success");
  }

  return (
    <div className="home-root">
      {/* ===================================================================
          BAND 1: SIGNATURE CYBERPUNK YELLOW HERO (matches screenshot top)
          =================================================================== */}
      <section className="cp-ss-hero">
        <div className="cp-ss-hero__art" aria-hidden="true" />
        <div className="page-container cp-ss-hero__inner">
          <div className="cp-laurels" aria-label="Platform highlights">
            <div className="cp-laurel">
              <strong>&ldquo;99.4% PASS RATE&rdquo;</strong>
              <span>BLUE TEAM OPS</span>
            </div>
            <div className="cp-laurel">
              <strong>&ldquo;LIVE NO-VNC VMS&rdquo;</strong>
              <span>ISOLATED RANGE</span>
            </div>
            <div className="cp-laurel">
              <strong>&ldquo;REAL TELEMETRY&rdquo;</strong>
              <span>HANDS-ON SCORING</span>
            </div>
          </div>

          <h1 className="cp-ss-hero__title">
            <span className="cp-glitch-text" data-text="GET THE ULTIMATE">GET THE ULTIMATE</span>
            <br />
            <span className="cp-glitch-text" data-text="CYBERFORT RANGE">CYBERFORT RANGE</span>
            <br />
            <span className="cp-glitch-text" data-text="EXPERIENCE">EXPERIENCE</span>
          </h1>

          <div className="cp-ss-hero__actions">
            <button
              type="button"
              className="cp-hero-btn cp-hero-btn--solid"
              onClick={() => onOpenStage("m1-see-attack")}
            >
              SEE THE ATTACK ↗
            </button>
            <button
              type="button"
              className="cp-hero-btn cp-hero-btn--outline"
              onClick={() => onNavigate("range")}
            >
              ENTER THE RANGE ▶
            </button>
          </div>

          <div className="cp-platform-strip mono">
            <span>WINDOWS 10</span>
            <span>·</span>
            <span>KALI LINUX</span>
            <span>·</span>
            <span>UBUNTU 22.04</span>
            <span>·</span>
            <span>NOVNC STREAM</span>
            <span>·</span>
            <span>PYTHON FLASK</span>
          </div>
        </div>
      </section>

      {/* ===================================================================
          BAND 2: PITCH-BLACK COURSES SHOWCASE (Featured + 2x2 Courses Grid)
          Clean course discovery — no heavy lesson content on Home
          =================================================================== */}
      <section className="cp-black-courses">
        <div className="page-container">
          <div className="cp-courses-split">
            {/* Left: Featured Cyan-Bordered Course Highlight */}
            <article
              className="cp-featured-course"
              onClick={() => onOpenStage("lab-defense")}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") onOpenStage("lab-defense");
              }}
            >
              <div className="cp-featured-course__head">
                <span className="mono">/// FEATURED COURSE · LIVE VM LAB</span>
                <span className="mono">{status.boxOs || "WINDOWS 10"}</span>
              </div>
              <div className="cp-featured-course__media">
                <img src="/assets/box-defense-bulwark.jpg" alt="Network Defense and Live VM Operations" />
                <div className="cp-featured-course__caption">
                  <span className="badge badge--defense" style={{ marginBottom: 8 }}>
                    BLUE TEAM · 100 PTS
                  </span>
                  <h2>NETWORK DEFENSE &amp; LIVE VM OPERATIONS</h2>
                  <p>
                    Watch a real SYN/UDP flood hit Bulwark, verify the attacker IP, and deploy a
                    Windows Firewall block rule inside the live desktop.
                  </p>
                </div>
              </div>
            </article>

            {/* Right: 2x2 Course Cards Grid */}
            <div className="cp-courses-2x2">
              {COURSE_CARDS.map((card) => (
                <article
                  key={card.id}
                  className="cp-mini-course"
                  onClick={() => {
                    if (card.boxId) onSpawnBox(card.boxId);
                    else if (card.view) onNavigate(card.view);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      if (card.boxId) onSpawnBox(card.boxId);
                      else if (card.view) onNavigate(card.view);
                    }
                  }}
                >
                  <div className="cp-mini-course__img">
                    <img src={card.img} alt={card.title} />
                    <span className="cp-mini-course__tag">{card.tag}</span>
                  </div>
                  <div className="cp-mini-course__body">
                    <h3>{card.title}</h3>
                    <span className="mono">{card.meta}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div style={{ textAlign: "center", marginTop: 22, display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => onNavigate("growth")}
            >
              MY GROWTH &amp; PENDING COURSES ↗
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => onNavigate("range")}
            >
              ALL RANGE BOXES (6) →
            </button>
          </div>
        </div>
      </section>

      {/* Torn / Jagged Edge Transition (Black -> Yellow) */}
      <div className="cp-torn-to-yellow" aria-hidden="true" />

      {/* ===================================================================
          BAND 3: BRIGHT YELLOW "WELCOME TO THE DARK FUTURE" — THE COURSES
          4 Cyberpunk Movie/Game-Poster Style Course Cards inside Reticles
          =================================================================== */}
      <section className="cp-yellow-showcase">
        <div className="page-container">
          <div className="cp-yellow-showcase__intro">
            <h2>
              <span className="cp-glitch-text" data-text="WELCOME TO THE DARK FUTURE">
                WELCOME TO THE DARK FUTURE
              </span>
            </h2>
            <p>
              Immerse yourself in CyberFort Academy — from live packet-flood defense on{" "}
              <strong>Bulwark</strong> and Red Team infiltration in <strong>Phantom Nightjar</strong>{" "}
              to Linux hardening and Active Directory containment. Every course drops you into real
              isolated VMs.
            </p>
          </div>

          <div className="cp-reticle-grid">
            {[
              {
                code: "COURSE_01 // BLUE TEAM",
                badge: "WIN 10 · 100 PTS",
                title: "BULWARK: SIEGE PROTOCOL",
                sub: "Block live 14,820 pkt/s floods using Windows Defender Firewall.",
                img: "/assets/course-bulwark.jpg",
                cta: "LAUNCH COURSE",
                onClick: () => onSpawnBox("bulwark")
              },
              {
                code: "COURSE_02 // RED TEAM",
                badge: "KALI · 3 FLAGS",
                title: "NIGHTJAR: PHANTOM BREACH",
                sub: "Infiltrate exposed services from Kali Linux and capture root flags.",
                img: "/assets/course-nightjar.jpg",
                cta: "LAUNCH COURSE",
                onClick: () => onSpawnBox("nightjar")
              },
              {
                code: "COURSE_03 // HARDENING",
                badge: "UBUNTU · 150 PTS",
                title: "BASTION: ZERO-TRUST GATE",
                sub: "Trace SSH brute-force waves in auth logs and lock down UFW.",
                img: "/assets/course-bastion.jpg",
                cta: "LAUNCH COURSE",
                onClick: () => onSpawnBox("bastion-gate")
              },
              {
                code: "COURSE_04 // CAPSTONE",
                badge: "SERVER 2019 · 200 PTS",
                title: "IRONCLAD: SHADOW DOMAIN",
                sub: "Contain lateral SMB enumeration and neutralize rogue persistence.",
                img: "/assets/course-ironclad.jpg",
                cta: "LAUNCH COURSE",
                onClick: () => onSpawnBox("ironclad-dc")
              }
            ].map((poster) => (
              <article
                key={poster.title}
                className="cp-reticle-card"
                onClick={poster.onClick}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") poster.onClick();
                }}
              >
                <span className="cp-reticle-card__corners" aria-hidden="true" />
                <div className="cp-reticle-card__img">
                  <img src={poster.img} alt={poster.title} />
                  <div className="cp-reticle-card__overlay">
                    <div className="cp-poster-top">
                      <span style={{ color: "var(--cyber-cyan)" }}>{poster.code}</span>
                      <span className="badge badge--os" style={{ fontSize: 9.5, padding: "2px 6px" }}>
                        {poster.badge}
                      </span>
                    </div>

                    <div>
                      <div className="cp-poster-title cp-glitch-text" data-text={poster.title}>
                        {poster.title}
                      </div>
                      <div className="cp-poster-sub">{poster.sub}</div>
                    </div>
                  </div>
                </div>
                <button type="button" className="cp-reticle-card__btn">
                  {poster.cta}
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================
          BAND 4: CYBERPUNK DIAGNOSTIC HUD · OPERATIVES & RANGE INSTRUCTORS
          (Brutalist angled HUD cards + Sector Load + Dual-Audience Split)
          =================================================================== */}
      <section className="cp-net-hud" aria-label="CyberFort grid diagnostics and community">
        <div className="page-container">
          <div className="cp-traffic-header">
            <div>
              <span className="cp-telemetry-strip">// SYS_GRID.04 · LIVE RANGE TELEMETRY</span>
              <h2
                className="kinetic-heading kinetic-heading--white cp-glitch-text"
                data-text="Built For Operatives & Command Instructors"
                style={{ display: "block", fontSize: 30, margin: "6px 0 4px" }}
              >
                Built For Operatives &amp; Command Instructors
              </h2>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)", maxWidth: 680 }}>
                Real-time telemetry across the CyberFort combat grid — tracking live learners
                (<strong>Operatives</strong>), mentors (<strong>Command Instructors</strong>), and
                active VM sector load.
              </p>
            </div>

            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => onNavigate("growth")}
            >
              OPEN MY GROWTH ↗
            </button>
          </div>

          {/* 4 Brutalist Cyberpunk Diagnostic Metric Cards */}
          <div className="cp-diag-grid">
            <div className="cp-diag-card">
              <div className="cp-diag-card__top">
                <span>SYS_01 // LEARNERS</span>
                <span className="cp-diag-dot is-cyan" />
              </div>
              <strong className="cp-diag-card__val" style={{ color: "var(--cyber-cyan)" }}>
                {(telemetry?.activeOperatives || 14820).toLocaleString()}
              </strong>
              <span className="cp-diag-card__lbl">ACTIVE OPERATIVES</span>
            </div>

            <div className="cp-diag-card">
              <div className="cp-diag-card__top">
                <span>SYS_02 // MENTORS</span>
                <span className="cp-diag-dot is-volt" />
              </div>
              <strong className="cp-diag-card__val" style={{ color: "var(--accent-400)" }}>
                {telemetry?.commandInstructors || 64}
              </strong>
              <span className="cp-diag-card__lbl">COMMAND INSTRUCTORS</span>
            </div>

            <div className="cp-diag-card">
              <div className="cp-diag-card__top">
                <span>SYS_03 // CONTAINERS</span>
                <span className="cp-diag-dot is-cyan" />
              </div>
              <strong className="cp-diag-card__val">
                {telemetry?.liveVms || 312}
              </strong>
              <span className="cp-diag-card__lbl">ISOLATED VMS ONLINE</span>
            </div>

            <div className="cp-diag-card">
              <div className="cp-diag-card__top">
                <span>SYS_04 // DEFENSE</span>
                <span className="cp-diag-dot is-green" />
              </div>
              <strong className="cp-diag-card__val" style={{ color: "var(--success-300)" }}>
                {(telemetry?.attacksMitigatedToday || 1894).toLocaleString()}
              </strong>
              <span className="cp-diag-card__lbl">FLOODS MITIGATED TODAY</span>
            </div>
          </div>

          {/* 2-Column Brutalist HUD: Sector Traffic Load + Operatives vs Instructors */}
          <div className="cp-hud-split">
            {/* Left: Live Sector Load Matrix */}
            <div className="cp-hud-panel">
              <div className="cp-hud-panel__head">
                <span>// LIVE SECTOR PACKET LOAD</span>
                <span style={{ color: "var(--accent-400)" }}>REAL-TIME TELEMETRY</span>
              </div>

              <div className="cp-sector-list">
                {sectors.map((sec) => (
                  <button
                    key={sec.boxId}
                    type="button"
                    className="cp-sector-row"
                    onClick={() => onSpawnBox(sec.boxId)}
                  >
                    <div className="cp-sector-row__top">
                      <div>
                        <span className="mono" style={{ fontSize: 10, color: "var(--text-muted)", display: "block" }}>
                          {sec.code}
                        </span>
                        <strong style={{ fontSize: 14 }}>{sec.name}</strong>
                      </div>
                      <span className={`cp-sector-metric ${sec.tone}`}>{sec.metric}</span>
                    </div>
                    <div className="cp-sector-bar">
                      <div
                        className={`cp-sector-bar__fill ${sec.tone}`}
                        style={{ width: `${sec.loadPct}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Dual-Audience Ecosystem Cards (Operatives & Instructors) */}
            <div className="cp-dual-col">
              <article className="cp-audience-card">
                <div className="cp-hud-panel__head">
                  <span>// TRACK_A · FOR OPERATIVES (STUDENTS)</span>
                  <span className="badge badge--defense">HANDS-ON</span>
                </div>
                <p>
                  No local VMs or brittle VPN configs. Boot isolated Windows, Ubuntu, and Kali
                  desktops directly in your browser, watch real attacks unfold, and build a verified
                  Skill Matrix in <strong>My Growth</strong>.
                </p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => onSpawnBox("bulwark")}>
                    SPAWN FIRST LAB ↗
                  </button>
                  <button type="button" className="btn btn--secondary btn--sm" onClick={() => onNavigate("stage1")}>
                    STAGE 1 DRILLS
                  </button>
                </div>
              </article>

              <article className="cp-audience-card cp-audience-card--volt">
                <div className="cp-hud-panel__head">
                  <span>// TRACK_B · FOR COMMAND INSTRUCTORS</span>
                  <span className="badge badge--medium">MENTORS</span>
                </div>
                <p>
                  Built by Red &amp; Blue Team practitioners. Trigger live SYN/UDP floods, watch
                  Operative firewall responses via 3-second telemetry, and track cohort readiness
                  across every box.
                </p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
                  <button type="button" className="btn btn--secondary btn--sm" onClick={() => onNavigate("range")}>
                    INSPECT 6 RANGE BOXES →
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => onNavigate("design")}>
                    SYSTEM TELEMETRY
                  </button>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          BAND 5: YELLOW NEWSLETTER DISPATCH (matches screenshot bottom)
          =================================================================== */}
      <section className="cp-yellow-newsletter">
        <div className="page-container cp-yellow-newsletter__inner">
          <h2>SIGN UP FOR THE OFFICIAL CYBERFORT DISPATCH!</h2>
          <p>
            From new Red Team targets to live Blue Team drills, keep your feed up to date with the
            latest releases across CyberFort Range.
          </p>

          {subscribed ? (
            <div style={{ padding: "12px 18px", background: "#050507", color: "var(--accent-400)", fontWeight: 700, display: "inline-block" }}>
              ✓ DISPATCH CONFIRMED — YOU ARE ON THE PRIORITY BRIEFING LIST.
            </div>
          ) : (
            <form onSubmit={handleDispatchSubmit} className="cp-newsletter-form">
              <div className="cp-newsletter-row">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  aria-label="Email address"
                />
                <button type="submit" className="cp-hero-btn cp-hero-btn--outline">
                  SUBMIT
                </button>
              </div>
              <label className="cp-newsletter-check">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  required
                />
                <span>
                  I would like to receive lab release briefings, telemetry challenges, and Range
                  updates from CyberFort Academy.
                </span>
              </label>
            </form>
          )}
        </div>
      </section>

      <div className="cp-torn-to-black" aria-hidden="true" />
    </div>
  );
}
