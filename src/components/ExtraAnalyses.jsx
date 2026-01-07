import { useEffect, useMemo, useState } from "react";
import { getLstm, getOnchain, getMood, getSentiment, runPipeline } from "../api/analysis";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ReferenceArea,
} from "recharts";

const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function md(dateStr) {
  return typeof dateStr === "string" ? dateStr.slice(5) : dateStr; // MM-DD
}

function compact(n) {
  if (n === null || n === undefined) return "—";
  const x = Number(n);
  if (!Number.isFinite(x)) return "—";
  const abs = Math.abs(x);
  if (abs >= 1e12) return `${nf2.format(x / 1e12)}T`;
  if (abs >= 1e9) return `${nf2.format(x / 1e9)}B`;
  if (abs >= 1e6) return `${nf2.format(x / 1e6)}M`;
  if (abs >= 1e3) return `${nf2.format(x / 1e3)}K`;
  return nf0.format(x);
}

function daysOld(yyyyMmDd) {
  if (!yyyyMmDd) return null;
  const d = new Date(yyyyMmDd + "T00:00:00");
  const now = new Date();
  const diff = Math.floor((now - d) / (1000 * 60 * 60 * 24));
  return Number.isFinite(diff) ? diff : null;
}

function Pill({ text, tone = "neutral" }) {
  const bg =
    tone === "good"
      ? "rgba(34,197,94,0.15)"
      : tone === "bad"
        ? "rgba(239,68,68,0.15)"
        : "rgba(148,163,184,0.15)";

  const border =
    tone === "good"
      ? "rgba(34,197,94,0.35)"
      : tone === "bad"
        ? "rgba(239,68,68,0.35)"
        : "rgba(148,163,184,0.35)";

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "6px 10px",
        borderRadius: 999,
        background: bg,
        border: `1px solid ${border}`,
        fontSize: 13,
        letterSpacing: 0.2,
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </span>
  );
}

function Card({ title, subtitle, children, right }) {
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div
        className="card-header"
        style={{ display: "flex", justifyContent: "space-between", gap: 12 }}
      >
        <div>
          <h2 className="page-title" style={{ margin: 0, fontSize: 18 }}>
            {title}
          </h2>
          {subtitle ? (
            <p className="page-subtitle" style={{ marginTop: 6 }}>
              {subtitle}
            </p>
          ) : null}
        </div>
        {right ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            {right}
          </div>
        ) : null}
      </div>
      <div style={{ padding: 12 }}>{children}</div>
    </div>
  );
}

function MiniStat({ label, value, hint }) {
  return (
    <div
      style={{
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 12,
        padding: "8px 10px",
        background: "rgba(0,0,0,0.10)",
        minWidth: 140,
      }}
    >
      <div style={{ fontSize: 11, opacity: 0.75, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 800 }}>{value}</div>
      {hint ? <div style={{ fontSize: 11, opacity: 0.65, marginTop: 4 }}>{hint}</div> : null}
    </div>
  );
}

function MetricCard({ title, value, hint }) {
  return (
    <div
      style={{
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 12,
        padding: 12,
        background: "rgba(0,0,0,0.08)",
      }}
    >
      <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 18, fontWeight: 700 }}>{value}</div>
      {hint ? <div style={{ marginTop: 6, fontSize: 11, opacity: 0.65 }}>{hint}</div> : null}
    </div>
  );
}

function toDateObj(yyyyMmDd) {
  // safe parse: treat as UTC-ish day
  return new Date(`${yyyyMmDd}T00:00:00`);
}

function stdev(arr) {
  if (!arr || arr.length < 2) return 0;
  const m = arr.reduce((s, x) => s + x, 0) / arr.length;
  const v = arr.reduce((s, x) => s + (x - m) * (x - m), 0) / (arr.length - 1);
  return Math.sqrt(v);
}

