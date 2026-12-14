let labId = null;
let pollTimer = null;

const startBtn = document.getElementById("start-btn");
const stopBtn = document.getElementById("stop-btn");
const startPanel = document.getElementById("start-panel");
const labPanel = document.getElementById("lab-panel");
const banner = document.getElementById("banner");

startBtn.addEventListener("click", async () => {
  startBtn.disabled = true;
  startBtn.textContent = "Starting…";
  const res = await fetch("/api/lab/start", { method: "POST" });
  const data = await res.json();
  labId = data.lab_id;

  startPanel.classList.add("hidden");
  labPanel.classList.remove("hidden");

  pollTimer = setInterval(refreshStatus, 3000);
  refreshStatus();
});

stopBtn.addEventListener("click", async () => {
  if (!labId) return;
  clearInterval(pollTimer);
  await fetch(`/api/lab/stop/${labId}`, { method: "POST" });
  location.reload();
});

async function refreshStatus() {
  if (!labId) return;
  const res = await fetch(`/api/lab/status/${labId}`);
  if (!res.ok) return;
  const data = await res.json();

  const mins = Math.floor(data.elapsed_seconds / 60);
  const secs = String(data.elapsed_seconds % 60).padStart(2, "0");
  document.getElementById("elapsed").textContent = `${mins}:${secs}`;
  document.getElementById("score").textContent = data.score;
  document.getElementById("attack-state").textContent = data.attack_live ? "live" : "waiting";

  banner.classList.toggle("hidden", !data.attack_live);

  document.getElementById("stage-title").textContent =
    `Stage ${data.stage.number}: ${data.stage.title}`;

  const statusEl = document.getElementById("stage-status");
  statusEl.textContent = data.stage.status;
  statusEl.className = `pill ${data.stage.status}`;

  document.getElementById("stage-hint").textContent =
    data.stage.hint || "Hint unlocks once the stage is active.";

  if (data.status === "stopped") {
    clearInterval(pollTimer);
  }
}
