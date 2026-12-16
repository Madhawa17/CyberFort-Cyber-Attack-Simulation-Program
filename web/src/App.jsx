import React, { useCallback, useEffect, useRef, useState } from "react";
import { rangeApi } from "./api/rangeApi";
import { TopBar } from "./components/TopBar";
import { Footer } from "./components/Footer";
import { HomeScreen } from "./components/HomeScreen";
import { CourseSidebar } from "./components/CourseSidebar";
import { CourseVideoPlayer } from "./components/CourseVideoPlayer";
import { CourseReadingView } from "./components/CourseReadingView";
import { LabHud } from "./components/LabHud";
import { AlertBanner } from "./components/AlertBanner";
import { VmMonitor } from "./components/VmMonitor";
import { DefenseLessonPanel } from "./components/DefenseLessonPanel";
import { OffenseFlagsPanel } from "./components/OffenseFlagsPanel";
import { RangeScreen } from "./components/RangeScreen";
import { MyGrowthScreen } from "./components/MyGrowthScreen";
import { Stage1Screen } from "./components/Stage1Screen";
import { DesignSystemScreen } from "./components/DesignSystemScreen";
import { ToastRegion } from "./components/ToastRegion";
import { CoursePlayer } from "./components/CoursePlayer";
import { FIRST_LESSON_ID } from "./curriculum";

const DEFAULT_STATUS = {
  boxId: "bulwark",
  boxName: "Bulwark",
  boxType: "defense",
  boxOs: "Windows 10",
  targetIp: "10.14.0.10",
  attackerIp: "10.14.0.42",
  boxState: "running",
  spawnPhase: "finding",
  attackStatus: "live",
  score: 0,
  maxScore: 100,
  elapsedSeconds: 134,
  currentStep: 0,
  checkpointSolved: false,
  mitigated: false,
  streamUrl: "",
  flags: [
    {
      id: "user",
      label: "User Foothold",
      path: "/home/deploy/user.txt",
      points: 30,
      captured: true
    },
    {
      id: "config",
      label: "Service Secret",
      path: "/etc/nightjar/config.flag",
      points: 30,
      captured: false
    },
    {
      id: "root",
      label: "Root Escalation",
      path: "/root/root.txt",
      points: 40,
      captured: false
    }
  ]
};

const DEFAULT_BOXES = [
  { id: "bulwark", name: "Bulwark", type: "defense", os: "Windows 10", difficulty: "easy", points: 100, description: "Mitigate a live inbound SYN/UDP packet flood using Windows Defender Firewall.", targetIp: "10.14.0.10", attackerIp: "10.14.0.42" },
  { id: "nightjar", name: "Nightjar", type: "offense", os: "Debian 12", difficulty: "easy", points: 100, description: "Enumerate an exposed internal web panel from Kali and escalate to root.", targetIp: "10.14.2.18", attackerIp: "10.14.2.5" },
  { id: "bastion-gate", name: "Bastion Gate", type: "defense", os: "Ubuntu 22.04", difficulty: "medium", points: 150, description: "Detect SSH brute-force attempts in auth logs and lock down sshd + UFW.", targetIp: "10.14.1.22", attackerIp: "10.14.1.77" },
  { id: "glasshouse", name: "Glasshouse", type: "offense", os: "Ubuntu 22.04", difficulty: "medium", points: 150, description: "Pivot through misconfigured Redis credentials to capture three system flags.", targetIp: "10.14.3.14", attackerIp: "10.14.2.5" },
  { id: "ironclad-dc", name: "Ironclad DC", type: "defense", os: "Windows Server 2019", difficulty: "hard", points: 200, description: "Contain lateral SMB enumeration and terminate a rogue scheduled task.", targetIp: "10.14.4.10", attackerIp: "10.14.4.91" },
  { id: "vaultline", name: "Vaultline", type: "offense", os: "Windows 10", difficulty: "hard", points: 200, description: "Exploit an unquoted service path from Kali and extract the admin flag.", targetIp: "10.14.5.31", attackerIp: "10.14.2.5" }
];

