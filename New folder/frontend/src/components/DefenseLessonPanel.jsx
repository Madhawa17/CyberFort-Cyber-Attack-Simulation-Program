import React, { useEffect, useState } from "react";
import { formatTime } from "./LabHud";

const STEPS = ["Watch", "Concept", "Identify", "Firewall", "Block", "Defended"];

export function DefenseLessonPanel({
  status,
  elapsedSeconds,
  onChangeStep,
  onSubmitCheckpoint,
  onSimulateMitigation,
  onReplay,
  onOpenOffense,
  onOpenVideo,
  onCopyText
}) {
  const step = status.currentStep ?? 0;
  const [countdown, setCountdown] = useState(5);
  const [ipInput, setIpInput] = useState("");
  const [checkpointFeedback, setCheckpointFeedback] = useState(null);
  const [showHint, setShowHint] = useState(false);

  const isLinux = (status.boxOs || "").toLowerCase().includes("ubuntu");
  // Windows path uses PowerShell's New-NetFirewallRule — this is the exact
  // command the live range scores on (it reads the VM's PowerShell transcript).
  const firewallCmd = isLinux
    ? `sudo ufw insert 1 deny from ${status.attackerIp} to any`
    : `New-NetFirewallRule -DisplayName "Block attacker" -Direction Inbound -RemoteAddress ${status.attackerIp} -Action Block`;

  useEffect(() => {
    if (step !== 0 || status.boxState !== "running") return;
    setCountdown(5);
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, status.boxState, status.boxId]);

  async function handleCheckpointSubmit(e) {
    e.preventDefault();
    const res = await onSubmitCheckpoint(ipInput);
    setCheckpointFeedback({ ok: res.ok, message: res.message });
  }

  return (
    <aside className="lesson-panel" aria-label="Guided defense lesson">
      <div className="lesson-panel__head">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="kinetic-heading kinetic-heading--accent" style={{ fontSize: 13 }}>
            Guided Mission
          </span>
          <span className="mono" style={{ fontSize: 11, color: "var(--text-secondary)" }}>
            Step {step + 1} of 6
          </span>
        </div>

        <ol className="progress-rail" style={{ listStyle: "none", padding: 0, margin: "10px 0 0" }}>
          {STEPS.map((label, idx) => {
            const isDone = idx < step || (idx === 5 && status.mitigated);
            const isCurrent = idx === step && !(idx === 5 && status.mitigated);
            return (
              <li key={label}>
                <button
                  type="button"
                  className={`rail-step ${isCurrent ? "is-current" : ""} ${
                    isDone ? "is-done" : ""
                  }`}
                  aria-current={idx === step ? "step" : undefined}
                  onClick={() => onChangeStep(idx)}
                  style={{ width: "100%" }}
                >
                  <span className="rail-step__dot">{isDone ? "✓" : idx + 1}</span>
                  <span>{label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="lesson-panel__body">
        {/* Step a: Watch */}
        {step === 0 && (
          <>
            <h2 className="kinetic-heading kinetic-heading--white" style={{ margin: 0, fontSize: 21 }}>
              You&apos;re Under Attack
            </h2>
            <div
              style={{
                padding: 12,
                borderRadius: 5,
                background: "var(--danger-soft)",
                border: "1px solid var(--danger-border)"
              }}
            >
              <strong style={{ color: "var(--danger-300)", display: "block", marginBottom: 4 }}>
                ⚠ Observe the red Attack Monitor on the target desktop
              </strong>
              <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                An external host is flooding eth0 above 14,000 packets/sec. Note the Source
                IP shown inside the VM before advancing.
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              Legitimate HTTP connections are timing out under the flood. Keep watching the
              packet rate on the live desktop.
            </p>
            <div className="step-foot">
              <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                {countdown > 0 ? "Inspecting live flood…" : "Observation complete"}
              </span>
              <button
                type="button"
                className="btn btn--primary"
                disabled={countdown > 0}
                onClick={() => onChangeStep(1)}
              >
                {countdown > 0 ? `Continue in ${countdown}s` : "Continue"}
              </button>
            </div>
          </>
        )}

        {/* Step b: Concept */}
        {step === 1 && (
          <>
            <h2 className="kinetic-heading kinetic-heading--white" style={{ margin: 0, fontSize: 21 }}>
              What Just Happened?
            </h2>
            <div
              style={{
                position: "relative",
                borderRadius: 4,
                overflow: "hidden",
                border: "1px solid var(--cyber-cyan-border)"
              }}
            >
              <img
                src="/assets/video-packet-flood.jpg"
                alt="Network packet flood defense diagram"
                style={{ width: "100%", display: "block", aspectRatio: "16/9", objectFit: "cover" }}
              />
              {onOpenVideo && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={onOpenVideo}
                  style={{ position: "absolute", right: 10, bottom: 10 }}
                >
                  ▶ Watch Briefing (02:15)
                </button>
              )}
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              A <strong>Denial-of-Service (DoS) packet flood</strong> overwhelms a host&apos;s
              network stack. Dropping packets from that single source IP at the host firewall
              restores service immediately.
            </p>
            <div className="step-foot">
              <button type="button" className="btn btn--ghost" onClick={() => onChangeStep(0)}>
                ← Back
              </button>
              <button type="button" className="btn btn--primary" onClick={() => onChangeStep(2)}>
                Continue
              </button>
            </div>
          </>
        )}

        {/* Step c: Checkpoint */}
        {step === 2 && (
          <>
            <h2 className="kinetic-heading kinetic-heading--white" style={{ margin: 0, fontSize: 21 }}>
              Identify The Attacker
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              Which source IPv4 address is flooding {status.boxName}? (+25 pts)
            </p>

            <form
              onSubmit={handleCheckpointSubmit}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                padding: 12,
                borderRadius: 6,
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-default)"
              }}
            >
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="text"
                  className="input-mono"
                  value={ipInput}
                  onChange={(e) => setIpInput(e.target.value)}
                  placeholder={`e.g. ${status.attackerIp}`}
                  aria-label="Attacker IPv4 address"
                />
                <button type="submit" className="btn btn--primary">
                  Submit
                </button>
              </div>

              {checkpointFeedback && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    fontSize: 12,
                    color: checkpointFeedback.ok ? "var(--success-300)" : "var(--danger-300)"
                  }}
                >
                  {checkpointFeedback.message}
                </div>
              )}

              <button
                type="button"
                className="btn btn--ghost btn--sm"
                style={{ alignSelf: "flex-start", padding: "0 4px" }}
                onClick={() => setShowHint((h) => !h)}
              >
                {showHint ? "Hide hint" : "Show hint"}
              </button>
              {showHint && (
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  Check the red Attack Monitor window on the VM for the{" "}
                  <code className="mono">Source IP</code> (<code className="mono">{status.attackerIp}</code>).
                </div>
              )}
            </form>

            <div className="step-foot">
              <button type="button" className="btn btn--ghost" onClick={() => onChangeStep(1)}>
                ← Back
              </button>
              <button
                type="button"
                className="btn btn--primary"
                disabled={!status.checkpointSolved}
                onClick={() => onChangeStep(3)}
              >
                Continue
              </button>
            </div>
          </>
        )}

        {/* Step d: Firewall Command */}
        {step === 3 && (
          <>
            <h2 className="kinetic-heading kinetic-heading--white" style={{ margin: 0, fontSize: 21 }}>
              Windows Firewall Rule
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              Open a <strong>new PowerShell as Administrator</strong> on the target desktop and
              add an inbound block rule for the attacker&apos;s IP with
              <code className="mono"> New-NetFirewallRule</code>:
            </p>
            <div className="cmd-block">
              <div className="cmd-block__head">
                <span>Windows PowerShell (Admin)</span>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => onCopyText(firewallCmd)}
                >
                  Copy
                </button>
              </div>
              <pre className="cmd-block__pre">{firewallCmd}</pre>
            </div>
            <div className="step-foot">
              <button type="button" className="btn btn--ghost" onClick={() => onChangeStep(2)}>
                ← Back
              </button>
              <button type="button" className="btn btn--primary" onClick={() => onChangeStep(4)}>
                Next: Block the attacker
              </button>
            </div>
          </>
        )}

        {/* Step e: Block Task */}
        {step === 4 && (
          <>
            <h2 className="kinetic-heading kinetic-heading--accent" style={{ margin: 0, fontSize: 21 }}>
              Block The Attacker (+100 PTS)
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              On the live target desktop, open a <strong>new PowerShell (Run as administrator)</strong>
              and run the command below. Use PowerShell — not Command Prompt — because the range
              scores the moment this exact rule exists:
            </p>
            <div className="cmd-block">
              <div className="cmd-block__head">
                <span>Run on Target VM · PowerShell (Admin)</span>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => onCopyText(firewallCmd)}
                >
                  Copy
                </button>
              </div>
              <pre className="cmd-block__pre">{firewallCmd}</pre>
            </div>

            <div
              className={`detector ${status.mitigated ? "is-detected" : ""}`}
              role="status"
              aria-live="polite"
            >
              <span>{status.mitigated ? "✓" : "⏳"}</span>
              <span>
                {status.mitigated
                  ? "Firewall rule detected on VM — attack traffic dropped!"
                  : "Waiting for you to do this on the VM — ticks green automatically"}
              </span>
            </div>

            <div className="step-foot">
              <button type="button" className="btn btn--ghost" onClick={() => onChangeStep(3)}>
                ← Back
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={onSimulateMitigation}
                title="Presenter shortcut — the live VM scores this on its own when you run the real command"
              >
                Mark defended (demo)
              </button>
            </div>
          </>
        )}

        {/* Step f: Defended! */}
        {step === 5 && (
          <>
            <h2 className="kinetic-heading kinetic-heading--success" style={{ margin: 0, fontSize: 24 }}>
              Defended!
            </h2>
            <div
              style={{
                padding: 18,
                borderRadius: 6,
                background: "var(--success-soft)",
                border: "1px solid var(--success-border)",
                textAlign: "center"
              }}
            >
              <span className="badge badge--easy">Box Held · Traffic Dropped</span>
              <div
                className="mono"
                style={{ fontSize: 30, fontWeight: 700, color: "var(--success-300)", margin: "8px 0" }}
              >
                {status.score} / {status.maxScore}
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)" }}>
                Inbound flood from <code className="mono">{status.attackerIp}</code> blocked in{" "}
                <strong className="mono">{formatTime(elapsedSeconds)}</strong>.
              </p>
            </div>
            <div className="step-foot">
              <button type="button" className="btn btn--secondary" onClick={onReplay}>
                Reset &amp; replay
              </button>
              <button type="button" className="btn btn--primary" onClick={onOpenOffense}>
                Explore the Range ↗
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
