// src/api/analysis.js

// Use same-origin API in Docker via Vite proxy (/api -> main-backend:8000)
// If you run frontend locally without Docker, you can set VITE_API_BASE=http://127.0.0.1:8000
const API_BASE = import.meta.env.VITE_API_BASE?.replace(/\/$/, "") || "/api";

function clampMinInt(value, min, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.floor(n));
}

async function request(path, opts = {}) {
  const res = await fetch(`${API_BASE}${path}`, opts);

  if (!res.ok) {
    let msg = "";
    try {
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const j = await res.json();
        msg = j?.detail ? String(j.detail) : JSON.stringify(j);
      } else {
        msg = await res.text();
      }
    } catch {
      msg = "";
    }
    throw new Error(msg || `HTTP ${res.status}`);
  }

  if (res.status === 204) return null;

  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return res.json();
  return res.text();
}

// -------------------- Core endpoints --------------------

// HW4 backend validates limit >= 10 (you saw it error on limit=5)
export function getCoins(limit = 300) {
  const safeLimit = clampMinInt(limit, 10, 300);
  return request(`/coins?limit=${encodeURIComponent(safeLimit)}`);
}

// OHLCV MUST have enough rows for indicators to work.
// Force minimum 200 even if caller passes 5.
export function getOhlcv(symbol, limit = 3650) {
  const safeLimit = clampMinInt(limit, 200, 3650);
  return request(
    `/ohlcv?symbol=${encodeURIComponent(symbol)}&limit=${encodeURIComponent(
      safeLimit
    )}`
  );
}

export function getTechnical(symbol, timeframe = "1d") {
  return request(
    `/analysis/technical?symbol=${encodeURIComponent(
      symbol
    )}&timeframe=${encodeURIComponent(timeframe)}`
  );
}

// -------------------- Extra analyses endpoints --------------------

export function getLstm(symbol, horizon = 30, lookback = 30) {
  return request(
    `/analysis/lstm?symbol=${encodeURIComponent(
      symbol
    )}&horizon=${encodeURIComponent(horizon)}&lookback=${encodeURIComponent(
      lookback
    )}`
  );
}

export function getOnchain(symbol, days = 90) {
  return request(
    `/analysis/onchain?symbol=${encodeURIComponent(symbol)}&days=${encodeURIComponent(
      days
    )}`
  );
}

// NOTE: In HW4 you likely don’t have /analysis/mood.
// If your backend doesn’t have it, this will fail.
// You can either remove mood from UI or map it to /analysis/sentiment, etc.
// Keep it for now if you implemented it.
export function getMood(symbol) {
  return request(`/analysis/mood?symbol=${encodeURIComponent(symbol)}`);
}

export function getSentiment(symbol, days = 30) {
  return request(
    `/analysis/sentiment?symbol=${encodeURIComponent(
      symbol
    )}&days=${encodeURIComponent(days)}`
  );
}

export function postSentiment(texts = []) {
  return request(`/analysis/sentiment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts }),
  });
}

// If HW4 gateway doesn’t expose this route anymore, remove the button from UI.
// Otherwise keep it.
export function runPipeline() {
  return request(`/pipeline/run`, { method: "POST" });
}
