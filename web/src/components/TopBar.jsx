import React, { useState } from "react";

export function TopBar({
  activeView,
  activeStage,
  onNavigate,
  onOpenStage,
  onSpawnBox,
  onResetBox,
  isLiveAttack,
  theme,
  onToggleTheme,
  xp
}) {
  const [openMenu, setOpenMenu] = useState(null); // "range" | "courses" | "system" | null

  function closeAnd(fn) {
    setOpenMenu(null);
    fn();
  }

  const isHomeHero = activeView === "home" && theme === "volt";

  return (
    <header
      className={`topbar ${isHomeHero ? "topbar--hero" : ""}`}
      onMouseLeave={() => setOpenMenu(null)}
    >
      <div className="topbar__container">
        {/* Left: CyberFort Logo */}
        <button
          type="button"
          className={`cyber-brand ${isHomeHero ? "cyber-brand--on-yellow" : ""}`}
          onClick={() => closeAnd(() => onNavigate("home"))}
          aria-label="CyberFort Home"
        >
          <span className="cyber-brand__main">
            CYBER<span>FORT</span>
          </span>
          <span className="cyber-brand__sub">RANGE // ACADEMY</span>
        </button>

        {/* Right: Unified Cyberpunk.net Dark Chamfered Navigation Bar + Yellow CTA */}
        <nav className="cp-nav-shell" aria-label="Primary navigation">
          {/* THE RANGE Dropdown */}
          <div
            className="nav-dropdown-wrap"
            onMouseEnter={() => setOpenMenu("range")}
            onFocus={() => setOpenMenu("range")}
          >
            <button
              type="button"
              className={`cp-nav-link ${activeView === "range" ? "is-active" : ""}`}
              aria-expanded={openMenu === "range"}
              onClick={() => closeAnd(() => onNavigate("range"))}
            >
              <span>THE RANGE</span>
              <span className="nav-caret">▾</span>
            </button>

            {openMenu === "range" && (
              <div className="mega-dropdown" role="menu" aria-label="The Range menu">
                <div className="mega-dropdown__head">
                  <span>// SECTOR_02 · ISOLATED VM BOXES</span>
                  <span>6 TARGETS</span>
                </div>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(() => onNavigate("range"))}
                >
                  <div>
                    <strong>All Target Machines (6)</strong>
                    <span>Browse Defense &amp; Offense VM catalog</span>
                  </div>
                  <span className="badge badge--os">Catalog ↗</span>
                </button>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(() => onSpawnBox("bulwark"))}
                >
                  <div>
                    <strong>Bulwark · Windows 10</strong>
                    <span>Mitigate live SYN/UDP flood with netsh</span>
                  </div>
                  <span className="badge badge--defense">Defense</span>
                </button>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(() => onSpawnBox("nightjar"))}
                >
                  <div>
                    <strong>Nightjar · Kali → Debian 12</strong>
                    <span>Enumerate exposed web panel &amp; capture flags</span>
                  </div>
                  <span className="badge badge--offense">Offense</span>
                </button>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(() => onSpawnBox("ironclad-dc"))}
                >
                  <div>
                    <strong>Ironclad DC · Win Server 2019</strong>
                    <span>Contain lateral SMB enumeration (Hard · 200 pts)</span>
                  </div>
                  <span className="badge badge--hard">Capstone</span>
                </button>
              </div>
            )}
          </div>

          {/* COURSES & LAB Dropdown */}
          <div
            className="nav-dropdown-wrap"
            onMouseEnter={() => setOpenMenu("courses")}
            onFocus={() => setOpenMenu("courses")}
          >
            <button
              type="button"
              className={`cp-nav-link ${activeView === "course" ? "is-active" : ""}`}
              aria-expanded={openMenu === "courses"}
              onClick={() => closeAnd(() => onNavigate("course"))}
            >
              <span>COURSES &amp; LAB</span>
              {isLiveAttack && <span className="pill-live">LIVE</span>}
              <span className="nav-caret">▾</span>
            </button>

            {openMenu === "courses" && (
              <div className="mega-dropdown" role="menu" aria-label="Courses and labs menu">
                <div className="mega-dropdown__head">
                  <span>// COURSERA CURRICULUM PLAYER</span>
                  <span>WEEK 2</span>
                </div>
                <button
                  type="button"
                  className={`mega-item ${activeView === "course" && activeStage === "lab-defense" ? "is-selected" : ""}`}
                  role="menuitem"
                  onClick={() => closeAnd(() => onOpenStage("lab-defense"))}
                >
                  <div>
                    <strong>Active Lab: Bulwark (Live VM)</strong>
                    <span>6-step guided firewall defense + live stream</span>
                  </div>
                  <span className="pill-live">LIVE</span>
                </button>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(() => onOpenStage("video-flood"))}
                >
                  <div>
                    <strong>Video: Anatomy of a Packet Flood</strong>
                    <span>Interactive player, speed &amp; live captions</span>
                  </div>
                  <span className="badge badge--os">Video</span>
                </button>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(() => onOpenStage("reading-netsh"))}
                >
                  <div>
                    <strong>Reading: Windows Firewall Playbook</strong>
                    <span>Reference commands + Knowledge Check quiz</span>
                  </div>
                  <span className="badge badge--os">Reading</span>
                </button>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(() => onNavigate("growth"))}
                >
                  <div>
                    <strong>My Growth &amp; Pending Courses</strong>
                    <span>Track active, pending &amp; completed tracks</span>
                  </div>
                  <span className="badge badge--medium">Growth</span>
                </button>
              </div>
            )}
          </div>

          {/* MY GROWTH */}
          <div className="nav-dropdown-wrap" onMouseEnter={() => setOpenMenu(null)}>
            <button
              type="button"
              className={`cp-nav-link ${activeView === "growth" ? "is-active" : ""}`}
              onClick={() => closeAnd(() => onNavigate("growth"))}
            >
              <span>MY GROWTH</span>
            </button>
          </div>

          {/* STAGE 1 */}
          <div className="nav-dropdown-wrap" onMouseEnter={() => setOpenMenu(null)}>
            <button
              type="button"
              className={`cp-nav-link ${activeView === "stage1" ? "is-active" : ""}`}
              onClick={() => closeAnd(() => onNavigate("stage1"))}
            >
              <span>STAGE 1</span>
            </button>
          </div>

          {/* SYSTEM Dropdown */}
          <div
            className="nav-dropdown-wrap"
            onMouseEnter={() => setOpenMenu("system")}
            onFocus={() => setOpenMenu("system")}
          >
            <button
              type="button"
              className={`cp-nav-link ${activeView === "design" ? "is-active" : ""}`}
              aria-expanded={openMenu === "system"}
              onClick={() => closeAnd(() => onNavigate("design"))}
            >
              <span>SYSTEM</span>
              <span className="nav-caret">▾</span>
            </button>

            {openMenu === "system" && (
              <div className="mega-dropdown mega-dropdown--right" role="menu" aria-label="System menu">
                <div className="mega-dropdown__head">
                  <span>// CONSOLE · {xp.toLocaleString()} XP</span>
                  <span>UI KIT</span>
                </div>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(() => onNavigate("design"))}
                >
                  <div>
                    <strong>Design System &amp; States</strong>
                    <span>Tokens, chips, overlays &amp; live component sheet</span>
                  </div>
                  <span className="badge badge--os">Docs</span>
                </button>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(onToggleTheme)}
                >
                  <div>
                    <strong>Switch Theme ({theme === "volt" ? "Volt → Cyan" : "Cyan → Volt"})</strong>
                    <span>Toggle Cyberpunk Yellow or Classic SOC Cyan</span>
                  </div>
                  <span className="badge badge--defense">{theme.toUpperCase()}</span>
                </button>
                <button
                  type="button"
                  className="mega-item"
                  role="menuitem"
                  onClick={() => closeAnd(onResetBox)}
                >
                  <div>
                    <strong>Stop &amp; Reset Active Box</strong>
                    <span>Revert VM state to clean snapshot</span>
                  </div>
                  <span className="badge badge--hard">Reset</span>
                </button>
              </div>
            )}
          </div>

          {/* Attached Yellow CTA Block (like BUY NOW in Cyberpunk.net screenshot) */}
          <button
            type="button"
            className="cp-nav-cta"
            onClick={() => closeAnd(() => onOpenStage("lab-defense"))}
          >
            SPAWN LAB
          </button>
        </nav>
      </div>
    </header>
  );
}