export default function ExtraAnalyses({ symbol }) {
  const [lstm, setLstm] = useState(null);
  const [onchain, setOnchain] = useState(null);
  const [mood, setMood] = useState(null);
  const [sentiment, setSentiment] = useState(null);

  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  async function reloadAll() {
    if (!symbol) return;
    setLoading(true);
    setErr("");
    try {
      const [lstmData, onchainData, moodData] = await Promise.all([
        getLstm(symbol, 30, 30),
        getOnchain(symbol, 90),
        getMood(symbol),
      ]);

      const sentimentData = await getSentiment(symbol, 30);

      setLstm(lstmData);
      setOnchain(onchainData);
      setMood(moodData);
      setSentiment(sentimentData);
    } catch (e) {
      setErr(e?.message || "Failed to load analyses");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reloadAll();
  }, [symbol]);

  const asOf = lstm?.as_of || mood?.as_of || onchain?.metrics?.as_of || null;
  const staleDays = daysOld(asOf);

  const forecastStart = lstm?.forecast_start || null;

  const lastClose =
    lstm?.history?.length ? Number(lstm.history[lstm.history.length - 1].close) : null;

  const lastPred =
    lstm?.predictions?.length ? Number(lstm.predictions[lstm.predictions.length - 1].predicted) : null;

  const deltaPct = lastClose && lastPred ? ((lastPred - lastClose) / lastClose) * 100 : null;

  const m = onchain?.metrics ?? {};
  const moodM = mood?.metrics ?? {};

  const moodTone =
    mood?.label === "bullish" ? "good" : mood?.label === "bearish" ? "bad" : "neutral";

  const sentTone =
    sentiment?.label === "positive"
      ? "good"
      : sentiment?.label === "negative"
        ? "bad"
        : "neutral";

  const metrics = lstm?.metrics || null;

  // ---- Build chart data + add “premium” forecast band + anchor point ----
  const { chartData, oneYearData, zoomData, zoomDomain, forecastEnd, sigmaPct } = useMemo(() => {
    const hist = lstm?.history || [];
    const preds = lstm?.predictions || [];
    const start = lstm?.forecast_start || null;

    // volatility estimate (std of daily returns last 30 days)
    let sigma = 0;
    if (hist.length >= 35) {
      const closes = hist.map((x) => Number(x.close ?? 0)).filter((x) => Number.isFinite(x) && x > 0);
      const rets = [];
      for (let i = 1; i < closes.length; i++) {
        rets.push((closes[i] - closes[i - 1]) / closes[i - 1]);
      }
      const tail = rets.slice(-30);
      sigma = stdev(tail);
    }
    // fallback if data weird
    if (!Number.isFinite(sigma) || sigma <= 0) sigma = 0.015; // ~1.5% daily stdev fallback

    const map = new Map();

    for (const h of hist) {
      map.set(h.date, {
        date: h.date,
        close: Number(h.close ?? 0),
        predicted: null,
        predLow: null,
        predBand: null,
      });
    }

    for (const p of preds) {
      const ex = map.get(p.date) || {
        date: p.date,
        close: null,
        predicted: null,
        predLow: null,
        predBand: null,
      };
      ex.predicted = Number(p.predicted ?? 0);
      map.set(p.date, ex);
    }

    // Anchor point: put predicted = lastClose at forecastStart so dashed line starts connected
    if (start && lastClose != null) {
      const ex = map.get(start) || {
        date: start,
        close: lastClose,
        predicted: null,
        predLow: null,
        predBand: null,
      };
      // don’t overwrite a real close if present, but ensure it exists
      if (ex.close == null) ex.close = lastClose;
      ex.predicted = lastClose;
      map.set(start, ex);
    }

    // Confidence band: ±2σ around predicted for forecast points (simple visual)
    const twoSigma = 2 * sigma;
    for (const [k, v] of map.entries()) {
      if (v.predicted != null && v.close == null) {
        const pred = Number(v.predicted);
        const low = pred * (1 - twoSigma);
        const high = pred * (1 + twoSigma);
        v.predLow = low;
        v.predBand = high - low; // stacked area trick
        map.set(k, v);
      } else {
        v.predLow = null;
        v.predBand = null;
        map.set(k, v);
      }
    }

    const all = Array.from(map.values()).sort((a, b) => (a.date > b.date ? 1 : -1));

    // Determine forecast end date
    const forecastEndDate = preds.length ? preds[preds.length - 1].date : null;

    // Last 365 days (overview) + forecast
    const cutoff1y = new Date();
    cutoff1y.setDate(cutoff1y.getDate() - 365);

    const oneY = all.filter((r) => {
      const d = toDateObj(r.date);
      const isRecent = d >= cutoff1y;
      const isForecast = r.close == null && r.predicted != null;
      return isRecent || isForecast;
    });

    // Zoom = last 90 days + forecast
    const cutoffZoom = new Date();
    cutoffZoom.setDate(cutoffZoom.getDate() - 90);

    const zoom = all.filter((r) => {
      const d = toDateObj(r.date);
      const isRecent = d >= cutoffZoom;
      const isForecast = r.close == null && r.predicted != null;
      return isRecent || isForecast;
    });

    // Compute zoom domain so forecast is visually clear
    const vals = zoom
      .flatMap((r) => [r.close, r.predicted, r.predLow, r.predLow != null && r.predBand != null ? r.predLow + r.predBand : null])
      .filter((x) => x != null && Number.isFinite(Number(x)));

    let domain = undefined;
    if (vals.length) {
      const mn = Math.min(...vals.map(Number));
      const mx = Math.max(...vals.map(Number));
      const pad = (mx - mn) * 0.06 || mx * 0.03 || 1;
      domain = [Math.max(0, mn - pad), mx + pad];
    }

    return {
      chartData: all,
      oneYearData: oneY,
      zoomData: zoom,
      zoomDomain: domain,
      forecastEnd: forecastEndDate,
      sigmaPct: sigma * 100,
    };
  }, [lstm, lastClose]);

  async function handleRunPipeline() {
    try {
      setRunning(true);
      await runPipeline();
      await reloadAll();
    } catch (e) {
      setErr(e?.message || "Pipeline run failed");
    } finally {
      setRunning(false);
    }
  }

  if (loading) {
    return (
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header">
          <h2 className="page-title" style={{ margin: 0, fontSize: 18 }}>
            Extra Analyses
          </h2>
          <p className="page-subtitle" style={{ marginTop: 6 }}>
            Loading forecast • network activity • mood…
          </p>
        </div>
        <div className="skeleton" style={{ margin: 12 }}>
          Loading…
        </div>
      </div>
    );
  }

  if (err) {
    return (
      <div className="card" style={{ marginTop: 16, padding: 12 }}>
        <p className="error-text">{err}</p>
        <button className="btn" onClick={reloadAll} style={{ marginTop: 10 }}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <Card
      title={`Extra Analyses (${symbol})`}
      subtitle="Forecast • Network activity (proxy) • Market mood • Sentiment"
      right={
        <>
          {asOf ? (
            <Pill
              tone={staleDays != null && staleDays > 2 ? "bad" : "neutral"}
              text={
                staleDays != null && staleDays > 2
                  ? `Data is ${staleDays}d old (as of ${asOf})`
                  : `Data as of ${asOf}`
              }
            />
          ) : null}
          <Pill tone={moodTone} text={`Mood: ${mood?.label ?? "—"}`} />
          <Pill
            tone={sentTone}
            text={`Sentiment: ${sentiment?.label ?? "—"} (${nf2.format(sentiment?.avg_compound ?? 0)})`}
          />
          <button className="btn" onClick={reloadAll}>
            Refresh
          </button>
          <button className="btn" onClick={handleRunPipeline} disabled={running}>
            {running ? "Running pipeline…" : "Run pipeline"}
          </button>
        </>
      }
    >
      {/* 1) PRICE + FORECAST (Premium) */}
      <div className="detail-chart-card" style={{ marginBottom: 14 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
            marginBottom: 10,
          }}
        >
          <div>
            <h3 className="chart-title" style={{ marginTop: 0 }}>
              Price history + {lstm?.horizon ?? 30}-day forecast
            </h3>
            <div style={{ opacity: 0.82, fontSize: 13 }}>
              Solid line = real close • Dashed line = forecast • Shaded zone = forecast window
            </div>
            <div style={{ opacity: 0.70, fontSize: 12, marginTop: 4 }}>
              Forecast band ≈ ±2σ (30D vol: {nf2.format(sigmaPct ?? 0)}%)
            </div>
            {lstm?.mode ? (
              <div style={{ opacity: 0.65, fontSize: 12, marginTop: 4 }}>
                Forecast model: {lstm.mode}
                {metrics ? ` • RMSE ${nf0.format(metrics.rmse ?? 0)} • MAPE ${nf2.format(metrics.mape ?? 0)}% • R² ${nf2.format(metrics.r2 ?? 0)}` : ""}
              </div>
            ) : null}
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <MiniStat label="Last close" value={lastClose == null ? "—" : nf0.format(lastClose)} />
            <MiniStat label="End forecast" value={lastPred == null ? "—" : nf0.format(lastPred)} />
            <MiniStat
              label="Expected change"
              value={deltaPct == null ? "—" : `${deltaPct >= 0 ? "+" : ""}${nf2.format(deltaPct)}%`}
            />
          </div>
        </div>

        {/* A) Zoom chart so forecast is clearly visible */}
        {zoomData.length === 0 ? (
          <p className="error-text">No forecast data.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 12 }}>
            <div
              style={{
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 14,
                padding: 10,
                background: "rgba(0,0,0,0.08)",
              }}
            >
              <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 8 }}>
                Zoom (last 90D + forecast)
              </div>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={zoomData} margin={{ left: 18, right: 14, top: 12, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={md} minTickGap={24} />
                  <YAxis
                    width={88}
                    tickFormatter={(v) => nf0.format(v)}
                    domain={zoomDomain || ["auto", "auto"]}
                  />

                  <Tooltip
                    labelFormatter={(l) => `Date: ${l}`}
                    formatter={(v, name) => {
                      const label =
                        name === "close"
                          ? "Real price"
                          : name === "predicted"
                            ? "Forecast"
                            : name === "predLow"
                              ? "Band low"
                              : name === "predBand"
                                ? "Band (high-low)"
                                : name;
                      // hide predBand in tooltip (not meaningful alone)
                      if (name === "predBand") return null;
                      return [nf0.format(Number(v)), label];
                    }}
                  />

                  <Legend
                    formatter={(value) =>
                      value === "close"
                        ? "Real price"
                        : value === "predicted"
                          ? "Forecast"
                          : value === "predBand" || value === "predLow"
                            ? null
                            : value
                    }
                  />

                  {/* Forecast window shading */}
                  {forecastStart && forecastEnd ? (
                    <ReferenceArea
                      x1={forecastStart}
                      x2={forecastEnd}
                      fill="rgba(96,165,250,0.10)"
                      strokeOpacity={0}
                    />
                  ) : null}

                  {forecastStart ? (
                    <ReferenceLine
                      x={forecastStart}
                      stroke="rgba(255,255,255,0.35)"
                      strokeDasharray="6 6"
                      label={{
                        value: "Forecast starts",
                        position: "insideTopRight",
                        fill: "rgba(255,255,255,0.7)",
                        fontSize: 12,
                      }}
                    />
                  ) : null}

                  {/* Confidence band (stacked area trick): predLow (invisible) + predBand (visible) */}
                  <Area
                    type="monotone"
                    dataKey="predLow"
                    stackId="band"
                    stroke="none"
                    fill="rgba(96,165,250,0)"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="predBand"
                    stackId="band"
                    stroke="none"
                    fill="rgba(96,165,250,0.18)"
                    isAnimationActive={false}
                  />

                  <Line type="monotone" dataKey="close" dot={false} stroke="#22c55e" strokeWidth={2} />
                  <Line
                    type="monotone"
                    dataKey="predicted"
                    dot={false}
                    stroke="#60a5fa"
                    strokeWidth={2}
                    strokeDasharray="8 6"
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* B) Overview chart (last 1Y + forecast) */}
            <div
              style={{
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 14,
                padding: 10,
                background: "rgba(0,0,0,0.06)",
              }}
            >
              <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 8 }}>
                Overview (last 1Y + forecast)
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={oneYearData} margin={{ left: 18, right: 14, top: 10, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={md} minTickGap={26} />
                  <YAxis width={88} tickFormatter={(v) => nf0.format(v)} />

                  <Tooltip
                    labelFormatter={(l) => `Date: ${l}`}
                    formatter={(v, name) => {
                      const label = name === "close" ? "Real price" : name === "predicted" ? "Forecast" : name;
                      return [nf0.format(Number(v)), label];
                    }}
                  />

                  {forecastStart && forecastEnd ? (
                    <ReferenceArea
                      x1={forecastStart}
                      x2={forecastEnd}
                      fill="rgba(96,165,250,0.08)"
                      strokeOpacity={0}
                    />
                  ) : null}

                  <Line type="monotone" dataKey="close" dot={false} stroke="#22c55e" strokeWidth={2} />
                  <Line
                    type="monotone"
                    dataKey="predicted"
                    dot={false}
                    stroke="#60a5fa"
                    strokeWidth={2}
                    strokeDasharray="8 6"
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* 2) MARKET MOOD */}
      <div style={{ marginBottom: 14 }}>
        <h3 className="chart-title" style={{ margin: "0 0 8px" }}>
          Market mood
        </h3>
        <div style={{ opacity: 0.8, fontSize: 13, marginBottom: 10 }}>
          Simple metrics that normal people understand (returns + volatility).{" "}
          {mood?.note ? `(${mood.note})` : ""}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
          }}
        >
          <MetricCard
            title="7D return"
            value={
              moodM.return_7d == null
                ? "—"
                : `${moodM.return_7d >= 0 ? "+" : ""}${nf2.format(moodM.return_7d)}%`
            }
            hint="Change vs 7 days ago."
          />
          <MetricCard
            title="30D return"
            value={
              moodM.return_30d == null
                ? "—"
                : `${moodM.return_30d >= 0 ? "+" : ""}${nf2.format(moodM.return_30d)}%`
            }
            hint="Change vs 30 days ago."
          />
          <MetricCard
            title="14D volatility"
            value={moodM.volatility_14d == null ? "—" : `${nf2.format(moodM.volatility_14d)}%`}
            hint="How “bumpy” daily moves are."
          />
        </div>
      </div>

      {/* 3) NETWORK ACTIVITY (PROXY) */}
      <div>
        <h3 className="chart-title" style={{ margin: "0 0 8px" }}>
          Network activity (proxy)
        </h3>
        <div style={{ opacity: 0.8, fontSize: 13, marginBottom: 10 }}>
          Proxy metrics derived from OHLCV volume (fallback if real on-chain not available).
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
          }}
        >
          <MetricCard title="Active addresses (proxy)" value={compact(m.active_addresses)} hint="Scaled from average volume." />
          <MetricCard title="Transactions (days)" value={compact(m.transactions)} hint="How many daily OHLCV entries we used." />
          <MetricCard title="Exchange flow (proxy)" value={compact(m.exchange_flows)} hint="Last 30D avg volume minus previous 30D." />
          <MetricCard title="Whale moves (proxy)" value={compact(m.whale_movements)} hint="Count of ≥5% daily moves." />
          <MetricCard title="Hash rate (proxy)" value={compact(m.hash_rate)} hint="Scaled from volume." />
          <MetricCard title="TVL (proxy)" value={compact(m.tvl)} hint="Scaled from avg price × activity." />
          <MetricCard title="NVT ratio (proxy)" value={nf2.format(Number(m.nvt_ratio ?? 0))} hint="Valuation/volume proxy." />
        </div>
      </div>
    </Card>
  );
}
