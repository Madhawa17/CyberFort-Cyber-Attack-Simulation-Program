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
  } else if (d.box_type === "defense") {
    flagsPanel.classList.add("hidden");
    if (d.lesson) {
      // A guided lesson supersedes the bare objective panel.
      objectivePanel.classList.add("hidden");
      renderLesson(d.lesson);
    } else if (d.objective) {
      document.getElementById("lesson-panel").classList.add("hidden");
      objectivePanel.classList.remove("hidden");
      document.getElementById("obj-text").textContent = d.objective.text;
      const st = document.getElementById("obj-status");
      st.textContent = d.objective.status;
      st.className = `pill ${d.objective.status === "solved" ? "solved" : "active"}`;
      document.getElementById("obj-hint").textContent =
        d.objective.hint || "Hint unlocks once the box is live.";
    }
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

// ---- guided lesson ----------------------------------------------------

const lessonPanel = document.getElementById("lesson-panel");
const lessonRail = document.getElementById("lesson-rail");
const lessonBody = document.getElementById("lesson-body");

let lessonCurKey = null;   // which segment the body is currently showing
let watchTimer = null;     // countdown interval for a "watch" step

function esc(s) {
  const d = document.createElement("div");
  d.textContent = s == null ? "" : String(s);
  return d.innerHTML;
}

function renderLesson(lesson) {
  lessonPanel.classList.remove("hidden");

  // progress rail — always refreshed (cheap, reflects server state)
  lessonRail.innerHTML = lesson.segments.map((s, i) => `
    <div class="rail-step ${s.status}">
      <span class="rail-dot">${s.status === "done" ? "✓" : i + 1}</span>
      <span class="rail-label">${esc(s.title)}</span>
    </div>`).join('<span class="rail-sep"></span>');

  // body — only re-rendered when the current step changes, so countdowns and
  // typed input survive the 3s status poll.
  const seg = lesson.complete ? null : lesson.segments[lesson.index];
  const key = lesson.complete ? "__complete__" : `${lesson.index}:${seg.id}`;
  if (key === lessonCurKey) return;
  lessonCurKey = key;
  if (watchTimer) { clearInterval(watchTimer); watchTimer = null; }

  if (lesson.complete) {
    lessonBody.innerHTML =
      `<div class="lesson-done"><h3>Lesson complete 🎉</h3>
       <p class="hint">Great work — you can stop the box now.</p></div>`;
    return;
  }
  if (seg.type === "watch") return renderWatch(seg);
  if (seg.type === "lecture") return renderLecture(seg);
  if (seg.type === "checkpoint") return renderCheckpoint(seg);
  if (seg.type === "task") return renderTask(seg);
  if (seg.type === "done") return renderClosing(seg);
}

function cmdBlock(cmd) {
  if (!cmd) return "";
  return `<div class="cmd"><code>${esc(cmd)}</code>
    <button class="cmd-copy" type="button">copy</button></div>`;
}

function wireCopy() {
  const c = lessonBody.querySelector(".cmd-copy");
  if (c) c.addEventListener("click", () => {
    const code = lessonBody.querySelector(".cmd code");
    navigator.clipboard?.writeText(code.textContent);
    c.textContent = "copied";
    setTimeout(() => (c.textContent = "copy"), 1500);
  });
}

function renderWatch(seg) {
  lessonBody.innerHTML = `
    <h3>${esc(seg.title)}</h3>
    <div class="lesson-text">${seg.body || ""}</div>
    <button id="lesson-continue" class="primary" disabled>Continue (<span id="watch-n">${seg.seconds}</span>)</button>`;
  let n = seg.seconds;
  const btn = document.getElementById("lesson-continue");
  const span = document.getElementById("watch-n");
  watchTimer = setInterval(() => {
    n -= 1;
    if (n <= 0) {
      clearInterval(watchTimer); watchTimer = null;
      btn.disabled = false;
      btn.textContent = "Continue";
    } else { span.textContent = n; }
  }, 1000);
  btn.addEventListener("click", advanceLesson);
}

function renderLecture(seg) {
  const video = seg.video
    ? `<div class="lesson-video"><iframe src="${esc(seg.video)}" allowfullscreen
         title="lecture"></iframe></div>` : "";
  lessonBody.innerHTML = `
    <h3>${esc(seg.title)}</h3>
    ${video}
    <div class="lesson-text">${seg.body_html || ""}</div>
    ${cmdBlock(seg.command)}
    <button id="lesson-continue" class="primary">Continue</button>`;
  wireCopy();
  document.getElementById("lesson-continue").addEventListener("click", advanceLesson);
}

function renderCheckpoint(seg) {
  lessonBody.innerHTML = `
    <h3>${esc(seg.title)}</h3>
    <div class="lesson-text">${esc(seg.question)}</div>
    <div class="flag-submit">
      <input id="lesson-answer" type="text" placeholder="your answer" autocomplete="off">
      <button id="lesson-answer-btn" class="primary">Submit</button>
    </div>
    ${seg.hint ? `<p class="hint">Hint: ${esc(seg.hint)}</p>` : ""}
    <p id="lesson-answer-msg" class="meta"></p>`;
  const input = document.getElementById("lesson-answer");
  const submit = () => answerCheckpoint(input.value);
  document.getElementById("lesson-answer-btn").addEventListener("click", submit);
  input.addEventListener("keydown", e => { if (e.key === "Enter") submit(); });
  input.focus();
}

function renderTask(seg) {
  lessonBody.innerHTML = `
    <h3>${esc(seg.title)} <span class="pts">+${seg.points} pts</span></h3>
    <div class="lesson-text">${seg.instruction || ""}</div>
    ${cmdBlock(seg.command)}
    <p class="task-wait">⏳ Waiting for you to do this on the VM — this ticks
       green automatically.</p>`;
  wireCopy();
}

function renderClosing(seg) {
  lessonBody.innerHTML = `
    <h3>${esc(seg.title)}</h3>
    <div class="lesson-text">${seg.body || ""}</div>
    <button id="lesson-continue" class="primary">Finish</button>`;
  document.getElementById("lesson-continue").addEventListener("click", advanceLesson);
}

async function advanceLesson() {
  await fetch("/api/range/lesson/advance", { method: "POST" });
  lessonCurKey = null;          // force a fresh body on next poll
  refreshStatus();
}

async function answerCheckpoint(value) {
  const msg = document.getElementById("lesson-answer-msg");
  const v = (value || "").trim();
  if (!v) return;
  const res = await fetch("/api/range/lesson/answer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value: v }),
  });
  const d = await res.json();
  if (d.result === "correct") {
    msg.textContent = "✅ Correct!";
    lessonCurKey = null;
    refreshStatus();
  } else if (d.result === "wrong") {
    msg.textContent = "❌ Not quite — look again at the monitor.";
  } else {
    msg.textContent = d.error || "Error.";
  }
}

loadCatalog();
