/* ==========================================================================
   CyberFort Front-End Controller (Vanilla JS)
   Class-driven DOM state updates designed for Flask /api/range/status (~3s)
   polling with automatic offline standalone simulation fallback.
   ========================================================================== */

(function () {
  "use strict";

  var BOX_CATALOG = {
    bulwark: {
      id: "bulwark",
      name: "Bulwark",
      type: "defense",
      os: "Windows 10",
      points: 100,
      targetIp: "10.14.0.10",
      attackerIp: "10.14.0.42",
      cmd: 'netsh advfirewall firewall add rule name="Block Attacker" dir=in action=block remoteip=10.14.0.42'
    },
    "bastion-gate": {
      id: "bastion-gate",
      name: "Bastion Gate",
      type: "defense",
      os: "Ubuntu 22.04",
      points: 150,
      targetIp: "10.14.1.22",
      attackerIp: "10.14.1.77",
      cmd: "sudo ufw insert 1 deny from 10.14.1.77 to any port 22"
    },
    "ironclad-dc": {
      id: "ironclad-dc",
      name: "Ironclad DC",
      type: "defense",
      os: "Win Server 2019",
      points: 200,
      targetIp: "10.14.4.10",
      attackerIp: "10.14.4.91",
      cmd: 'netsh advfirewall firewall add rule name="Block SMB Enum" dir=in action=block remoteip=10.14.4.91'
    },
    nightjar: {
      id: "nightjar",
      name: "Nightjar",
      type: "offense",
      os: "Debian 12",
      points: 100,
      targetIp: "10.14.2.18",
      attackerIp: "10.14.2.5"
    },
    glasshouse: {
      id: "glasshouse",
      name: "Glasshouse",
      type: "offense",
      os: "Ubuntu 22.04",
      points: 150,
      targetIp: "10.14.3.14",
      attackerIp: "10.14.2.5"
    },
    vaultline: {
      id: "vaultline",
      name: "Vaultline",
      type: "offense",
      os: "Windows 10",
      points: 200,
      targetIp: "10.14.5.31",
      attackerIp: "10.14.2.5"
    }
  };

  var state = {
    boxId: "bulwark",
    boxName: "Bulwark",
    boxType: "defense",
    boxOs: "Windows 10",
    targetIp: "10.14.0.10",
    attackerIp: "10.14.0.42",
    boxState: "running", // spawning | running | error | stopped
    spawnPhase: "finding", // queued | starting | finding
    attackStatus: "live", // waiting | live | held | stopped
    score: 0,
    maxScore: 100,
    elapsedSeconds: 134,
    currentStep: 0,
    checkpointSolved: false,
    mitigated: false,
    streamUrl: "",
    flags: [
      { id: "user", label: "User Foothold", path: "/home/deploy/user.txt", points: 30, token: "CF{n1ghtj4r_f00th0ld_9c21}", captured: true },
      { id: "config", label: "Service Secret", path: "/etc/nightjar/config.flag", points: 30, token: "CF{n1ghtj4r_c0nf1g_s3cr3t}", captured: false },
      { id: "root", label: "Root Escalation", path: "/root/root.txt", points: 40, token: "CF{n1ghtj4r_r00t_pwn3d}", captured: false }
    ]
  };

  var apiOnline = false;
  var watchCountdown = 5;
  var watchTimerId = null;
  var activeDrawer = null;
  var activeTheme = "volt";

  // ------------------------------------------------------------------------
  // Utilities
  // ------------------------------------------------------------------------
  function formatTime(totalSeconds) {
    var safe = Math.max(0, Number(totalSeconds) || 0);
    var mins = Math.floor(safe / 60);
    var secs = safe % 60;
    return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  }

  function showToast(message, variant) {
    var region = document.getElementById("toast-region");
    if (!region) return;
    var el = document.createElement("div");
    el.className = "toast" + (variant === "success" ? " toast--success" : "");
    el.textContent = message;
    region.appendChild(el);
    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  function apiPost(url, body) {
    if (!apiOnline) return Promise.resolve(null);
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    })
      .then(function (res) {
        return res.json().catch(function () { return null; });
      })
      .catch(function () {
        return null;
      });
  }

  // ------------------------------------------------------------------------
  // Navigation & Coursera Stage Switching
  // ------------------------------------------------------------------------
  function showScreen(screenId) {
    document.querySelectorAll(".screen").forEach(function (sec) {
      sec.classList.toggle("is-active", sec.id === screenId);
    });
    document.querySelectorAll(".nav-tab[data-screen-target]").forEach(function (tab) {
      tab.classList.toggle("is-active", tab.getAttribute("data-screen-target") === screenId);
    });
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function showStage(stageId) {
    showScreen("screen-lab-defense");
    document.querySelectorAll(".stage-panel").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.id === stageId);
    });
    document.querySelectorAll(".syllabus-item[data-stage-target]").forEach(function (item) {
      item.classList.toggle("is-active", item.getAttribute("data-stage-target") === stageId);
    });
  }

  // ------------------------------------------------------------------------
  // Core Class-Driven State Renderer (applyRangeStatus)
  // ------------------------------------------------------------------------
  function applyRangeStatus(payload) {
    if (!payload || typeof payload !== "object") return;
    Object.keys(payload).forEach(function (k) {
      if (payload[k] !== undefined) state[k] = payload[k];
    });

    if (state.boxType === "offense") {
      renderOffenseLab();
      return;
    }
    renderDefenseLab();
  }

  function renderDefenseLab() {
    var boxMeta = BOX_CATALOG[state.boxId] || BOX_CATALOG.bulwark;
    var boxName = state.boxName || boxMeta.name;
    var boxOs = state.boxOs || boxMeta.os;
    var targetIp = state.targetIp || boxMeta.targetIp;
    var attackerIp = state.attackerIp || boxMeta.attackerIp;
    var firewallCmd = boxMeta.cmd || ('netsh advfirewall firewall add rule name="Block Attacker" dir=in action=block remoteip=' + attackerIp);

    // Update box labels across HUD & sidebar
    document.getElementById("defense-box-title").textContent = boxName;
    document.getElementById("defense-box-os").textContent = boxOs;
    document.getElementById("nav-defense-name").textContent = boxName;
    document.getElementById("syllabus-box-name").textContent = boxName + " (" + boxOs + ")";
    document.getElementById("respawn-box-name").textContent = boxName;
    document.getElementById("sim-taskbar-host").textContent = "⊞ Start · " + boxName;
    document.getElementById("sim-taskbar-ip").textContent = targetIp + " · Connected";
    document.getElementById("sim-attacker-ip").textContent = attackerIp;
    document.getElementById("hint-ip-code").textContent = attackerIp;
    document.getElementById("debrief-attacker-ip").textContent = attackerIp;
    document.getElementById("firewall-cmd-1").textContent = firewallCmd;
    document.getElementById("firewall-cmd-2").textContent = firewallCmd;

    // Timer & Score
    document.getElementById("hud-timer").textContent = formatTime(state.elapsedSeconds);
    document.getElementById("hud-score").textContent = state.score + " / " + state.maxScore;
    document.getElementById("hud-score-tile").classList.toggle("is-complete", state.score >= state.maxScore);
    document.getElementById("final-score-readout").textContent = state.score + " / " + state.maxScore;
    document.getElementById("debrief-time").textContent = formatTime(state.elapsedSeconds);

    // Topbar LIVE pill & Attack Status Chip
    var navLivePill = document.getElementById("nav-live-pill");
    var attackChip = document.getElementById("attack-status-chip");
    var attackText = document.getElementById("attack-status-text");
    attackChip.classList.remove("is-waiting", "is-live", "is-held", "is-stopped");
    navLivePill.classList.remove("is-held", "is-hidden");

    if (state.boxState === "stopped" || state.boxState === "error") {
      attackChip.classList.add("is-stopped");
      attackText.textContent = "Stopped";
      navLivePill.classList.add("is-hidden");
    } else if (state.attackStatus === "held" || state.mitigated) {
      attackChip.classList.add("is-held");
      attackText.textContent = "Mitigated · Held";
      navLivePill.textContent = "HELD";
      navLivePill.classList.add("is-held");
    } else if (state.attackStatus === "waiting") {
      attackChip.classList.add("is-waiting");
      attackText.textContent = "Attack: Waiting";
      navLivePill.textContent = "BOOT";
    } else {
      attackChip.classList.add("is-live");
      attackText.textContent = "Attack: LIVE";
      navLivePill.textContent = "LIVE";
    }

    // Coursera Sidebar Goal & Syllabus Item State
    var goalLabel = document.getElementById("goal-progress-label");
    var goalSub = document.getElementById("goal-progress-sub");
    var sylItem = document.getElementById("syllabus-bulwark");
    var sylIcon = document.getElementById("syllabus-bulwark-icon");
    var sylMeta = document.getElementById("syllabus-bulwark-meta");
    if (state.mitigated) {
      goalLabel.textContent = "Today's Goal · 3/3";
      goalSub.textContent = "Daily target cleared! Week 2 streak locked in.";
      sylItem.classList.remove("is-live");
      sylItem.classList.add("is-done");
      sylIcon.textContent = "✓";
      sylMeta.textContent = "Mitigated · " + state.maxScore + " pts";
      sylMeta.style.color = "var(--success-300)";
    } else {
      goalLabel.textContent = "Today's Goal · 1/3";
      goalSub.textContent = "Finish 2 more items today to lock in your Week 2 streak!";
      sylItem.classList.remove("is-done");
      sylItem.classList.add("is-live");
      sylIcon.textContent = "!";
      sylMeta.textContent = "Live VM · " + state.maxScore + " pts";
      sylMeta.style.color = "var(--danger-300)";
    }

    // Contextual Banner Slot
    renderBanner(targetIp);

    // VM Monitor Frame & Overlays
    renderVmMonitor(attackerIp, firewallCmd);

    // Guided Lesson Rail & Active Step
    renderLessonSteps();

    // Update utility drawer logs if open
    if (activeDrawer === "logs") renderDrawer("logs");
  }

  function renderBanner(targetIp) {
    var slot = document.getElementById("lab-banner-slot");
    if (!slot) return;
    if (state.boxState === "error") {
      slot.innerHTML =
        '<div class="alert-banner alert-banner--error" role="alert">' +
        '<div class="alert-banner__content"><span>!</span><div><strong>Failed to start VM</strong> — hypervisor allocation timed out. Stop &amp; reset to retry.</div></div>' +
        "</div>";
    } else if (state.boxState === "spawning") {
      slot.innerHTML =
        '<div class="alert-banner alert-banner--info" role="status">' +
        '<div class="alert-banner__content"><span>◌</span><div><strong>Preparing isolated lab</strong> — live desktop stream will appear automatically.</div></div>' +
        "</div>";
    } else if (state.boxState === "stopped") {
      slot.innerHTML = "";
    } else if (state.attackStatus === "held" || state.mitigated) {
      slot.innerHTML =
        '<div class="alert-banner alert-banner--success" role="status">' +
        '<div class="alert-banner__content"><span>✓</span><div><strong>Box held</strong> — mitigation detected, inbound flood dropped to 0 pkt/s.</div></div>' +
        '<span class="mono" style="font-size:12px;">SCORE: ' + state.score + " / " + state.maxScore + "</span>" +
        "</div>";
    } else if (state.attackStatus === "waiting") {
      slot.innerHTML =
        '<div class="alert-banner alert-banner--info" role="status">' +
        '<div class="alert-banner__content"><span>●</span><div><strong>Target online</strong> — attacker traffic begins momentarily.</div></div>' +
        '<span class="mono" style="font-size:12px;">TARGET: ' + targetIp + "</span>" +
        "</div>";
    } else {
      slot.innerHTML =
        '<div class="alert-banner alert-banner--attack" role="status">' +
        '<div class="alert-banner__content"><span class="hazard-tag">/// ALERT</span><div><strong>Attack is live</strong> — block the source on the target</div></div>' +
        '<span class="mono" style="font-size:12px;">TARGET: ' + targetIp + "</span>" +
        "</div>";
    }
  }

  function renderVmMonitor(attackerIp, firewallCmd) {
    var monitor = document.getElementById("defense-monitor");
    var liveDot = document.getElementById("vm-live-dot");
    var iframe = document.getElementById("vm-iframe");
    var simDesktop = document.getElementById("vm-sim-desktop");
    var ovSpawning = document.getElementById("vm-overlay-spawning");
    var ovError = document.getElementById("vm-overlay-error");
    var ovStopped = document.getElementById("vm-overlay-stopped");

    monitor.classList.remove("is-under-attack", "is-held");
    liveDot.classList.remove("is-spawning", "is-error");
    ovSpawning.classList.remove("is-visible");
    ovError.classList.remove("is-visible");
    ovStopped.classList.remove("is-visible");

    if (state.boxState === "spawning") {
      liveDot.classList.add("is-spawning");
      ovSpawning.classList.add("is-visible");
      renderBootPhase();
      iframe.hidden = true;
      simDesktop.hidden = false;
      return;
    }

    if (state.boxState === "error") {
      liveDot.classList.add("is-error");
      ovError.classList.add("is-visible");
      iframe.hidden = true;
      simDesktop.hidden = false;
      return;
    }

    if (state.boxState === "stopped") {
      ovStopped.classList.add("is-visible");
      iframe.hidden = true;
      simDesktop.hidden = false;
      return;
    }

    // Running state
    var hasStream = Boolean(state.streamUrl);
    if (hasStream) {
      if (iframe.getAttribute("src") !== state.streamUrl) {
        iframe.setAttribute("src", state.streamUrl);
      }
      iframe.hidden = false;
      simDesktop.hidden = true;
      document.getElementById("btn-fullscreen-vm").setAttribute("href", state.streamUrl);
    } else {
      iframe.hidden = true;
      simDesktop.hidden = false;
      document.getElementById("btn-fullscreen-vm").setAttribute("href", "#fullscreen-novnc");
    }

    var simWin = document.getElementById("sim-attack-window");
    var simTitle = document.getElementById("sim-attack-win-title");
    var simBadge = document.getElementById("sim-attack-win-badge");
    var simRate = document.getElementById("sim-pkt-rate");
    var simConn = document.getElementById("sim-conn-status");
    var simCmd = document.getElementById("sim-cmd-typed");

    simWin.classList.remove("is-held");
    if (state.attackStatus === "held" || state.mitigated) {
      monitor.classList.add("is-held");
      simWin.classList.add("is-held");
      simTitle.textContent = "✓ Network Attack Monitor — eth0 (MITIGATED)";
      simBadge.textContent = "HELD";
      simRate.textContent = "0 pkt/s";
      simRate.style.color = "var(--success-400)";
      simConn.textContent = "Healthy · Legitimate traffic restored";
      simConn.style.color = "var(--success-300)";
      simCmd.textContent = firewallCmd + "  [Ok.]";
    } else if (state.attackStatus === "waiting") {
      simTitle.textContent = "Network Attack Monitor — eth0 (Standby)";
      simBadge.textContent = "WAIT";
      simRate.textContent = "18 pkt/s";
      simRate.style.color = "var(--warning-300)";
      simConn.textContent = "Monitoring interface… attack queued";
      simConn.style.color = "var(--warning-300)";
      simCmd.textContent = "_";
    } else {
      monitor.classList.add("is-under-attack");
      simTitle.textContent = "⚠ Network Attack Monitor — eth0";
      simBadge.textContent = "LIVE";
      simRate.textContent = "14,820 pkt/s";
      simRate.style.color = "var(--danger-500)";
      simConn.textContent = "Service degraded · dropping connections";
      simConn.style.color = "var(--danger-300)";
      simCmd.textContent = "_";
    }
  }

  function renderBootPhase() {
    var phase = state.spawnPhase || "queued";
    var titleEl = document.getElementById("spawning-title");
    var subEl = document.getElementById("spawning-subtitle");
    subEl.textContent = "Provisioning isolated cyber range network for " + (state.boxName || "Bulwark") + ".";

    var sQueued = document.getElementById("boot-step-queued");
    var sStart = document.getElementById("boot-step-starting");
    var sFind = document.getElementById("boot-step-finding");
    [sQueued, sStart, sFind].forEach(function (el) {
      el.classList.remove("is-active", "is-done");
    });

    if (phase === "queued") {
      titleEl.textContent = "Queued…";
      sQueued.classList.add("is-active");
      sQueued.firstElementChild.textContent = "◌";
      sStart.firstElementChild.textContent = "○";
      sFind.firstElementChild.textContent = "○";
    } else if (phase === "starting") {
      titleEl.textContent = "Starting VMs…";
      sQueued.classList.add("is-done");
      sQueued.firstElementChild.textContent = "✓";
      sStart.classList.add("is-active");
      sStart.firstElementChild.textContent = "◌";
      sFind.firstElementChild.textContent = "○";
    } else {
      titleEl.textContent = "Finding the target…";
      sQueued.classList.add("is-done");
      sQueued.firstElementChild.textContent = "✓";
      sStart.classList.add("is-done");
      sStart.firstElementChild.textContent = "✓";
      sFind.classList.add("is-active");
      sFind.firstElementChild.textContent = "◌";
    }
  }

  function renderLessonSteps() {
    var step = Math.max(0, Math.min(5, Number(state.currentStep) || 0));
    document.getElementById("lesson-step-counter").textContent = "Step " + (step + 1) + " of 6";

    document.querySelectorAll("#defense-progress-rail .rail-step").forEach(function (btn, idx) {
      var isDone = idx < step || (idx === 5 && state.mitigated);
      var isCurrent = idx === step && !(idx === 5 && state.mitigated);
      btn.classList.toggle("is-done", isDone);
      btn.classList.toggle("is-current", isCurrent);
      if (isCurrent) btn.setAttribute("aria-current", "step");
      else btn.removeAttribute("aria-current");
      btn.querySelector(".rail-step__dot").textContent = isDone ? "✓" : String(idx + 1);
    });

    document.querySelectorAll("#stage-lab-defense [data-step-card]").forEach(function (card) {
      card.classList.toggle("is-active", Number(card.getAttribute("data-step-card")) === step);
    });

    var btnStep3 = document.getElementById("btn-step3-continue");
    if (btnStep3) btnStep3.disabled = !state.checkpointSolved;

    var detector = document.getElementById("task-detector");
    var dIcon = document.getElementById("task-detector-icon");
    var dText = document.getElementById("task-detector-text");
    if (state.mitigated) {
      detector.classList.add("is-detected");
      dIcon.textContent = "✓";
      dText.textContent = "Firewall rule detected on VM — attack traffic dropped!";
    } else {
      detector.classList.remove("is-detected");
      dIcon.textContent = "⏳";
      dText.textContent = "Waiting for you to do this on the VM — ticks green automatically";
    }
  }

  function renderOffenseLab() {
    var boxMeta = BOX_CATALOG[state.boxId] || BOX_CATALOG.nightjar;
    var flags = state.flags || [];
    var capturedCount = flags.filter(function (f) { return f.captured; }).length;
    var score = flags.reduce(function (sum, f) { return sum + (f.captured ? f.points : 0); }, 0);
    var maxScore = state.maxScore || boxMeta.points || 100;
    var pct = maxScore ? Math.min(100, Math.round((score / maxScore) * 100)) : 0;

    document.getElementById("offense-box-title").textContent = state.boxName || boxMeta.name;
    document.getElementById("offense-box-os").textContent = "Kali Attacker → " + (state.boxOs || boxMeta.os);
    document.getElementById("nav-offense-name").textContent = state.boxName || boxMeta.name;
    document.getElementById("offense-timer").textContent = formatTime(state.elapsedSeconds);
    document.getElementById("offense-score-val").textContent = score + " / " + maxScore;
    document.getElementById("offense-score-tile").classList.toggle("is-complete", score >= maxScore);

    var targetIp = state.targetIp || boxMeta.targetIp;
    document.getElementById("offense-target-ip").textContent = targetIp;
    document.getElementById("offense-banner-ip").textContent = "TARGET: " + targetIp;
    document.getElementById("kali-win-title").textContent = "kali@attacker: ~/" + (state.boxId || "nightjar");
    document.getElementById("kali-nmap-ip").textContent = targetIp;
    document.getElementById("kali-taskbar-target").textContent = "Target: " + targetIp;
    document.getElementById("kali-recon-cmd").textContent = "nmap -sC -sV " + targetIp;

    document.getElementById("flags-count-label").textContent = capturedCount + " / " + flags.length + " flags captured";
    document.getElementById("flags-progress-bar").setAttribute("aria-valuenow", String(pct));
    document.getElementById("flags-progress-fill").style.width = pct + "%";

    var list = document.getElementById("offense-flag-list");
    list.innerHTML = flags
      .map(function (flag) {
        if (flag.captured) {
          return (
            '<li class="flag-item is-captured">' +
            '<div><div style="font-weight:600;font-size:13px;">✓ ' + flag.label + '</div>' +
            '<div class="mono" style="font-size:11px;color:var(--text-muted);">' + flag.path + "</div></div>" +
            '<span class="mono" style="font-size:12px;color:var(--success-300);font-weight:700;">' + flag.points + " pts · Captured</span>" +
            "</li>"
          );
        }
        return (
          '<li class="flag-item">' +
          '<div><div style="font-weight:600;font-size:13px;">○ ' + flag.label + '</div>' +
          '<div class="mono" style="font-size:11px;color:var(--text-muted);">' + flag.path + "</div></div>" +
          '<button type="button" class="btn btn--secondary btn--sm" data-capture-flag="' + flag.id + '">' + flag.points + " pts · Capture</button>" +
          "</li>"
        );
      })
      .join("");
  }

  // ------------------------------------------------------------------------
  // Step 1 Countdown Timer
  // ------------------------------------------------------------------------
  function startWatchCountdown() {
    if (watchTimerId) window.clearInterval(watchTimerId);
    watchCountdown = 5;
    var btn = document.getElementById("btn-step1-continue");
    var hint = document.getElementById("watch-timer-hint");
    if (!btn) return;
    btn.disabled = true;
    btn.textContent = "Continue in " + watchCountdown + "s";
    hint.textContent = "Observing live flood…";

    watchTimerId = window.setInterval(function () {
      watchCountdown -= 1;
      if (watchCountdown <= 0) {
        window.clearInterval(watchTimerId);
        watchTimerId = null;
        btn.disabled = false;
        btn.textContent = "Continue";
        hint.textContent = "Observation complete";
      } else {
        btn.textContent = "Continue in " + watchCountdown + "s";
      }
    }, 1000);
  }

  // ------------------------------------------------------------------------
  // Utility Drawer (Logs / Notes / Files)
  // ------------------------------------------------------------------------
  function renderDrawer(kind) {
    var drawer = document.getElementById("utility-drawer");
    var title = document.getElementById("drawer-title");
    var body = document.getElementById("drawer-body");

    document.querySelectorAll(".rail-tool[data-drawer]").forEach(function (btn) {
      btn.classList.toggle("is-open", btn.getAttribute("data-drawer") === kind);
    });

    if (!kind) {
      activeDrawer = null;
      drawer.classList.remove("is-open");
      return;
    }

    activeDrawer = kind;
    drawer.classList.add("is-open");

    if (kind === "logs") {
      title.textContent = "Live Telemetry & /api/range/status";
      body.textContent =
        "mode=" + (apiOnline ? "flask-polling-3s" : "offline-preview") +
        " | boxId=" + state.boxId +
        " | boxState=" + state.boxState +
        " | attackStatus=" + state.attackStatus +
        " | score=" + state.score + "/" + state.maxScore +
        " | step=" + (state.currentStep + 1) + "/6";
    } else if (kind === "notes") {
      title.textContent = "Analyst Scratchpad";
      body.textContent =
        "Target IP: " + state.targetIp +
        " | Observed Attacker IP: " + state.attackerIp +
        " | Action: netsh advfirewall inbound block rule";
    } else {
      title.textContent = "Lab Reference Files";
      body.textContent =
        "1) netsh_firewall_cheatsheet.txt  2) eth0_syn_flood_sample.pcap  3) bulwark_runbook.md";
    }
  }

  // ------------------------------------------------------------------------
  // Event Wiring
  // ------------------------------------------------------------------------
  document.addEventListener("click", function (e) {
    var screenBtn = e.target.closest("[data-screen-target]");
    if (screenBtn) {
      e.preventDefault();
      showScreen(screenBtn.getAttribute("data-screen-target"));
      return;
    }

    var stageBtn = e.target.closest("[data-stage-target]");
    if (stageBtn) {
      e.preventDefault();
      showStage(stageBtn.getAttribute("data-stage-target"));
      return;
    }

    var stepBtn = e.target.closest("[data-step], [data-goto-step]");
    if (stepBtn) {
      var nextStep = Number(stepBtn.getAttribute("data-step") || stepBtn.getAttribute("data-goto-step"));
      state.currentStep = nextStep;
      renderLessonSteps();
      apiPost("/api/range/step", { step: nextStep });
      return;
    }

    var copyBtn = e.target.closest("[data-copy-target]");
    if (copyBtn) {
      var targetEl = document.getElementById(copyBtn.getAttribute("data-copy-target"));
      if (targetEl) {
        var text = targetEl.textContent.trim();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(function () {});
        }
        var prev = copyBtn.textContent;
        copyBtn.textContent = "Copied ✓";
        showToast("Command copied to clipboard");
        window.setTimeout(function () { copyBtn.textContent = prev; }, 1600);
      }
      return;
    }

    var spawnBtn = e.target.closest("[data-spawn-box]");
    if (spawnBtn) {
      var boxId = spawnBtn.getAttribute("data-spawn-box");
      spawnBox(boxId);
      return;
    }

    var filterBtn = e.target.closest("[data-box-filter]");
    if (filterBtn) {
      var filter = filterBtn.getAttribute("data-box-filter");
      document.querySelectorAll("[data-box-filter]").forEach(function (b) {
        var active = b.getAttribute("data-box-filter") === filter;
        b.classList.toggle("btn--primary", active);
        b.classList.toggle("btn--ghost", !active);
      });
      document.querySelectorAll("#range-box-grid .box-card").forEach(function (card) {
        var type = card.getAttribute("data-box-type");
        card.classList.toggle("is-hidden", filter !== "all" && type !== filter);
      });
      return;
    }

    var simBtn = e.target.closest("[data-sim-state]");
    if (simBtn) {
      simulateSystemState(simBtn.getAttribute("data-sim-state"));
      return;
    }

    var captureBtn = e.target.closest("[data-capture-flag]");
    if (captureBtn) {
      captureFlag({ flagId: captureBtn.getAttribute("data-capture-flag") });
      return;
    }

    var drawerBtn = e.target.closest("[data-drawer]");
    if (drawerBtn) {
      var kind = drawerBtn.getAttribute("data-drawer");
      renderDrawer(activeDrawer === kind ? null : kind);
      return;
    }

    var stage1Btn = e.target.closest("[data-stage1-toggle]");
    if (stage1Btn) {
      var chId = stage1Btn.getAttribute("data-stage1-toggle");
      stage1Btn.textContent = "Completed ✓";
      stage1Btn.classList.remove("btn--primary");
      stage1Btn.classList.add("btn--secondary");
      var row = stage1Btn.closest(".lab-hud");
      var badge = row && row.querySelector(".badge");
      if (badge) {
        badge.className = "badge badge--easy";
        badge.textContent = "Solved · Complete";
      }
      showToast("Stage 1 drill completed!", "success");
      apiPost("/api/stage1/" + encodeURIComponent(chId) + "/complete", {});
    }
  });

  // Step 1 Continue button
  document.getElementById("btn-step1-continue").addEventListener("click", function () {
    state.currentStep = 1;
    renderLessonSteps();
    apiPost("/api/range/step", { step: 1 });
  });

  // Checkpoint Form
  document.getElementById("checkpoint-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var input = document.getElementById("attacker-ip-input");
    var feedback = document.getElementById("checkpoint-feedback");
    var val = (input.value || "").trim();
    var expected = state.attackerIp || "10.14.0.42";

    if (apiOnline) {
      apiPost("/api/range/checkpoint", { answer: val }).then(function (res) {
        if (!res) return;
        feedback.textContent = res.message;
        feedback.style.color = res.ok ? "var(--success-300)" : "var(--danger-300)";
        if (res.status) applyRangeStatus(res.status);
        if (res.ok) showToast("+25 pts — Attacker identified!", "success");
      });
      return;
    }

    if (val === expected) {
      if (!state.checkpointSolved) {
        state.checkpointSolved = true;
        state.score = Math.min(state.maxScore, state.score + 25);
        showToast("+25 pts — Attacker IP verified!", "success");
      }
      feedback.textContent = "✓ Correct — " + expected + " is the flood source.";
      feedback.style.color = "var(--success-300)";
      applyRangeStatus(state);
    } else {
      feedback.textContent = "Not quite. Check the Source IP in the red Attack Monitor window.";
      feedback.style.color = "var(--danger-300)";
    }
  });

  document.getElementById("btn-toggle-hint").addEventListener("click", function () {
    var hint = document.getElementById("checkpoint-hint");
    hint.hidden = !hint.hidden;
    this.textContent = hint.hidden ? "Show hint" : "Hide hint";
  });

  // Simulate VM rule detection
  document.getElementById("btn-simulate-mitigation").addEventListener("click", function () {
    if (apiOnline) {
      apiPost("/api/range/mitigate", {}).then(function (res) {
        if (res && res.status) applyRangeStatus(res.status);
        showToast("+" + ((res && res.awarded) || 75) + " pts — Box held!", "success");
      });
      return;
    }
    var gained = state.maxScore - state.score;
    state.mitigated = true;
    state.checkpointSolved = true;
    state.attackStatus = "held";
    state.score = state.maxScore;
    state.currentStep = 5;
    applyRangeStatus(state);
    showToast("+" + gained + " pts — Firewall rule verified!", "success");
  });

  // Stop & Reset + Replay + Error Retry + Respawn
  function stopAndReset() {
    if (apiOnline) {
      apiPost("/api/range/stop", {}).then(function (status) {
        if (status) applyRangeStatus(status);
        showToast("Box stopped and reset to snapshot");
      });
      return;
    }
    state.boxState = "stopped";
    state.attackStatus = "stopped";
    state.score = 0;
    state.currentStep = 0;
    state.checkpointSolved = false;
    state.mitigated = false;
    applyRangeStatus(state);
    showToast("Box stopped and reset to snapshot");
  }

  document.getElementById("btn-stop-reset").addEventListener("click", stopAndReset);
  document.getElementById("btn-error-retry").addEventListener("click", stopAndReset);
  document.getElementById("btn-offense-stop").addEventListener("click", function () {
    stopAndReset();
    showScreen("screen-range");
  });

  document.getElementById("btn-respawn-box").addEventListener("click", function () {
    spawnBox(state.boxId || "bulwark");
  });

  document.getElementById("btn-replay-lab").addEventListener("click", function () {
    spawnBox(state.boxId || "bulwark");
  });

  function spawnBox(boxId) {
    var meta = BOX_CATALOG[boxId] || BOX_CATALOG.bulwark;
    if (meta.type === "offense") {
      showScreen("screen-lab-offense");
      if (apiOnline) {
        apiPost("/api/range/spawn", { boxId: meta.id }).then(function (s) {
          if (s) applyRangeStatus(s);
        });
      } else {
        state.boxId = meta.id;
        state.boxName = meta.name;
        state.boxType = "offense";
        state.boxOs = meta.os;
        state.targetIp = meta.targetIp;
        state.attackerIp = meta.attackerIp;
        state.maxScore = meta.points;
        state.boxState = "running";
        applyRangeStatus(state);
      }
      showToast("Spawning " + meta.name + " (Offense)...");
      return;
    }

    showStage("stage-lab-defense");
    if (apiOnline) {
      apiPost("/api/range/spawn", { boxId: meta.id }).then(function (s) {
        if (s) applyRangeStatus(s);
      });
      showToast("Spawning " + meta.name + "...");
      return;
    }

    // Local animated spawn progression: Queued -> Starting VMs -> Finding target -> Live
    state.boxId = meta.id;
    state.boxName = meta.name;
    state.boxType = "defense";
    state.boxOs = meta.os;
    state.targetIp = meta.targetIp;
    state.attackerIp = meta.attackerIp;
    state.maxScore = meta.points;
    state.score = 0;
    state.elapsedSeconds = 0;
    state.currentStep = 0;
    state.checkpointSolved = false;
    state.mitigated = false;
    state.boxState = "spawning";
    state.spawnPhase = "queued";
    state.attackStatus = "waiting";
    applyRangeStatus(state);

    window.setTimeout(function () {
      state.spawnPhase = "starting";
      applyRangeStatus(state);
    }, 800);
    window.setTimeout(function () {
      state.spawnPhase = "finding";
      applyRangeStatus(state);
    }, 1600);
    window.setTimeout(function () {
      state.boxState = "running";
      state.attackStatus = "live";
      applyRangeStatus(state);
      startWatchCountdown();
      showToast(meta.name + " online — attack traffic live!");
    }, 2400);
  }

  function captureFlag(payload) {
    if (apiOnline) {
      apiPost("/api/range/flag", payload).then(function (res) {
        if (!res) return;
        var fb = document.getElementById("flag-feedback");
        fb.textContent = res.message;
        fb.style.color = res.ok ? "var(--success-300)" : "var(--danger-300)";
        if (res.status) applyRangeStatus(res.status);
        if (res.ok && res.awarded) showToast(res.message, "success");
      });
      return;
    }

    var fb = document.getElementById("flag-feedback");
    var cleanToken = (payload.token || "").trim();
    var match = state.flags.find(function (f) {
      return (payload.flagId && f.id === payload.flagId) || (cleanToken && f.token === cleanToken);
    });
    if (!match) {
      fb.textContent = "Invalid flag token. Check your Kali output.";
      fb.style.color = "var(--danger-300)";
      return;
    }
    if (!match.captured) {
      match.captured = true;
      showToast("+" + match.points + " pts — " + match.label + " captured!", "success");
    }
    fb.textContent = "✓ " + match.label + " verified!";
    fb.style.color = "var(--success-300)";
    renderOffenseLab();
  }

  document.getElementById("flag-submit-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var inp = document.getElementById("flag-input");
    if (!inp.value.trim()) return;
    captureFlag({ token: inp.value });
    inp.value = "";
  });

  function simulateSystemState(mode) {
    if (apiOnline) {
      apiPost("/api/range/simulate-state", { mode: mode }).then(function (s) {
        if (s) applyRangeStatus(s);
      });
      return;
    }
    state.boxType = "defense";
    if (mode === "spawning-queued") {
      state.boxState = "spawning"; state.spawnPhase = "queued"; state.attackStatus = "waiting";
    } else if (mode === "spawning-starting") {
      state.boxState = "spawning"; state.spawnPhase = "starting"; state.attackStatus = "waiting";
    } else if (mode === "spawning-finding") {
      state.boxState = "spawning"; state.spawnPhase = "finding"; state.attackStatus = "waiting";
    } else if (mode === "waiting") {
      state.boxState = "running"; state.attackStatus = "waiting"; state.mitigated = false;
    } else if (mode === "live") {
      state.boxState = "running"; state.attackStatus = "live"; state.mitigated = false;
    } else if (mode === "held") {
      state.boxState = "running"; state.attackStatus = "held"; state.mitigated = true;
      state.checkpointSolved = true; state.score = state.maxScore; state.currentStep = 5;
    } else if (mode === "error") {
      state.boxState = "error"; state.attackStatus = "stopped";
    } else if (mode === "stopped") {
      state.boxState = "stopped"; state.attackStatus = "stopped";
    }
    applyRangeStatus(state);
  }

  // Theme Toggle (Volt vs Cyan)
  document.getElementById("btn-theme-toggle").addEventListener("click", function () {
    activeTheme = activeTheme === "volt" ? "cyan" : "volt";
    document.documentElement.setAttribute("data-theme", activeTheme);
    this.textContent = activeTheme === "volt" ? "Theme: Volt" : "Theme: Cyan";
    showToast("Switched theme to " + (activeTheme === "volt" ? "Cyber Volt" : "SOC Cyan"));
  });

  document.getElementById("btn-close-drawer").addEventListener("click", function () {
    renderDrawer(null);
  });

  document.getElementById("btn-demo-toast").addEventListener("click", function () {
    showToast("+25 pts — Attacker IP verified!", "success");
  });

  // ------------------------------------------------------------------------
  // Flask /api/range/status ~3s Polling Loop (auto-detected)
  // ------------------------------------------------------------------------
  function pollRangeStatus() {
    fetch("/api/range/status")
      .then(function (res) {
        if (!res.ok) throw new Error("not ok");
        return res.json();
      })
      .then(function (data) {
        apiOnline = true;
        applyRangeStatus(data);
      })
      .catch(function () {
        apiOnline = false;
      });
  }

  // Initial render + local elapsed ticker
  applyRangeStatus(state);
  startWatchCountdown();

  window.setInterval(function () {
    if (!apiOnline && state.boxState === "running" && state.attackStatus !== "held") {
      state.elapsedSeconds += 1;
      var timerEl = document.getElementById("hud-timer");
      if (timerEl && state.boxType === "defense") {
        timerEl.textContent = formatTime(state.elapsedSeconds);
      }
    }
  }, 1000);

  if (window.location.protocol.indexOf("http") === 0) {
    pollRangeStatus();
    window.setInterval(pollRangeStatus, 3000);
  }

  window.CyberFortRange = {
    applyRangeStatus: applyRangeStatus,
    getState: function () { return Object.assign({}, state); }
  };
})();
