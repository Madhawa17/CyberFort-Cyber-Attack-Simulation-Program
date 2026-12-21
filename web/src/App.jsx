import React, { useCallback, useEffect, useState } from "react";
import { rangeApi } from "./api/rangeApi";
import { TopBar } from "./components/TopBar";
import { Footer } from "./components/Footer";
import { HomeScreen } from "./components/HomeScreen";
import { RangeScreen } from "./components/RangeScreen";
import { ToastRegion } from "./components/ToastRegion";
import { CoursePlayer } from "./components/CoursePlayer";
import { OpsLogScreen } from "./components/OpsLogScreen";
import { FIRST_LESSON_ID } from "./curriculum";

const DEFAULT_STATUS = {
  boxId: "bulwark",
  boxName: "Bulwark",
  boxType: "defense",
  boxOs: "Windows 10",
  targetIp: "192.168.56.20",
  attackerIp: "192.168.56.1",
  boxState: "stopped",
  spawnPhase: "queued",
  attackStatus: "stopped",
  score: 0,
  maxScore: 100,
  elapsedSeconds: 0,
  currentStep: 0,
  checkpointSolved: false,
  mitigated: false,
  streamUrl: "",
  flags: []
};

const DEFAULT_BOXES = [
  {
    id: "bulwark",
    name: "Bulwark",
    type: "defense",
    os: "Windows 10",
    difficulty: "easy",
    points: 100,
    description:
      "Mitigate a live inbound UDP packet flood using the Windows Defender Firewall.",
    targetIp: "192.168.56.20",
    attackerIp: "192.168.56.1",
    comingSoon: false
  }
];

const DEFAULT_TELEMETRY = {
  activeOperatives: 14820,
  commandInstructors: 64,
  liveVms: 312,
  attacksMitigatedToday: 1894,
  wall: []
};

export default function App() {
  const [activeView, setActiveView] = useState("home"); // home | course | range | opslog
  const [activeStage, setActiveStage] = useState(FIRST_LESSON_ID); // current lesson id
  const [theme, setTheme] = useState("volt"); // volt | cyan
  const [status, setStatus] = useState(DEFAULT_STATUS);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [boxes, setBoxes] = useState(DEFAULT_BOXES);
  const [telemetry, setTelemetry] = useState(DEFAULT_TELEMETRY);
  const [completedIds, setCompletedIds] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [apiConnected, setApiConnected] = useState(true);

  const addToast = useCallback((message, variant = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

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
      setTelemetry(await rangeApi.getTelemetry());
    } catch {
      // ignore if offline
    }
  }, []);

  // Initial load from the Flask backend.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [boxesRes, statusRes, telRes] = await Promise.all([
          rangeApi.getBoxes("all"),
          rangeApi.getStatus(),
          rangeApi.getTelemetry()
        ]);
        if (cancelled) return;
        setBoxes(boxesRes.boxes || []);
        setTelemetry(telRes);
        syncStatus(statusRes);
        setApiConnected(true);
      } catch {
        if (!cancelled) setApiConnected(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [syncStatus]);

  // Poll status + telemetry (faster while a box is spawning).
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

  // Smooth 1-second HUD timer between polls.
  useEffect(() => {
    if (status.boxState !== "running" || status.attackStatus === "held") return;
    const id = window.setInterval(() => setElapsedSeconds((p) => p + 1), 1000);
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
      openStage("lab-defense");
      addToast(`Spawning ${next.boxName || "Bulwark"}…`);
    } catch (err) {
      addToast(err.message || "Failed to spawn box");
    }
  }

  async function handleStopAndReset() {
    try {
      syncStatus(await rangeApi.stopAndReset());
      addToast("Box stopped and reset to a clean snapshot");
    } catch (err) {
      addToast(err.message || "Failed to stop box");
    }
  }

  async function handleChangeStep(step) {
    setStatus((prev) => ({ ...prev, currentStep: step }));
    try {
      syncStatus(await rangeApi.setStep(step));
    } catch {
      // keep the optimistic step if offline
    }
  }

  async function handleSubmitCheckpoint(answer) {
    try {
      const res = await rangeApi.submitCheckpoint(answer);
      if (res.status) syncStatus(res.status);
      if (res.ok) {
        addToast("+25 pts — attacker IP verified!", "success");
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
      addToast("Mitigation detected — box held!", "success");
      refreshInsights();
    } catch (err) {
      addToast(err.message || "Failed to detect mitigation");
    }
  }

  function handleCopyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    addToast("Command copied to clipboard");
  }

  const totalXp = 1200 + completedIds.length * 25 + (status.score || 0) * 2;
  const isLiveAttack =
    status.boxType === "defense" &&
    status.boxState === "running" &&
    status.attackStatus === "live";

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

        {activeView === "range" && (
          <RangeScreen
            boxes={boxes}
            onSpawnBox={handleSpawnBox}
            onOpenStage1={() => openStage(FIRST_LESSON_ID)}
            onResumeActiveLab={() => openStage("lab-defense")}
            onJumpToModule={(stageId) => openStage(stageId)}
            mitigated={status.mitigated}
            completedIds={completedIds}
          />
        )}

        {activeView === "opslog" && <OpsLogScreen onNavigate={navigateTo} />}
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
