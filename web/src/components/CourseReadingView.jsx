import React, { useState } from "react";

const READINGS = {
  "reading-firewall": {
    id: "reading-firewall",
    kicker: "MODULE 1 · READING PLAYBOOK · 12 MIN",
    title: "Host Firewall Fundamentals",
    summary:
      "A host-based firewall inspects traffic at the operating-system network boundary. It lets a defender drop malicious flows from a specific remote address without touching the application itself — the fastest, most surgical first response when a single host is under attack.",
    sections: [
      {
        heading: "Why defend at the host, not only the perimeter",
        body: [
          "Network perimeter firewalls and cloud scrubbing centres stop a great deal of bad traffic, but they are not the whole story. Traffic that originates inside your own network, from a compromised peer, or from an attacker who already sits on the same subnet never crosses the perimeter at all. A host firewall is the last, closest layer of defence-in-depth: it runs on the machine being attacked and decides, packet by packet, what the OS kernel is allowed to accept.",
          "Because the rule lives on the target itself, it takes effect instantly and needs no change-control ticket with the network team. In an active incident that speed is the point — you can cut off an abusive source in seconds while a longer-term fix is planned."
        ]
      },
      {
        heading: "Allow, deny, and default-deny",
        body: [
          "Every firewall is built from rules that either ALLOW or DENY (drop/block) traffic matching a pattern — a direction (inbound/outbound), a protocol (TCP/UDP/ICMP), a port, and a remote address. A well-run host keeps a 'default-deny' inbound posture: everything is blocked unless a rule explicitly allows it, so only the services you intend to expose are reachable.",
          "Modern firewalls are also stateful: once an outbound connection is allowed, the return traffic for that same connection is automatically permitted. That is why you rarely need a matching inbound rule for traffic you initiated — the firewall remembers the connection."
        ]
      },
      {
        heading: "Rule order decides the outcome",
        body: [
          "Firewalls evaluate rules in order and, on most engines, act on the FIRST rule that matches. On Linux (iptables/ufw) this is literal top-to-bottom matching, which is why you insert an emergency block at position 1 — ahead of any broad ALLOW rule that would otherwise match the attacker first and let the traffic through.",
          "Windows Defender Firewall is slightly different: an explicit Block rule wins over an Allow rule for the same traffic, so a new inbound Block rule for the attacker's IP takes precedence immediately. Either way, the lesson is the same — a block only helps if it is evaluated before whatever is currently letting the traffic in."
        ]
      },
      {
        heading: "The cross-platform cheat sheet",
        body: [
          "Linux (ufw): sudo ufw insert 1 deny from <ip> to any — drop everything from one source, highest priority.",
          "Linux (iptables): iptables -I INPUT 1 -s <ip> -j DROP — insert a DROP at the top of the INPUT chain.",
          "Windows (PowerShell): New-NetFirewallRule -DisplayName \"Block attacker\" -Direction Inbound -RemoteAddress <ip> -Action Block.",
          "Windows (legacy netsh): netsh advfirewall firewall add rule name=\"Block attacker\" dir=in action=block remoteip=<ip>."
        ]
      },
      {
        heading: "Know the limits",
        body: [
          "Blocking one source IP defeats a single-source (DoS) flood completely. It does far less against a distributed (DDoS) attack sourced from thousands of hosts, or against spoofed source addresses, where there is no single IP to block. Those require upstream filtering, rate limiting, and provider-level scrubbing — covered in the DoS module next. Start with the host block to stop the bleeding; escalate to network and upstream controls when the source is many, not one."
        ]
      }
    ],
    commandTitle: "Linux UFW — Emergency Single-Source Block",
    command: "sudo ufw insert 1 deny from 192.168.56.1 to any",
    question: "Why insert a block rule at position 1 in an ordered firewall rule chain?",
    options: [
      { id: "a", label: "Rules are evaluated top-down; position 1 drops the attacker before any broader Allow rule can match." },
      { id: "b", label: "Position 1 automatically reboots the network interface." },
      { id: "c", label: "The firewall ignores any rule placed below line 5." }
    ],
    correct: "a",
    nextStage: "video-flood",
    nextLabel: "Next: Packet Flood Briefing →"
  },

  "reading-netsh": {
    id: "reading-netsh",
    kicker: "MODULE 2 · FIELD PLAYBOOK · 14 MIN",
    title: "Blocking a Flood Source on Windows",
    summary:
      "When a Windows host is under a live packet flood, you have three jobs: see the spike, identify the one source address driving it, and drop that address at the host firewall. On Windows 10 the fastest, scriptable way to do that is PowerShell's New-NetFirewallRule — no reboot, no service disruption.",
    sections: [
      {
        heading: "The scenario you will face in the lab",
        body: [
          "The Bulwark target comes under a rate-limited UDP flood launched from the CyberFort host. You are watching the Windows desktop streamed live into this page. Legitimate connections degrade as the inbound packet rate climbs. Your task is to trace the single source address and block it before the timer runs out."
        ]
      },
      {
        heading: "Step 1 — see the spike",
        body: [
          "Open Task Manager → Performance → Ethernet to watch the inbound throughput jump. For the source address, the lab pops a red 'Network Attack Monitor' window on the desktop that prints the live packets-per-second and the Source IP.",
          "In the field you would confirm the same thing with PowerShell: Get-NetTCPConnection or Get-NetUDPEndpoint to see active endpoints, or a capture tool such as Wireshark / pktmon to isolate the high-rate conversation. The signature of a flood is a single remote address generating an abnormally high rate to one port."
        ]
      },
      {
        heading: "Step 2 — block the source with New-NetFirewallRule",
        body: [
          "Open a NEW Windows PowerShell as Administrator (right-click → Run as administrator) and run the block. Each parameter matters:",
          "-DisplayName names the rule so you can find and remove it later. -Direction Inbound scopes it to incoming traffic. -RemoteAddress is the attacker's IP — the one address the rule matches. -Action Block drops every packet that matches.",
          "Run it in PowerShell (not Command Prompt): the range scores your defence by reading the PowerShell session transcript, and an elevated session is required to create a firewall rule."
        ]
      },
      {
        heading: "Step 3 — the legacy netsh equivalent",
        body: [
          "Older runbooks use netsh advfirewall, which still works on Windows 10 and is handy on systems without the NetSecurity PowerShell module: netsh advfirewall firewall add rule name=\"Block attacker\" dir=in action=block remoteip=<ip>. New-NetFirewallRule is the modern, scriptable replacement and the one this course standardises on."
        ]
      },
      {
        heading: "Step 4 — verify, then clean up",
        body: [
          "Confirm the rule exists with Get-NetFirewallRule -DisplayName \"Block attacker\", and watch the inbound packet rate fall to near zero — legitimate traffic is restored the instant the rule lands. When the incident is over, remove it with Remove-NetFirewallRule -DisplayName \"Block attacker\" so you do not leave stale blocks behind.",
          "Remember the limit from Module 1: a single-IP block ends this single-source flood, but a real distributed attack needs upstream rate limiting and provider scrubbing as well."
        ]
      }
    ],
    commandTitle: "Windows PowerShell (Admin) — Block the Flood Source",
    command:
      'New-NetFirewallRule -DisplayName "Block attacker" -Direction Inbound -RemoteAddress 192.168.56.1 -Action Block',
    question: "In New-NetFirewallRule, which parameter scopes the rule to incoming traffic only?",
    options: [
      { id: "a", label: "-Action Block" },
      { id: "b", label: "-Direction Inbound" },
      { id: "c", label: "-RemoteAddress" }
    ],
    correct: "b",
    nextStage: "lab-defense",
    nextLabel: "Practice on Live VM: Bulwark ↗"
  }
};

