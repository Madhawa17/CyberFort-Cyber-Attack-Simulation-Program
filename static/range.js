let pollTimer = null;
let activeBoxType = null;

const catalog = document.getElementById("catalog");
const consolePanel = document.getElementById("console");
const flagsPanel = document.getElementById("flags-panel");
const objectivePanel = document.getElementById("objective-panel");
const banner = document.getElementById("banner");

// ---- catalog ----------------------------------------------------------

async function loadCatalog() {
  const res = await fetch("/api/range/boxes");
  const data = await res.json();
  catalog.innerHTML = "";

  if (data.active_box_id) {
    // a box is already running (e.g. after a page refresh) — jump to console
    showConsole();
    return;
  }

  data.boxes.forEach(box => {
    const card = document.createElement("div");
    card.className = "stage-card box-card";
    card.innerHTML = `
      <div class="stage-head">
        <span>${box.name} <span class="muted">· ${box.os}</span></span>
        <span class="pill type-${box.type}">${box.type}</span>
      </div>
      <p class="hint">${box.blurb}</p>
      <div class="box-foot">
        <span class="muted">${box.difficulty} · ${box.total_points} pts</span>
        <button data-box="${box.id}">Spawn</button>
      </div>`;
    card.querySelector("button").addEventListener("click", () => spawn(box.id));
    catalog.appendChild(card);
  });
}

async function spawn(boxId) {
  catalog.querySelectorAll("button").forEach(b => (b.disabled = true));
  const res = await fetch("/api/range/spawn", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ box_id: boxId }),
  });
  if (!res.ok) {
    const err = await res.json();
    alert(err.error || "Could not spawn box.");
    loadCatalog();
    return;
  }
  showConsole();
}

function showConsole() {
  catalog.classList.add("hidden");
  consolePanel.classList.remove("hidden");
  pollTimer = setInterval(refreshStatus, 3000);
  refreshStatus();
}

// ---- active box -------------------------------------------------------

async function refreshStatus() {
  const res = await fetch("/api/range/status");
  if (!res.ok) return;
  const d = await res.json();
  activeBoxType = d.box_type;

  document.getElementById("box-name").textContent =
    d.box_name ? `${d.box_name}` : "Box";
  const mins = Math.floor(d.elapsed_seconds / 60);
  const secs = String(d.elapsed_seconds % 60).padStart(2, "0");
  document.getElementById("elapsed").textContent = `${mins}:${secs}`;
  document.getElementById("score").textContent = d.score;
  document.getElementById("message").textContent = d.message || "";

  // live desktop (noVNC) — set the iframe once the host bridge is up
  const desktop = document.getElementById("desktop");
  const frame = document.getElementById("vnc-frame");
  if (d.vnc_url) {
    if (frame.getAttribute("src") !== d.vnc_url) {
      frame.setAttribute("src", d.vnc_url);
      document.getElementById("desktop-popout").href = d.vnc_url;
    }
    desktop.classList.remove("hidden");
  } else {
    desktop.classList.add("hidden");
    if (frame.getAttribute("src")) frame.removeAttribute("src");
  }

  // aux stat: target IP (offense) or attack state (defense)
  if (d.box_type === "defense") {
    document.getElementById("aux-label").textContent = "Attack";
    document.getElementById("aux-val").textContent = d.attack_live ? "live" : "waiting";
    banner.classList.toggle("hidden", !d.attack_live);
  } else {
    document.getElementById("aux-label").textContent = "Target IP";
    document.getElementById("aux-val").textContent = d.target_ip || "—";
    banner.classList.add("hidden");
  }

  // owned/held badge
  const badge = document.getElementById("owned-badge");
  if (d.owned) {
    badge.classList.remove("hidden");
    badge.textContent = d.box_type === "defense" ? "held" : "owned";
    badge.className = "pill solved";
  } else {
    badge.classList.add("hidden");
  }

  if (d.box_type === "offense" && d.flags) {
    flagsPanel.classList.remove("hidden");
    objectivePanel.classList.add("hidden");
    const rows = document.getElementById("flag-rows");
    rows.innerHTML = d.flags.map(f => `
      <div class="flag-row">
        <span>${f.label} <span class="muted">(${f.points} pts)</span></span>
        <span class="pill ${f.captured ? "solved" : ""}">${f.captured ? "captured" : "—"}</span>
      </div>`).join("");
  } else if (d.box_type === "defense" && d.objective) {
    objectivePanel.classList.remove("hidden");
    flagsPanel.classList.add("hidden");
    document.getElementById("obj-text").textContent = d.objective.text;
    const st = document.getElementById("obj-status");
    st.textContent = d.objective.status;
    st.className = `pill ${d.objective.status === "solved" ? "solved" : "active"}`;
    document.getElementById("obj-hint").textContent =
      d.objective.hint || "Hint unlocks once the box is live.";
  }

  if (d.status === "error") {
    document.getElementById("message").textContent = "⚠ " + d.message;
  }
  if (!d.active && d.status === "idle") {
    clearInterval(pollTimer);
    location.reload();
  }
}

// ---- flag submission --------------------------------------------------

document.getElementById("submit-flag").addEventListener("click", submitFlag);
document.getElementById("flag-input").addEventListener("keydown", e => {
  if (e.key === "Enter") submitFlag();
});

async function submitFlag() {
  const input = document.getElementById("flag-input");
  const out = document.getElementById("submit-result");
  const flag = input.value.trim();
  if (!flag) return;
  const res = await fetch("/api/range/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ flag }),
  });
  const d = await res.json();
  if (d.result === "correct") {
    out.textContent = `✅ Correct — +${d.points} pts${d.owned ? " · box OWNED!" : ""}`;
    input.value = "";
    refreshStatus();
  } else if (d.result === "already") {
    out.textContent = "You already captured that flag.";
  } else if (d.result === "wrong") {
    out.textContent = "❌ Not a valid flag for this box.";
  } else {
    out.textContent = d.error || "Error submitting flag.";
  }
}

// ---- stop -------------------------------------------------------------

document.getElementById("stop-btn").addEventListener("click", async () => {
  const btn = document.getElementById("stop-btn");
  btn.disabled = true;
  btn.textContent = "Stopping…";
  clearInterval(pollTimer);
  await fetch("/api/range/stop", { method: "POST" });
  document.getElementById("message").textContent =
    "Powering the box off and restoring its snapshot…";
  setTimeout(() => location.reload(), 4000);
});

loadCatalog();
