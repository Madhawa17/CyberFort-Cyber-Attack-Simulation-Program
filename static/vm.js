let pollTimer = null;

const startBtn = document.getElementById("start-btn");
const stopBtn = document.getElementById("stop-btn");
const startPanel = document.getElementById("start-panel");
const labPanel = document.getElementById("lab-panel");
const banner = document.getElementById("banner");
const labMessage = document.getElementById("lab-message");
const pairInfo = document.getElementById("pair-info");

// Show which machines are wired up before the student starts.
fetch("/api/vmlab/status").then(r => r.json()).then(d => {
  pairInfo.textContent = `Target ${d.target_ip}  ·  Attacker ${d.attacker_ip}`;
});

startBtn.addEventListener("click", async () => {
  startBtn.disabled = true;
  startBtn.textContent = "Starting…";
  const res = await fetch("/api/vmlab/start", { method: "POST" });
  if (!res.ok) {
    const err = await res.json();
    startBtn.disabled = false;
    startBtn.textContent = "Start VM Lab";
    pairInfo.textContent = err.error || "Could not start.";
    return;
  }
  startPanel.classList.add("hidden");
  labPanel.classList.remove("hidden");
  pollTimer = setInterval(refreshStatus, 3000);
  refreshStatus();
});

stopBtn.addEventListener("click", async () => {
  stopBtn.disabled = true;
  stopBtn.textContent = "Stopping…";
  clearInterval(pollTimer);
  await fetch("/api/vmlab/stop", { method: "POST" });
  labMessage.textContent = "Powering VMs off and restoring snapshots…";
  setTimeout(() => location.reload(), 4000);
});

async function refreshStatus() {
  const res = await fetch("/api/vmlab/status");
  if (!res.ok) return;
  const data = await res.json();

  const mins = Math.floor(data.elapsed_seconds / 60);
  const secs = String(data.elapsed_seconds % 60).padStart(2, "0");
  document.getElementById("elapsed").textContent = `${mins}:${secs}`;
  document.getElementById("score").textContent = data.score;
  document.getElementById("attack-state").textContent = data.attack_live ? "live" : "waiting";
  labMessage.textContent = data.message || "";

  banner.classList.toggle("hidden", !data.attack_live);

  if (data.stage) {
    document.getElementById("stage-title").textContent =
      `Stage ${data.stage.number}: ${data.stage.title}`;
    const statusEl = document.getElementById("stage-status");
    statusEl.textContent = data.stage.status;
    statusEl.className = `pill ${data.stage.status}`;
    document.getElementById("stage-hint").textContent =
      data.stage.hint || "Hint unlocks once the stage is active.";
  }

  if (data.status === "error") {
    labMessage.textContent = "⚠ " + data.message;
    clearInterval(pollTimer);
  }
  if (!data.active && data.status === "idle") {
    clearInterval(pollTimer);
  }
}
