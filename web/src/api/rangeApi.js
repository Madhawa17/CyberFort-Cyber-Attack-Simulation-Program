/**
 * CyberFort Flask REST API Client
 * Polls /api/range/status every ~3s and issues lab actions.
 */

async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// All endpoints are served by the real CyberFort Flask backend under /api/fe/*
// (see app.py). The backend maps its VM-lab engine onto this flat, camelCase
// shape, so the DoS (Bulwark) lab here is driven by a real VirtualBox target.
export const rangeApi = {
  getBoxes: (type = "all") => requestJson(`/api/fe/boxes?type=${encodeURIComponent(type)}`),
  getStage1: () => requestJson("/api/fe/stage1"),
  completeStage1: (id) =>
    requestJson(`/api/fe/stage1/${encodeURIComponent(id)}/complete`, { method: "POST" }),
  getStatus: () => requestJson("/api/fe/status"),
  spawnBox: (boxId) =>
    requestJson("/api/fe/spawn", {
      method: "POST",
      body: JSON.stringify({ boxId })
    }),
  stopAndReset: () => requestJson("/api/fe/stop", { method: "POST" }),
  setStep: (step) =>
    requestJson("/api/fe/step", {
      method: "POST",
      body: JSON.stringify({ step })
    }),
  submitCheckpoint: (answer) =>
    requestJson("/api/fe/checkpoint", {
      method: "POST",
      body: JSON.stringify({ answer })
    }),
  detectMitigation: () => requestJson("/api/fe/mitigate", { method: "POST" }),
  submitFlag: (payload) =>
    requestJson("/api/fe/flag", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  simulateState: (mode) =>
    requestJson("/api/fe/simulate", {
      method: "POST",
      body: JSON.stringify({ mode })
    }),
  getTelemetry: () => requestJson("/api/fe/telemetry"),
  getGrowth: () => requestJson("/api/fe/growth"),
  // Durable attack-lab records from the SQLite store (see database.py).
  getHistory: () => requestJson("/api/fe/history"),
  getLeaderboard: () => requestJson("/api/fe/leaderboard"),
  getStats: () => requestJson("/api/fe/stats")
};
