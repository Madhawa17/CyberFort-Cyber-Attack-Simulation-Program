import React, { useState } from "react";

const DRILL_LABS = {
  "ports-ss": {
    prompt: "Container terminal output:\ntcp   LISTEN  0  128  0.0.0.0:9099   0.0.0.0:*   users:((\"rogue_svc\",pid=412,fd=3))\nWhich external port is exposed by rogue_svc?",
    expected: "9099",
    placeholder: "e.g. 9099"
  },
  "firewall-rules": {
    prompt: "Rule 1: DENY IN from 10.14.0.42\nRule 2: ALLOW IN to port 80\nIf a packet arrives from 10.14.0.42 destined for port 80, is it ALLOWED or DROPPED?",
    expected: "dropped",
    placeholder: "Type allowed or dropped"
  },
  "packet-flood": {
    prompt: "Which tcpdump flag isolates TCP SYN packets from host 10.14.0.42?\nExample: tcpdump -i eth0 'tcp[tcpflags] & tcp-syn != 0 and host ____'",
    expected: "10.14.0.42",
    placeholder: "Enter attacker IP"
  }
};

export function Stage1Screen({ challenges, onComplete, onOpenRange }) {
  const [openDrillId, setOpenDrillId] = useState(null);
  const [answers, setAnswers] = useState({});
  const [feedback, setFeedback] = useState({});

  function handleSubmitDrill(e, itemId) {
    e.preventDefault();
    const spec = DRILL_LABS[itemId];
    const val = (answers[itemId] || "").trim().toLowerCase();
    if (!spec || !val) return;

    if (val === spec.expected.toLowerCase()) {
      setFeedback((prev) => ({
        ...prev,
        [itemId]: { ok: true, msg: "✓ Verified! Container drill solved." }
      }));
      onComplete(itemId);
    } else {
      setFeedback((prev) => ({
        ...prev,
        [itemId]: { ok: false, msg: "Not quite — inspect the container output above and retry." }
      }));
    }
  }

  return (
    <div className="page-container">
      <div style={{ marginBottom: 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="hazard-tag">/// STAGE 1</span>
          <span className="cp-telemetry-strip">CONTAINER_DRILLS // BEGINNER_TRACK</span>
        </div>
        <h1
          className="kinetic-heading kinetic-heading--accent"
          style={{ display: "block", fontSize: 32, margin: "8px 0 6px" }}
        >
          Containerized Beginner Challenges
        </h1>
        <p style={{ margin: 0, color: "var(--text-secondary)" }}>
          Fast browser exercises to build CLI and firewall fluency before entering{" "}
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            style={{ color: "var(--cyber-cyan)", padding: "0 6px" }}
            onClick={onOpenRange}
          >
            The Range →
          </button>
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {challenges.map((item) => {
          const isOpen = openDrillId === item.id;
          const spec = DRILL_LABS[item.id];
          const fb = feedback[item.id];

          return (
            <div key={item.id} className="ds-card" style={{ borderLeft: `3px solid ${item.solved ? "var(--success-400)" : "var(--accent-400)"}` }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                    <strong style={{ fontSize: 15 }}>{item.title}</strong>
                    <span className={`badge ${item.solved ? "badge--easy" : "badge--defense"}`}>
                      {item.solved ? `Solved · ${item.points} pts` : `${item.duration} · ${item.points} pts`}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                    {item.description}
                  </div>
                </div>

                <button
                  type="button"
                  className={`btn btn--sm ${item.solved ? "btn--secondary" : "btn--primary"}`}
                  onClick={() => setOpenDrillId(isOpen ? null : item.id)}
                >
                  {isOpen ? "Close Container" : item.solved ? "Review Drill" : "Launch Container ↗"}
                </button>
              </div>

              {isOpen && spec && (
                <form
                  onSubmit={(e) => handleSubmitDrill(e, item.id)}
                  style={{
                    marginTop: 14,
                    paddingTop: 14,
                    borderTop: "1px solid var(--border-subtle)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10
                  }}
                >
                  <pre
                    className="cmd-block__pre"
                    style={{
                      background: "var(--bg-terminal)",
                      border: "1px solid var(--border-default)",
                      color: "var(--text-primary)"
                    }}
                  >
                    {spec.prompt}
                  </pre>

                  <div style={{ display: "flex", gap: 8, maxWidth: 480 }}>
                    <input
                      type="text"
                      className="input-mono"
                      placeholder={spec.placeholder}
                      value={answers[item.id] || ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                    />
                    <button type="submit" className="btn btn--primary btn--sm">
                      Submit
                    </button>
                  </div>

                  {fb && (
                    <div
                      role="status"
                      style={{
                        fontSize: 12.5,
                        color: fb.ok ? "var(--success-300)" : "var(--danger-300)"
                      }}
                    >
                      {fb.msg}
                    </div>
                  )}
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
