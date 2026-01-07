import { useEffect, useMemo, useState } from "react";
import { getTechnical } from "../api/analysis";

// Map UI keys -> backend keys (based on your Swagger response)
const INDICATORS = [
  // Oscillators
  { key: "rsi", label: "RSI (14)", group: "Oscillators", valueKeys: ["RSI14"], signalKey: "RSI14" },
  { key: "macd", label: "MACD", group: "Oscillators", valueKeys: ["MACD", "MACD_SIGNAL"], signalKey: "MACD" },
  { key: "stoch", label: "Stochastic", group: "Oscillators", valueKeys: ["STOCH_K", "STOCH_D"], signalKey: "STOCH" },
  { key: "adx", label: "ADX (14)", group: "Oscillators", valueKeys: ["ADX14", "DI_PLUS", "DI_MINUS"], signalKey: "ADX" },
  { key: "cci", label: "CCI (20)", group: "Oscillators", valueKeys: ["CCI20"], signalKey: "CCI20" },

  // Moving Averages
  { key: "sma", label: "SMA (20)", group: "Moving Averages", valueKeys: ["SMA20"], signalKey: "SMA20" },
  { key: "ema", label: "EMA (20)", group: "Moving Averages", valueKeys: ["EMA20"], signalKey: "EMA20" },
  { key: "wma", label: "WMA (20)", group: "Moving Averages", valueKeys: ["WMA20"], signalKey: "WMA20" },
  { key: "bb", label: "Bollinger Bands", group: "Moving Averages", valueKeys: ["BB_UPPER", "BB_LOWER"], signalKey: "BB" },
  { key: "vma", label: "Volume MA (20)", group: "Moving Averages", valueKeys: ["VOL_SMA20"], signalKey: "VOL_SMA20" },
];

function fmt(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return "-";
  if (typeof n !== "number") return String(n);
  if (Math.abs(n) >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return n.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

// Backend timeframe can vary across implementations.
// We'll try your UI value first, then a safe fallback mapping if backend rejects it.
async function getTechnicalRobust(symbol, tf) {
  try {
    return await getTechnical(symbol, tf);
  } catch (e) {
    const msg = String(e?.message || e);

    // fallback mapping for common APIs (1w -> 1wk, 1m -> 1mo)
    const fallback = tf === "1w" ? "1wk" : tf === "1m" ? "1mo" : null;
    if (!fallback) throw e;

    // only retry if it smells like a timeframe validation problem
    if (
      msg.toLowerCase().includes("timeframe") ||
      msg.toLowerCase().includes("tf") ||
      msg.toLowerCase().includes("value") ||
      msg.toLowerCase().includes("422")
    ) {
      return await getTechnical(symbol, fallback);
    }

    throw e;
  }
}

export default function TechnicalAnalysisPage({ symbol = "BTC" }) {
  const [timeframe, setTimeframe] = useState("1d");
  const [selected, setSelected] = useState(() => new Set(INDICATORS.map((i) => i.key)));

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const grouped = useMemo(() => {
    const g = {};
    for (const i of INDICATORS) (g[i.group] ??= []).push(i);
    return g;
  }, []);

  const toggle = (key) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  async function fetchAnalysis() {
    try {
      setLoading(true);
      setError("");

      // IMPORTANT: use your API wrapper (env-aware base URL) + correct query param name (timeframe)
      const res = await getTechnicalRobust(symbol, timeframe);

      setData(res);
    } catch (err) {
      console.error(err);
      setError(String(err?.message || "Failed to load technical analysis."));
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  // Fetch ONLY when symbol/timeframe changes (not on checkbox toggles)
  useEffect(() => {
    fetchAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, timeframe]);

  const finalSignal = data?.final_signal || "";

  const rows = useMemo(() => {
    if (!data) return [];

    const indicatorsObj = data?.indicators ?? {};
    const signalsObj = data?.signals ?? {};
    const overall = data?.final_signal ?? "";

    const selectedKeys = new Set(selected);

    return INDICATORS
      .filter((i) => selectedKeys.has(i.key))
      .map((i) => ({
        key: i.key,
        label: i.label,
        values: i.valueKeys
          .map((k) => [k, indicatorsObj[k]])
          .filter(([, v]) => v !== undefined),
        signal: signalsObj?.[i.signalKey] || overall || "-",
      }));
  }, [data, selected]);

  return (
    <div className="ta-page" style={{ padding: 20 }}>
      <h1>Technical Analysis</h1>

      <p>
        Coin: <b>{symbol}</b>
        {finalSignal && (
          <>
            {" "}
            · Final signal: <b>{finalSignal}</b>
          </>
        )}
      </p>

      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
        <b>Timeframe:</b>
        <button onClick={() => setTimeframe("1d")} disabled={timeframe === "1d"}>
          1 Day
        </button>
        <button onClick={() => setTimeframe("1w")} disabled={timeframe === "1w"}>
          1 Week
        </button>
        <button onClick={() => setTimeframe("1m")} disabled={timeframe === "1m"}>
          1 Month
        </button>

        <button onClick={fetchAnalysis} disabled={loading} style={{ marginLeft: 12 }}>
          Refresh
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <section style={{ padding: 12, border: "1px solid #333", borderRadius: 12 }}>
          <h2>Indicators</h2>

          {Object.entries(grouped).map(([group, items]) => (
            <div key={group}>
              <h3>{group}</h3>
              {items.map((i) => (
                <label key={i.key} style={{ display: "flex", gap: 8, margin: "6px 0" }}>
                  <input type="checkbox" checked={selected.has(i.key)} onChange={() => toggle(i.key)} />
                  {i.label}
                </label>
              ))}
            </div>
          ))}
        </section>

        <section style={{ padding: 12, border: "1px solid #333", borderRadius: 12 }}>
          <h2>Results</h2>

          {loading && <p>Loading…</p>}
          {error && <p style={{ color: "tomato" }}>{error}</p>}

          {!loading && !error && rows.length > 0 && (
            <table style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Indicator</th>
                  <th>Values</th>
                  <th>Signal</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key}>
                    <td>{r.label}</td>
                    <td>
                      {r.values.map(([k, v]) => (
                        <div key={k}>
                          <b>{k}:</b> {fmt(v)}
                        </div>
                      ))}
                    </td>
                    <td>
                      <b>{r.signal}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {data && (
            <details style={{ marginTop: 12 }}>
              <summary>Debug JSON</summary>
              <pre>{JSON.stringify(data, null, 2)}</pre>
            </details>
          )}
        </section>
      </div>
    </div>
  );
}