const DEFAULT_STAGE1 = [
  { id: "ports-ss", title: "1. Inspecting Listening Ports with ss & netstat", description: "Identify rogue processes bound to external interfaces inside a Linux container.", duration: "10 min", points: 25, solved: true },
  { id: "firewall-rules", title: "2. Reading Firewall Rules (iptables / netsh)", description: "Predict whether sample packets are allowed or dropped by an ordered rule chain.", duration: "10 min", points: 25, solved: false },
  { id: "packet-flood", title: "3. Spotting a Flood in Packet Captures", description: "Use tcpdump filters to isolate high-rate SYN traffic from normal HTTP requests.", duration: "15 min", points: 50, solved: false }
];

const DEFAULT_GROWTH = {
  rank: "NET-SENTINEL · TIER 02",
  xp: 1445,
  streakDays: 6,
  courses: [
    { id: "course-defense-ops", title: "Network Defense & Live VM Operations", instructor: "Cmdr. Vance · Blue Team Lead", status: "in_progress", progress: 35, target: "Bulwark (Windows 10)", boxId: "bulwark", actionStage: "lab-defense", hoursLeft: "0h 15m" },
    { id: "course-kali-red", title: "Red Team Intrusion: Kali & Flag Capture", instructor: "V. Kurosawa · Red Team Architect", status: "pending", progress: 33, target: "Nightjar (Debian 12)", boxId: "nightjar", actionStage: "lab-offense", hoursLeft: "2h 10m" },
    { id: "course-linux-bastion", title: "Linux Bastion Hardening & SSH Defense", instructor: "Cmdr. Vance · Blue Team Lead", status: "pending", progress: 0, target: "Bastion Gate (Ubuntu 22.04)", boxId: "bastion-gate", actionStage: "lab-defense", hoursLeft: "3h 00m" },
    { id: "course-ad-containment", title: "Active Directory Lateral Containment", instructor: "Dr. M. Takahashi · SOC Principal", status: "pending", progress: 0, target: "Ironclad DC (Win Server 2019)", boxId: "ironclad-dc", actionStage: "lab-defense", hoursLeft: "4h 30m" },
    { id: "course-stage1", title: "Stage 1: Network Telemetry & Listening Ports", instructor: "CyberFort Core Faculty", status: "in_progress", progress: 33, target: "3 Container Drills", boxId: null, actionView: "stage1", hoursLeft: "25m" }
  ],
  skills: [
    { name: "Host Firewalls (netsh / ufw)", pct: 64 },
    { name: "Packet Flood Triage", pct: 54 },
    { name: "Linux Port & Socket Audit", pct: 72 },
    { name: "Kali Recon & Enumeration", pct: 55 },
    { name: "Active Directory Containment", pct: 22 }
  ],
  weeklyXp: [140, 210, 185, 290, 240, 320, 190]
};

