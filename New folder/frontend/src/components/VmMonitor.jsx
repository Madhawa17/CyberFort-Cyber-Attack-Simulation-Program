import React, { useState } from "react";

export function VmMonitor({ status, onRespawn, onLiveMitigate, isWide, onToggleWide }) {
  const isOffense = status.boxType === "offense";
  const isHeld = status.attackStatus === "held";
  const isLive = status.attackStatus === "live";
  const isWaiting = status.attackStatus === "waiting";

  const [winCmdInput, setWinCmdInput] = useState("");
  const [winHistory, setWinHistory] = useState([]);
  const [kaliInput, setKaliInput] = useState("");
  const [kaliHistory, setKaliHistory] = useState([
    {
      cmd: `nmap -sV ${status.targetIp || "10.14.2.18"}`,
      out: "22/tcp open ssh OpenSSH 9.2p1 Debian\n8080/tcp open http Werkzeug httpd 2.2.3"
    },
    {
      cmd: "cat user.txt",
      out: "CF{n1ghtj4r_f00th0ld_9c21}",
      highlight: true
    }
  ]);

  const monitorClass = [
    "vm-monitor",
    !isOffense && isLive && status.boxState === "running" ? "is-under-attack" : "",
    isHeld ? "is-held" : ""
  ]
    .filter(Boolean)
    .join(" ");

  const phase = status.spawnPhase || "queued";
  const phaseTitle =
    phase === "queued"
      ? "Queued…"
      : phase === "starting"
      ? "Starting VMs…"
      : "Finding the target…";

  function handleDefenseTerminalSubmit(e) {
    e.preventDefault();
    const raw = winCmdInput.trim();
    if (!raw) return;

    const ip = status.attackerIp || "10.14.0.42";
    const lower = raw.toLowerCase();
    const looksLikeBlock =
      lower.includes(ip) &&
      (lower.includes("netsh") || lower.includes("ufw") || lower.includes("block") || lower.includes("deny"));

    if (looksLikeBlock) {
      setWinHistory((prev) => [...prev, { cmd: raw, out: "Ok. Firewall rule added — inbound packets dropped." }]);
      setWinCmdInput("");
      if (!isHeld && onLiveMitigate) {
        onLiveMitigate();
      }
    } else if (lower === "clear" || lower === "cls") {
      setWinHistory([]);
      setWinCmdInput("");
    } else if (lower === "help") {
      setWinHistory((prev) => [
        ...prev,
        { cmd: raw, out: `Hint: run netsh/ufw block rule targeting ${ip}` }
      ]);
      setWinCmdInput("");
    } else {
      setWinHistory((prev) => [
        ...prev,
        { cmd: raw, out: `Executed '${raw}'. Tip: block ${ip} using netsh or ufw.` }
      ]);
      setWinCmdInput("");
    }
  }

  function handleKaliSubmit(e) {
    e.preventDefault();
    const raw = kaliInput.trim();
    if (!raw) return;
    const lower = raw.toLowerCase();
    let out = `zsh: command executed (${raw}). Try: nmap, ls, cat /etc/nightjar/config.flag, sudo cat /root/root.txt`;
    let highlight = false;

    if (lower === "clear") {
      setKaliHistory([]);
      setKaliInput("");
      return;
    } else if (lower === "help" || lower === "ls") {
      out = "user.txt   recon.nmap   /etc/nightjar/config.flag   /root/root.txt";
    } else if (lower.startsWith("nmap")) {
      out = `22/tcp open ssh\n8080/tcp open http (Werkzeug 2.2.3 — exposed /etc/nightjar/config.flag)`;
    } else if (lower.includes("user.txt")) {
      out = "CF{n1ghtj4r_f00th0ld_9c21}";
      highlight = true;
    } else if (lower.includes("config.flag")) {
      out = "CF{n1ghtj4r_c0nf1g_s3cr3t}";
      highlight = true;
    } else if (lower.includes("root.txt")) {
      out = "CF{n1ghtj4r_r00t_pwn3d}";
      highlight = true;
    }

    setKaliHistory((prev) => [...prev, { cmd: raw, out, highlight }]);
    setKaliInput("");
  }

  return (
    <section className={monitorClass} aria-label="Live target virtual machine desktop">
      <div className="vm-monitor__bezel">
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background:
                status.boxState === "error"
                  ? "var(--danger-500)"
                  : status.boxState === "spawning"
                  ? "var(--warning-400)"
                  : "var(--success-400)"
            }}
          />
          <span>Target desktop · live, clickable</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="mono" style={{ fontSize: 11, color: "var(--cyber-cyan)" }}>
            {isOffense ? `KALI noVNC // ${status.attackerIp}` : "noVNC // 1280×800"}
          </span>
          <a
            href={status.streamUrl || "#novnc-fullscreen"}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              color: "var(--accent-400)",
              fontWeight: 700,
              textDecoration: "none",
              fontSize: 12
            }}
          >
            open full screen ↗
          </a>
        </div>
      </div>

      <div className="vm-monitor__stage">
        {status.streamUrl && status.boxState === "running" ? (
          <iframe
            className="vm-monitor__iframe"
            title={`${status.boxName} live noVNC desktop`}
            src={status.streamUrl}
          />
        ) : isOffense ? (
          <div className="vm-sim-desktop">
            <div className="vm-win" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <div className="vm-win__bar">
                <span>kali@attacker: ~/{status.boxId} (interactive console)</span>
                <span>zsh</span>
              </div>
              <div className="vm-win__body" style={{ flex: 1, minHeight: 290, overflowY: "auto" }}>
                {kaliHistory.map((item, idx) => (
                  <div key={idx} style={{ marginBottom: 8 }}>
                    <div style={{ color: "var(--defense-300)" }}>┌──(kali㉿attacker)-[~/nightjar]</div>
                    <div>└─$ {item.cmd}</div>
                    <div
                      style={{
                        color: item.highlight ? "var(--success-300)" : "var(--text-muted)",
                        whiteSpace: "pre-wrap",
                        marginTop: 2
                      }}
                    >
                      {item.out}
                    </div>
                  </div>
                ))}

                <form onSubmit={handleKaliSubmit} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6 }}>
                  <span style={{ color: "var(--defense-300)" }}>└─$</span>
                  <input
                    type="text"
                    value={kaliInput}
                    onChange={(e) => setKaliInput(e.target.value)}
                    placeholder="Type ls, cat /etc/nightjar/config.flag, cat /root/root.txt…"
                    aria-label="Interactive Kali terminal"
                    style={{
                      flex: 1,
                      background: "transparent",
                      border: 0,
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-mono)",
                      fontSize: 11.5,
                      outline: "none"
                    }}
                  />
                </form>
              </div>
            </div>
            <div className="vm-taskbar">
              <span>Kali Linux · Attacker Console</span>
              <span>Target: {status.targetIp}</span>
            </div>
          </div>
        ) : (
          <div className="vm-sim-desktop">
            <div className="vm-windows">
              <div className={`vm-win vm-win--attack ${isHeld ? "is-held" : ""}`}>
                <div className="vm-win__bar">
                  <span>
                    {isHeld
                      ? "✓ Network Attack Monitor — eth0 (MITIGATED)"
                      : isWaiting
                      ? "Network Attack Monitor — eth0 (Standby)"
                      : "⚠ Network Attack Monitor — eth0"}
                  </span>
                  <span>{isHeld ? "HELD" : isWaiting ? "WAIT" : "LIVE"}</span>
                </div>
                <div className="vm-win__body">
                  <div>Inbound Packet Rate</div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      margin: "4px 0 8px",
                      color: isHeld
                        ? "var(--success-400)"
                        : isWaiting
                        ? "var(--warning-300)"
                        : "var(--danger-500)"
                    }}
                  >
                    {isHeld ? "0 pkt/s" : isWaiting ? "18 pkt/s" : "14,820 pkt/s"}
                  </div>
                  <div>
                    Source IP:{" "}
                    <strong style={{ color: "var(--accent-400)" }}>
                      {status.attackerIp}
                    </strong>
                  </div>
                  <div>Target Port: 80 / 443</div>
                  <div
                    style={{
                      marginTop: 6,
                      color: isHeld
                        ? "var(--success-300)"
                        : isWaiting
                        ? "var(--warning-300)"
                        : "var(--danger-300)"
                    }}
                  >
                    {isHeld
                      ? "Healthy · Legitimate traffic restored"
                      : isWaiting
                      ? "Monitoring interface… attack queued"
                      : "Service degraded · dropping connections"}
                  </div>
                </div>
              </div>

              <div className="vm-win">
                <div className="vm-win__bar">
                  <span>Administrator: Command Prompt (clickable)</span>
                  <span>cmd.exe</span>
                </div>
                <div className="vm-win__body" style={{ minHeight: 204 }}>
                  <div>Microsoft Windows [Version 10.0.19045]</div>
                  {winHistory.map((item, idx) => (
                    <div key={idx} style={{ marginTop: 6 }}>
                      <div>C:\Windows\System32&gt; {item.cmd}</div>
                      <div style={{ color: "var(--success-300)" }}>{item.out}</div>
                    </div>
                  ))}
                  {isHeld && winHistory.length === 0 && (
                    <div style={{ marginTop: 8, color: "var(--success-300)" }}>
                      C:\Windows\System32&gt; netsh advfirewall firewall add rule name=&quot;Block Attacker&quot; dir=in action=block remoteip={status.attackerIp} [Ok.]
                    </div>
                  )}
                  <form onSubmit={handleDefenseTerminalSubmit} style={{ display: "flex", gap: 6, marginTop: 10 }}>
                    <span style={{ color: "var(--text-muted)" }}>C:\&gt;</span>
                    <input
                      type="text"
                      value={winCmdInput}
                      onChange={(e) => setWinCmdInput(e.target.value)}
                      placeholder="Paste firewall command & press Enter…"
                      aria-label="Interactive target VM terminal"
                      style={{
                        flex: 1,
                        background: "transparent",
                        border: 0,
                        color: "var(--accent-300)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 11.5,
                        outline: "none"
                      }}
                    />
                  </form>
                </div>
              </div>
            </div>

            <div className="vm-taskbar">
              <span>⊞ Start · {status.boxName}-{status.boxOs}</span>
              <span>{status.targetIp} · Connected</span>
            </div>
          </div>
        )}

        {/* Spawning Overlay */}
        {status.boxState === "spawning" && (
          <div className="vm-overlay" role="status" aria-live="polite">
            <div className="vm-spinner" aria-hidden="true" />
            <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>{phaseTitle}</h2>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              Provisioning isolated cyber range network for {status.boxName}.
            </p>
            <div className="vm-boot-steps">
              <div className={`vm-boot-step ${phase === "queued" ? "is-active" : "is-done"}`}>
                <span>{phase === "queued" ? "◌" : "✓"}</span>
                <span>Queued…</span>
              </div>
              <div
                className={`vm-boot-step ${
                  phase === "starting" ? "is-active" : phase === "finding" ? "is-done" : ""
                }`}
              >
                <span>{phase === "finding" ? "✓" : phase === "starting" ? "◌" : "○"}</span>
                <span>Starting VMs…</span>
              </div>
              <div className={`vm-boot-step ${phase === "finding" ? "is-active" : ""}`}>
                <span>{phase === "finding" ? "◌" : "○"}</span>
                <span>Finding the target…</span>
              </div>
            </div>
          </div>
        )}

        {/* Error Overlay */}
        {status.boxState === "error" && (
          <div className="vm-overlay" role="alert">
            <h2 style={{ margin: "0 0 8px", fontSize: 18, color: "var(--danger-300)" }}>
              Target VM failed to start
            </h2>
            <p style={{ margin: "0 0 16px", maxWidth: 340, fontSize: 13, color: "var(--text-secondary)" }}>
              The noVNC stream timed out while attaching the virtual network interface.
            </p>
            <button type="button" className="btn btn--danger" onClick={onRespawn}>
              Stop &amp; reset box
            </button>
          </div>
        )}

        {/* Stopped Overlay */}
        {status.boxState === "stopped" && (
          <div className="vm-overlay">
            <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Box is stopped</h2>
            <p style={{ margin: "0 0 16px", maxWidth: 330, fontSize: 13, color: "var(--text-secondary)" }}>
              Spawn {status.boxName} to launch a fresh VM and resume this lab.
            </p>
            <button type="button" className="btn btn--primary" onClick={onRespawn}>
              Spawn {status.boxName}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
