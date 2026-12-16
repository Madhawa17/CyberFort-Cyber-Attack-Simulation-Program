import React, { useEffect, useMemo, useState } from "react";

const VIDEOS = {
  "video-ports": {
    id: "video-ports",
    moduleLabel: "MODULE 1 · VIDEO LECTURE",
    title: "Listening Ports & Active Sockets",
    durationSec: 180,
    poster: "/assets/box-offense-nightjar.jpg",
    nextStage: "reading-firewall",
    nextLabel: "Next: Firewall Playbook →",
    captions: [
      { at: 0, text: "Every network service binds to a TCP or UDP port on a host interface." },
      { at: 45, text: "Binding to 0.0.0.0 exposes a socket to every reachable subnet—not just localhost." },
      { at: 95, text: "Use ss -tulpn or netstat -ano to map open ports back to owning PIDs." },
      { at: 140, text: "Verify legitimate services before filtering unknown inbound traffic." }
    ],
    transcript: [
      { time: "00:00", line: "Understanding TCP/UDP socket states (LISTEN vs ESTABLISHED)." },
      { time: "00:45", line: "Why 0.0.0.0:8080 differs from 127.0.0.1:8080 during triage." },
      { time: "01:35", line: "Correlating process IDs in Linux (ss) and Windows (netstat -ano)." },
      { time: "02:20", line: "Preparing your host baseline before an incident begins." }
    ]
  },
  "video-flood": {
    id: "video-flood",
    moduleLabel: "MODULE 2 · VIDEO BRIEFING",
    title: "Anatomy of a Network Packet Flood",
    durationSec: 135,
    poster: "/assets/video-packet-flood.jpg",
    // Real explainer embedded from YouTube (IBM Technology — "Denial of Service
    // Attacks Explained"). Swap this id to change the briefing video.
    youtubeId: "z503nLsfe5s",
    nextStage: "lab-defense",
    nextLabel: "Launch Live VM: Bulwark ↗",
    captions: [
      { at: 0, text: "A volumetric or SYN packet flood overwhelms a server's connection backlog." },
      { at: 35, text: "Notice how 14,820 inbound packets/sec from 10.14.0.42 saturate eth0." },
      { at: 75, text: "Legitimate HTTP requests on ports 80 and 443 begin timing out." },
      { at: 105, text: "Adding a host firewall block rule drops the attacker IP at the kernel edge." }
    ],
    transcript: [
      { time: "00:00", line: "How SYN/UDP floods exhaust socket queues on Windows and Linux hosts." },
      { time: "00:35", line: "Reading live packet-per-second telemetry on the target monitor." },
      { time: "01:15", line: "Distinguishing one abusive source IP from healthy client traffic." },
      { time: "01:45", line: "Deploying netsh advfirewall rules without rebooting the service." }
    ]
  }
};