const FURTHER_READING = [
  { label: "CISA · Understanding Denial-of-Service Attacks", url: "https://www.cisa.gov/news-events/news/understanding-denial-service-attacks" },
  { label: "Cloudflare · What is a DDoS attack?", url: "https://www.cloudflare.com/learning/ddos/what-is-a-ddos-attack/" },
  { label: "Microsoft Learn · New-NetFirewallRule reference", url: "https://learn.microsoft.com/powershell/module/netsecurity/new-netfirewallrule" }
];

export function CourseReadingView({
  readingId,
  attackerIp,
  completedIds,
  onMarkComplete,
  onCopyText,
  onNavigateStage
}) {
  const reading = READINGS[readingId] || READINGS["reading-netsh"];
  const [selected, setSelected] = useState("");
  const [quizFeedback, setQuizFeedback] = useState(null);
  const isDone = completedIds.includes(reading.id);

  // Keep the shown command targeting the lab's real attacker IP when we know it.
  const displayCmd =
    attackerIp && reading.command.includes("192.168.56.1")
      ? reading.command.replaceAll("192.168.56.1", attackerIp)
      : reading.command;

  function handleQuizCheck(e) {
    e.preventDefault();
    if (!selected) return;
    if (selected === reading.correct) {
      setQuizFeedback({
        ok: true,
        message: "✓ Correct! Knowledge check passed — item marked complete."
      });
      onMarkComplete(reading.id);
    } else {
      setQuizFeedback({
        ok: false,
        message: "Not quite — review the parameters above and try again."
      });
    }
  }

  return (
    <section className="lesson-panel" style={{ padding: 24 }} aria-label={reading.title}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <span className="cp-telemetry-strip" style={{ fontSize: 11 }}>
          {reading.kicker} {isDone ? "· COMPLETED ✓" : ""}
        </span>
        <button
          type="button"
          className={`btn btn--sm ${isDone ? "btn--secondary" : "btn--primary"}`}
          onClick={() => onMarkComplete(reading.id)}
        >
          {isDone ? "Completed ✓" : "Mark as Completed"}
        </button>
      </div>

      <h1
        className="kinetic-heading kinetic-heading--accent"
        style={{ margin: "8px 0 12px", fontSize: 26 }}
      >
        {reading.title}
      </h1>

      <p style={{ color: "var(--text-secondary)", maxWidth: 760, lineHeight: 1.65, margin: "0 0 18px", fontSize: 14.5 }}>
        {reading.summary}
      </p>

      {/* Full reading body */}
      {reading.sections?.map((sec) => (
        <div key={sec.heading} style={{ maxWidth: 760, marginBottom: 18 }}>
          <h2
            className="kinetic-heading kinetic-heading--white"
            style={{ fontSize: 17, margin: "0 0 8px" }}
          >
            {sec.heading}
          </h2>
          {sec.body.map((para, i) => (
            <p
              key={i}
              style={{
                color: "var(--text-secondary)",
                lineHeight: 1.7,
                margin: "0 0 10px",
                fontSize: 13.5,
                fontFamily: para.includes("sudo ") || para.includes("netsh ") || para.includes("iptables ") || para.includes("New-NetFirewallRule")
                  ? "var(--font-mono)"
                  : "inherit"
              }}
            >
              {para}
            </p>
          ))}
        </div>
      ))}

      <div className="cmd-block" style={{ maxWidth: 760, margin: "0 0 18px" }}>
        <div className="cmd-block__head">
          <span>{reading.commandTitle}</span>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => onCopyText(displayCmd)}
          >
            Copy
          </button>
        </div>
        <pre className="cmd-block__pre">{displayCmd}</pre>
      </div>

      {/* Coursera-style Inline Knowledge Check */}
      <form
        onSubmit={handleQuizCheck}
        style={{
          maxWidth: 760,
          padding: 16,
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-default)",
          marginBottom: 18
        }}
      >
        <div className="mono" style={{ fontSize: 11, color: "var(--cyber-cyan)", marginBottom: 6 }}>
          // KNOWLEDGE CHECK
        </div>
        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 10 }}>
          {reading.question}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          {reading.options.map((opt) => (
            <label
              key={opt.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "8px 10px",
                background: selected === opt.id ? "var(--accent-soft)" : "var(--bg-surface)",
                border: `1px solid ${selected === opt.id ? "var(--accent-border)" : "var(--border-subtle)"}`,
                cursor: "pointer",
                fontSize: 13
              }}
            >
              <input
                type="radio"
                name={`quiz-${reading.id}`}
                value={opt.id}
                checked={selected === opt.id}
                onChange={() => setSelected(opt.id)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn--secondary btn--sm" disabled={!selected}>
            Check Answer
          </button>
          {quizFeedback && (
            <span
              role="status"
              style={{
                fontSize: 12.5,
                color: quizFeedback.ok ? "var(--success-300)" : "var(--danger-300)"
              }}
            >
              {quizFeedback.message}
            </span>
          )}
        </div>
      </form>

      {/* Authoritative further reading (external) */}
      <div style={{ maxWidth: 760, marginBottom: 18 }}>
        <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>
          // FURTHER READING
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {FURTHER_READING.map((r) => (
            <a
              key={r.url}
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--accent-400)", fontSize: 13, textDecoration: "none" }}
            >
              ↗ {r.label}
            </a>
          ))}
        </div>
      </div>

      <div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => onNavigateStage(reading.nextStage)}
        >
          {reading.nextLabel}
        </button>
      </div>
    </section>
  );
}
