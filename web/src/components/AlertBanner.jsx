import React from "react";

export function AlertBanner({ status }) {
  if (status.boxState === "error") {
    return (
      <div className="alert-banner alert-banner--error" role="alert">
        <div>
          <strong>Failed to start VM</strong> — hypervisor allocation timed out. Reset the
          box to retry.
        </div>
      </div>
    );
  }

  if (status.boxState === "spawning") {
    return (
      <div className="alert-banner alert-banner--info" role="status">
        <div>
          <strong>Preparing isolated lab</strong> — your live desktop stream will appear
          automatically.
        </div>
      </div>
    );
  }

  if (status.boxState === "stopped") {
    return null;
  }

  if (status.boxType === "offense") {
    return (
      <div className="alert-banner alert-banner--info">
        <div>
          <strong>Kali Attacker Ready</strong> — enumerate target{" "}
          <code className="mono">{status.targetIp}</code> and submit captured flags.
        </div>
        <span className="mono" style={{ fontSize: 12 }}>
          TARGET: {status.targetIp}
        </span>
      </div>
    );
  }

  if (status.attackStatus === "live") {
    return (
      <div className="alert-banner alert-banner--attack" role="status">
        <div>
          <span className="hazard-tag">/// ALERT</span>
          <strong>Attack is live</strong> — block the source on the target
        </div>
        <span className="mono" style={{ fontSize: 12 }}>
          TARGET: {status.targetIp}
        </span>
      </div>
    );
  }

  if (status.attackStatus === "held") {
    return (
      <div className="alert-banner alert-banner--success" role="status">
        <div>
          ✓ <strong>Box held</strong> — mitigation detected, inbound flood dropped to 0 pkt/s.
        </div>
        <span className="mono" style={{ fontSize: 12 }}>
          SCORE: {status.score} / {status.maxScore}
        </span>
      </div>
    );
  }

  if (status.attackStatus === "waiting") {
    return (
      <div className="alert-banner alert-banner--info" role="status">
        <div>
          <strong>Target online</strong> — attacker traffic begins momentarily.
        </div>
      </div>
    );
  }

  return null;
}