function fmt(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function CourseVideoPlayer({
  videoId,
  completedIds,
  onMarkComplete,
  onNavigateStage
}) {
  const video = VIDEOS[videoId] || VIDEOS["video-flood"];
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(38);
  const [speed, setSpeed] = useState(1.25);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [activeTab, setActiveTab] = useState("transcript"); // transcript | notes

  const isDone = completedIds.includes(video.id);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(video.id === "video-flood" ? 38 : 18);
  }, [video.id]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + speed;
        if (next >= video.durationSec) {
          setPlaying(false);
          onMarkComplete(video.id);
          return video.durationSec;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing, speed, video.durationSec, video.id, onMarkComplete]);

  const activeCaption = useMemo(() => {
    let chosen = video.captions[0];
    for (const c of video.captions) {
      if (currentTime >= c.at) chosen = c;
    }
    return chosen?.text || "";
  }, [currentTime, video.captions]);

  const pct = Math.min(100, (currentTime / video.durationSec) * 100);

  function handleSeek(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setCurrentTime(Math.round(ratio * video.durationSec));
  }

  function cycleSpeed() {
    const speeds = [1, 1.25, 1.5, 2];
    const idx = speeds.indexOf(speed);
    setSpeed(speeds[(idx + 1) % speeds.length]);
  }

  return (
    <section className="video-stage" aria-label={video.title}>
      <div className="video-stage__header">
        <div>
          <span className="cp-telemetry-strip" style={{ fontSize: 10.5 }}>
            {video.moduleLabel} {isDone ? "· COMPLETED ✓" : "· IN PROGRESS"}
          </span>
          <h1
            className="kinetic-heading kinetic-heading--white"
            style={{ display: "block", margin: "4px 0 0", fontSize: 22 }}
          >
            {video.title}
          </h1>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`btn btn--sm ${isDone ? "btn--secondary" : "btn--primary"}`}
            onClick={() => onMarkComplete(video.id)}
          >
            {isDone ? "Completed ✓" : "Mark Video Complete"}
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => {
              onMarkComplete(video.id);
              onNavigateStage(video.nextStage);
            }}
          >
            {video.nextLabel}
          </button>
        </div>
      </div>

      {video.youtubeId ? (
        <div
          className="video-stage__frame"
          style={{ position: "relative", width: "100%", aspectRatio: "16/9", background: "#000" }}
        >
          <iframe
            title={video.title}
            src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?rel=0&modestbranding=1`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, display: "block" }}
          />
        </div>
      ) : (
      <div className="video-stage__frame">
        <img src={video.poster} alt={video.title} />

        {captionsOn && (
          <div className="video-stage__captions" aria-live="polite">
            &ldquo;{activeCaption}&rdquo;
          </div>
        )}

        <div className="video-controls">
          <div
            className="scrubber"
            onClick={handleSeek}
            role="slider"
            tabIndex={0}
            aria-label="Video timeline"
            aria-valuemin={0}
            aria-valuemax={video.durationSec}
            aria-valuenow={Math.round(currentTime)}
            style={{ cursor: "pointer", height: 6 }}
          >
            <div className="scrubber__fill" style={{ width: `${pct}%` }} />
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontFamily: "var(--font-mono)",
              fontSize: 12
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? "❚❚ Pause" : "▶ Play"}
              </button>
              <span>
                {fmt(currentTime)} / {fmt(video.durationSec)}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={cycleSpeed}
                title="Playback speed"
              >
                {speed}x
              </button>
              <button
                type="button"
                className={`btn btn--sm ${captionsOn ? "btn--secondary" : "btn--ghost"}`}
                onClick={() => setCaptionsOn((c) => !c)}
                aria-pressed={captionsOn}
              >
                CC
              </button>
              <span style={{ color: "var(--cyber-cyan)" }}>1080p HD</span>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Coursera Transcript & Takeaways Drawer */}
      <div style={{ padding: "16px 18px", borderTop: "1px solid var(--border-subtle)" }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            className={`btn btn--sm ${activeTab === "transcript" ? "btn--primary" : "btn--ghost"}`}
            onClick={() => setActiveTab("transcript")}
          >
            Interactive Transcript
          </button>
          <button
            type="button"
            className={`btn btn--sm ${activeTab === "takeaways" ? "btn--primary" : "btn--ghost"}`}
            onClick={() => setActiveTab("takeaways")}
          >
            Key Takeaways
          </button>
        </div>

        {activeTab === "transcript" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {video.transcript.map((row) => (
              <button
                key={row.time}
                type="button"
                onClick={() => {
                  const [m, s] = row.time.split(":").map(Number);
                  setCurrentTime(m * 60 + s);
                }}
                style={{
                  display: "flex",
                  gap: 12,
                  alignItems: "center",
                  textAlign: "left",
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-subtle)",
                  padding: "8px 12px",
                  color: "var(--text-secondary)",
                  cursor: "pointer"
                }}
              >
                <span className="mono" style={{ color: "var(--accent-400)", fontSize: 12 }}>
                  {row.time}
                </span>
                <span style={{ fontSize: 13 }}>{row.line}</span>
              </button>
            ))}
          </div>
        ) : (
          <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-secondary)", fontSize: 13, lineHeight: 1.7 }}>
            <li>High packet-per-second spikes on a single port indicate a volumetric or SYN flood.</li>
            <li>Verify the source IP inside telemetry before writing an inbound block rule.</li>
            <li>Host-level firewall blocks take effect immediately without restarting services.</li>
          </ul>
        )}
      </div>
    </section>
  );
}