export default function App() {
  const [activeView, setActiveView] = useState("home"); // home | course | range | stage1 | design
  const [activeStage, setActiveStage] = useState(FIRST_LESSON_ID); // current lesson id in the curriculum
  const [theme, setTheme] = useState("volt"); // volt | cyan
  const [status, setStatus] = useState(DEFAULT_STATUS);
  const [elapsedSeconds, setElapsedSeconds] = useState(DEFAULT_STATUS.elapsedSeconds);
  const [boxes, setBoxes] = useState(DEFAULT_BOXES);
  const [stage1, setStage1] = useState(DEFAULT_STAGE1);
  const [telemetry, setTelemetry] = useState({ activeOperatives: 14820, commandInstructors: 64, liveVms: 312, attacksMitigatedToday: 1894, wall: [] });
  const [growth, setGrowth] = useState(DEFAULT_GROWTH);
  const [completedIds, setCompletedIds] = useState(["video-ports", "reading-firewall"]);
  const [openDrawer, setOpenDrawer] = useState(null); // logs | notes | files | null
  const [notes, setNotes] = useState(() => {
    try {
      return (
        window.localStorage.getItem("cyberfort_notes") ||
        "Target: 10.14.0.10 | Observed flood source: 10.14.0.42 | Block with netsh advfirewall"
      );
    } catch {
      return "Target: 10.14.0.10 | Observed flood source: 10.14.0.42";
    }
  });
  const [eventLog, setEventLog] = useState([
    "00:00  Isolated CyberFort network initialized",
    "02:14  Inbound packet flood detected on eth0 (14,820 pkt/s)"
  ]);
  const [toasts, setToasts] = useState([]);
  const [apiConnected, setApiConnected] = useState(true);

  const toastCounter = useRef(0);

  const pushLog = useCallback(
    (entry) => {
      const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
      const secs = String(elapsedSeconds % 60).padStart(2, "0");
      setEventLog((prev) => [`${mins}:${secs}  ${entry}`, ...prev].slice(0, 20));
    },
    [elapsedSeconds]
  );

  const addToast = useCallback((message, variant = "info") => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev, { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem("cyberfort_notes", notes);
    } catch {
      // ignore storage errors
    }
  }, [notes]);

  const syncStatus = useCallback((nextStatus) => {
    if (!nextStatus) return;
    setStatus((prev) => {
      const merged = { ...prev, ...nextStatus };
      // currentStep is a front-end-local lesson pointer the backend does not
      // return — keep the student's place in the guided lesson across polls.
      if (nextStatus.currentStep == null) merged.currentStep = prev.currentStep;
      return merged;
    });
    if (typeof nextStatus.elapsedSeconds === "number") {
      setElapsedSeconds(nextStatus.elapsedSeconds);
    }
  }, []);

  const refreshInsights = useCallback(async () => {
    try {
      const [telRes, growthRes] = await Promise.all([
        rangeApi.getTelemetry(),
        rangeApi.getGrowth()
      ]);
      setTelemetry(telRes);
      setGrowth(growthRes);
    } catch {
      // ignore if offline
    }
  }, []);

  // Initial load from Python Flask backend
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [boxesRes, stage1Res, statusRes, telRes, growthRes] = await Promise.all([
          rangeApi.getBoxes("all"),
          rangeApi.getStage1(),
          rangeApi.getStatus(),
          rangeApi.getTelemetry(),
          rangeApi.getGrowth()
        ]);
        if (cancelled) return;
        setBoxes(boxesRes.boxes || []);
        setStage1(stage1Res.challenges || []);
        setTelemetry(telRes);
        setGrowth(growthRes);
        syncStatus(statusRes);
        setApiConnected(true);
      } catch {
        if (!cancelled) setApiConnected(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [syncStatus]);

  // 3-second polling loop against Flask /api/range/status & telemetry
  useEffect(() => {
    const intervalMs = status.boxState === "spawning" ? 1000 : 3000;
    const id = window.setInterval(async () => {
      try {
        const [nextStatus, telRes] = await Promise.all([
          rangeApi.getStatus(),
          rangeApi.getTelemetry()
        ]);
        syncStatus(nextStatus);
        setTelemetry(telRes);
        setApiConnected(true);
      } catch {
        setApiConnected(false);
      }
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [status.boxState, syncStatus]);

  // Smooth 1-second local HUD timer between 3s polls
  useEffect(() => {
    if (status.boxState !== "running" || status.attackStatus === "held") return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status.boxState, status.attackStatus]);

  const markCourseItemComplete = useCallback((itemId) => {
    setCompletedIds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));
  }, []);

  function navigateTo(view) {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openStage(stageId) {
    setActiveView("course");
    setActiveStage(stageId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSpawnBox(boxId) {
    const chosen = boxes.find((b) => b.id === boxId);
    if (chosen && chosen.comingSoon) {
      addToast(`${chosen.name} is coming soon — only the DoS lab (Bulwark) is live.`);
      return;
    }
    try {
      const next = await rangeApi.spawnBox(boxId);
      syncStatus(next);
      setActiveView("course");
      setActiveStage(next.boxType === "offense" ? "lab-offense" : "lab-defense");
      window.scrollTo({ top: 0, behavior: "smooth" });
      pushLog(`Spawned ${next.boxName} (${next.boxOs})`);
      addToast(`Spawning ${next.boxName} (${next.boxType})…`);
    } catch (err) {
      addToast(err.message || "Failed to spawn box");
    }
  }

  async function handleSelectBoxLab(boxId, targetStage) {
    setActiveView("course");
    setActiveStage(targetStage);
    if (status.boxId !== boxId) {
      await handleSpawnBox(boxId);
    }
  }

  async function handleStopAndReset() {
    try {
      const next = await rangeApi.stopAndReset();
      syncStatus(next);
      pushLog(`Stopped & reset ${status.boxName}`);
      addToast("Box stopped and reset to clean snapshot");
    } catch (err) {
      addToast(err.message || "Failed to stop box");
    }
  }

  async function handleChangeStep(step) {
    setStatus((prev) => ({ ...prev, currentStep: step }));
    try {
      const next = await rangeApi.setStep(step);
      syncStatus(next);
    } catch {
      // keep optimistic step if offline
    }
  }

  async function handleSubmitCheckpoint(answer) {
    try {
      const res = await rangeApi.submitCheckpoint(answer);
      if (res.status) syncStatus(res.status);
      if (res.ok) {
        pushLog(`Checkpoint verified (${answer.trim()}) · +25 pts`);
        addToast("+25 pts — Attacker IP verified!", "success");
        refreshInsights();
      }
      return res;
    } catch (err) {
      return { ok: false, message: err.message || "Verification failed" };
    }
  }

  async function handleSimulateMitigation() {
    try {
      const res = await rangeApi.detectMitigation();
      if (res.status) syncStatus(res.status);
      pushLog(`Firewall mitigation detected · ${status.boxName} held`);
      addToast(`+${res.awarded || 75} pts — Mitigation detected, box held!`, "success");
      refreshInsights();
    } catch (err) {
      addToast(err.message || "Failed to detect mitigation");
    }
  }

  async function handleSubmitFlag(payload) {
    try {
      const res = await rangeApi.submitFlag(payload);
      if (res.status) syncStatus(res.status);
      if (res.ok && res.awarded) {
        pushLog(res.message);
        addToast(res.message, "success");
        refreshInsights();
      }
      return res;
    } catch (err) {
      return { ok: false, message: err.message || "Invalid flag token" };
    }
  }

  async function handleSimulateState(mode) {
    try {
      const next = await rangeApi.simulateState(mode);
      syncStatus(next);
      pushLog(`Simulated state -> ${mode}`);
      refreshInsights();
    } catch (err) {
      addToast(err.message || "Failed to switch state");
    }
  }

  async function handleCompleteStage1(challengeId) {
    try {
      const res = await rangeApi.completeStage1(challengeId);
      setStage1(res.challenges || []);
      pushLog(`Stage 1 challenge solved: ${challengeId}`);
      addToast("Stage 1 drill completed (+25 pts)!", "success");
      refreshInsights();
    } catch (err) {
      addToast(err.message || "Failed to update Stage 1");
    }
  }

  function handleCopyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    addToast("Command copied to clipboard");
  }

  const stage1Bonus = stage1.filter((c) => c.solved).length * 25;
  const totalXp = 1395 + stage1Bonus + completedIds.length * 20 + (status.score || 0) * 2;
  const isLiveAttack =
    status.boxType === "defense" &&
    status.boxState === "running" &&
    status.attackStatus === "live";

  const isVideoStage = activeStage.startsWith("video-");
  const isReadingStage = activeStage.startsWith("reading-");
  const isLabStage = !isVideoStage && !isReadingStage;

  return (
    <div className="app-shell">
      <TopBar
        activeView={activeView}
        activeStage={activeStage}
        onNavigate={navigateTo}
        onOpenStage={openStage}
        onSpawnBox={handleSpawnBox}
        onResetBox={handleStopAndReset}
        isLiveAttack={isLiveAttack}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "volt" ? "cyan" : "volt"))}
        xp={totalXp}
      />

      <div className="app-main">
        {activeView === "home" && (
          <HomeScreen
            status={status}
            telemetry={telemetry}
            onNavigate={navigateTo}
            onOpenStage={openStage}
            onSpawnBox={handleSpawnBox}
            onNotify={addToast}
          />
        )}

        {activeView === "course" && (
          <CoursePlayer
            currentLessonId={activeStage}
            onSelectLesson={setActiveStage}
            completedIds={completedIds}
            onMarkComplete={markCourseItemComplete}
            onNavigate={navigateTo}
            lab={{
              status,
              elapsedSeconds,
              onStopAndReset: handleStopAndReset,
              onSpawnBox: handleSpawnBox,
              onLiveMitigate: handleSimulateMitigation,
              onChangeStep: handleChangeStep,
              onSubmitCheckpoint: handleSubmitCheckpoint,
              onCopyText: handleCopyText
            }}
          />
        )}

        {false && (
          <div className="course-shell">
            <CourseSidebar
              activeStage={activeStage}
              onSelectStage={setActiveStage}
              completedIds={completedIds}
              attackStatus={status.attackStatus}
              mitigated={status.mitigated}
              boxName={status.boxName}
              boxOs={status.boxOs}
              onSelectBoxLab={handleSelectBoxLab}
              onOpenStage1={() => navigateTo("stage1")}
            />

            <main className="course-stage">
              {isLabStage && (
                <>
                  <LabHud
                    status={status}
                    elapsedSeconds={elapsedSeconds}
                    onStopAndReset={handleStopAndReset}
                  />

                  <AlertBanner status={status} />

                  <div className="lab-stack">
                    {/* Full-Width Live Target Desktop (matches Course Video Player scale) */}
                    <VmMonitor
                      status={status}
                      onRespawn={() => handleSpawnBox(status.boxId)}
                      onLiveMitigate={handleSimulateMitigation}
                    />

                    {/* Guided Mission / Offense Flags Panel below the VM monitor */}
                    {status.boxType === "offense" || activeStage === "lab-offense" ? (
                      <OffenseFlagsPanel
                        status={status}
                        onSubmitFlag={handleSubmitFlag}
                        onCopyText={handleCopyText}
                      />
                    ) : (
                      <DefenseLessonPanel
                        status={status}
                        elapsedSeconds={elapsedSeconds}
                        onChangeStep={handleChangeStep}
                        onSubmitCheckpoint={handleSubmitCheckpoint}
                        onSimulateMitigation={handleSimulateMitigation}
                        onReplay={() => handleSpawnBox(status.boxId || "bulwark")}
                        onOpenOffense={() => navigateTo("range")}
                        onOpenVideo={() => setActiveStage("video-flood")}
                        onCopyText={handleCopyText}
                      />
                    )}
                  </div>
                </>
              )}

              {isVideoStage && (
                <CourseVideoPlayer
                  videoId={activeStage}
                  completedIds={completedIds}
                  onMarkComplete={markCourseItemComplete}
                  onNavigateStage={(next) => {
                    setActiveStage(next);
                    if (next === "lab-defense" && status.boxType !== "defense") {
                      handleSpawnBox("bulwark");
                    }
                  }}
                />
              )}

              {isReadingStage && (
                <CourseReadingView
                  readingId={activeStage}
                  attackerIp={status.attackerIp}
                  completedIds={completedIds}
                  onMarkComplete={markCourseItemComplete}
                  onCopyText={handleCopyText}
                  onNavigateStage={(next) => {
                    setActiveStage(next);
                    if (next === "lab-defense" && status.boxType !== "defense") {
                      handleSpawnBox("bulwark");
                    }
                  }}
                />
              )}

              {openDrawer && (
                <section className="utility-drawer" aria-live="polite">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 8
                    }}
                  >
                    <strong style={{ color: "var(--accent-400)" }}>
                      {openDrawer === "logs"
                        ? "Live Telemetry & Event Feed (/api/range/status)"
                        : openDrawer === "notes"
                        ? "Analyst Scratchpad (Auto-saved)"
                        : "Field Cheat Sheets & Lab Files"}
                    </strong>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => setOpenDrawer(null)}
                    >
                      Close ✕
                    </button>
                  </div>

                  {openDrawer === "logs" && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                      <pre
                        className="mono"
                        style={{
                          margin: 0,
                          fontSize: 11.5,
                          color: "var(--text-secondary)",
                          whiteSpace: "pre-wrap"
                        }}
                      >
                        {eventLog.join("\n")}
                      </pre>
                      <pre
                        className="mono"
                        style={{
                          margin: 0,
                          fontSize: 11,
                          color: "var(--text-muted)",
                          whiteSpace: "pre-wrap"
                        }}
                      >
                        {JSON.stringify(
                          {
                            boxId: status.boxId,
                            boxState: status.boxState,
                            attackStatus: status.attackStatus,
                            score: status.score,
                            currentStep: status.currentStep,
                            mitigated: status.mitigated
                          },
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  )}

                  {openDrawer === "notes" && (
                    <textarea
                      className="input-mono"
                      rows={3}
                      style={{ width: "100%", height: "auto", padding: 10 }}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      aria-label="Analyst notes"
                    />
                  )}

                  {openDrawer === "files" && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                      {[
                        {
                          name: "netsh_block.bat",
                          cmd: `netsh advfirewall firewall add rule name="Block Attacker" dir=in action=block remoteip=${status.attackerIp}`
                        },
                        {
                          name: "ufw_deny.sh",
                          cmd: `sudo ufw insert 1 deny from ${status.attackerIp} to any`
                        },
                        {
                          name: "kali_recon.sh",
                          cmd: `nmap -sC -sV ${status.targetIp}`
                        }
                      ].map((f) => (
                        <div
                          key={f.name}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "6px 10px",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)"
                          }}
                        >
                          <span className="mono" style={{ fontSize: 12 }}>
                            {f.name}
                          </span>
                          <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            onClick={() => handleCopyText(f.cmd)}
                          >
                            Copy
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </main>

            <aside className="utility-rail" aria-label="Lab utility tools">
              {[
                { id: "logs", icon: "≡", label: "Logs" },
                { id: "notes", icon: "✎", label: "Notes" },
                { id: "files", icon: "▤", label: "Files" }
              ].map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  className={`rail-tool ${openDrawer === tool.id ? "is-open" : ""}`}
                  onClick={() => setOpenDrawer((cur) => (cur === tool.id ? null : tool.id))}
                >
                  <span style={{ fontSize: 15 }}>{tool.icon}</span>
                  <span>{tool.label}</span>
                </button>
              ))}
            </aside>
          </div>
        )}

        {activeView === "range" && (
          <RangeScreen
            boxes={boxes}
            onSpawnBox={handleSpawnBox}
            onOpenStage1={() => navigateTo("stage1")}
            onResumeActiveLab={() => openStage("lab-defense")}
            onJumpToModule={(stageId) => openStage(stageId)}
            mitigated={status.mitigated}
            completedIds={completedIds}
          />
        )}

        {activeView === "stage1" && (
          <Stage1Screen
            challenges={stage1}
            onComplete={handleCompleteStage1}
            onOpenRange={() => navigateTo("range")}
          />
        )}

        {activeView === "design" && (
          <DesignSystemScreen
            onTriggerToast={addToast}
            onOpenRange={() => navigateTo("range")}
          />
        )}
      </div>

      <Footer
        apiConnected={apiConnected}
        onNavigate={navigateTo}
        onOpenStage={openStage}
        onSpawnBox={handleSpawnBox}
      />

      <ToastRegion toasts={toasts} />
    </div>
  );
}
