import { Routes, Route, useParams, useNavigate } from "react-router-dom";
import TechnicalAnalysisPage from "./pages/TechnicalAnalysisPage";
import ExtraAnalyses from "./components/ExtraAnalyses";

import { useEffect, useState } from "react";
import "./App.css";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

import { getCoins, getOhlcv } from "./api/analysis";

const PAGE_SIZE = 60;
const OHLCV_LIMIT = 3650;

// -------------------- ROUTE WRAPPERS --------------------
function TechnicalAnalysisRoute() {
  const { symbol } = useParams();
  return <TechnicalAnalysisPage symbol={symbol} />;
}

function ExtraAnalysesRoute() {
  const { symbol } = useParams();
  const navigate = useNavigate();

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-logo">CRYPTO ETL</div>
        <div className="app-tag">Homework 4 · Patterns + Microservices</div>
      </header>

      <main className="app-main">
        <div className="card">
          <div className="detail-header">
            <button className="btn btn-ghost" onClick={() => navigate("/")}>
              ← Back to list
            </button>

            <div>
              <h1 className="page-title">Extra Analyses ({symbol})</h1>
              <p className="page-subtitle">
                LSTM forecast • On-chain metrics • Sentiment
              </p>
            </div>
          </div>

          <ExtraAnalyses symbol={symbol} />
        </div>
      </main>
    </div>
  );
}

// -------------------- APP --------------------
function App() {
  const [coins, setCoins] = useState([]);
  const [loadingCoins, setLoadingCoins] = useState(true);
  const [coinsError, setCoinsError] = useState("");
  const [selectedCoin, setSelectedCoin] = useState(null);

  useEffect(() => {
    async function loadCoins() {
      try {
        setLoadingCoins(true);
        setCoinsError("");
        const data = await getCoins(300);
        setCoins(data);
      } catch (err) {
        console.error(err);
        setCoinsError(err?.message || "Failed to fetch coins.");
      } finally {
        setLoadingCoins(false);
      }
    }
    loadCoins();
  }, []);

  return (
    <Routes>
      {/* HOME ROUTE */}
      <Route
        path="/"
        element={
          <div className="app">
            <header className="app-header">
              <div className="app-logo">CRYPTO ETL</div>
              <div className="app-tag">Homework 4 · Patterns + Microservices</div>
            </header>

            <main className="app-main">
              {!selectedCoin ? (
                <CoinsList
                  coins={coins}
                  loading={loadingCoins}
                  error={coinsError}
                  onSelect={setSelectedCoin}
                />
              ) : (
                <CoinDetails
                  coin={selectedCoin}
                  onBack={() => setSelectedCoin(null)}
                />
              )}
            </main>
          </div>
        }
      />

      {/* TECHNICAL ANALYSIS ROUTE */}
      <Route path="/analysis/:symbol" element={<TechnicalAnalysisRoute />} />

      {/* EXTRA ANALYSES ROUTE */}
      <Route path="/extras/:symbol" element={<ExtraAnalysesRoute />} />
    </Routes>
  );
}

// -------------------- COINS LIST --------------------
function CoinsList({ coins, loading, error, onSelect }) {
  const navigate = useNavigate();

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h1 className="page-title">Crypto ETL – Coins</h1>
          <p className="page-subtitle">
            List of top coins from MongoDB.
          </p>
          {error && <p className="error-text">{error}</p>}
          {loading && !error && <div className="skeleton">Loading coins…</div>}
        </div>
      </div>

      {!loading && !error && (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Symbol</th>
                <th>Name</th>
                <th>Market cap</th>
                <th>Current price</th>
                <th className="col-action">Action</th>
              </tr>
            </thead>
            <tbody>
              {coins.map((c, idx) => (
                <tr key={c.symbol}>
                  <td>{idx + 1}</td>
                  <td>{c.symbol}</td>
                  <td>{c.name}</td>
                  <td>{c.market_cap?.toLocaleString("en-US") ?? "-"}</td>
                  <td>{c.current_price?.toLocaleString("en-US") ?? "-"}</td>
                  <td className="col-action">
                    <button className="btn btn-primary" onClick={() => onSelect(c)}>
                      View OHLCV
                    </button>

                    <button
                      className="btn btn-secondary"
                      style={{ marginLeft: 8 }}
                      onClick={() => navigate(`/analysis/${c.symbol}`)}
                    >
                      Technical Analysis
                    </button>

                    <button
                      className="btn btn-secondary"
                      style={{ marginLeft: 8 }}
                      onClick={() => navigate(`/extras/${c.symbol}`)}
                    >
                      Extra Analyses
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// -------------------- COIN DETAILS (TABLE + CHART) --------------------
function CoinDetails({ coin, onBack }) {
  const [ohlcv, setOhlcv] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    async function loadOhlcvData() {
      try {
        setLoading(true);
        setError("");
        setPage(1);

        const data = await getOhlcv(coin.symbol, OHLCV_LIMIT);
        setOhlcv(data);
      } catch (err) {
        console.error(err);
        setError(err?.message || "Failed to fetch OHLCV data.");
      } finally {
        setLoading(false);
      }
    }
    loadOhlcvData();
  }, [coin]);

  const totalRows = ohlcv.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageRows = ohlcv.slice(startIdx, startIdx + PAGE_SIZE);

  const title = `${coin.name} (${coin.symbol})`;

  return (
    <div className="card">
      <div className="detail-header">
        <button className="btn btn-ghost" onClick={onBack}>
          ← Back to list
        </button>

        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">
            OHLCV history – up to last {OHLCV_LIMIT} days (~10 years).
          </p>
          {error && <p className="error-text">{error}</p>}
        </div>
      </div>

      {loading && !error && <div className="skeleton">Loading OHLCV…</div>}

      {!loading && !error && (
        <div className="detail-layout">
          {/* LEFT: paginated table */}
          <div>
            <div className="detail-card-header">
              <span>
                Rows {totalRows === 0 ? 0 : startIdx + 1}–
                {Math.min(startIdx + PAGE_SIZE, totalRows)} of {totalRows}
              </span>

              <div className="pagination">
                <button
                  className="btn btn-ghost small"
                  onClick={() => setPage(1)}
                  disabled={currentPage === 1}
                >
                  « First
                </button>
                <button
                  className="btn btn-ghost small"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  ‹ Prev
                </button>

                <span className="pagination-label">
                  Page {currentPage} / {totalPages}
                </span>

                <button
                  className="btn btn-ghost small"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next ›
                </button>
                <button
                  className="btn btn-ghost small"
                  onClick={() => setPage(totalPages)}
                  disabled={currentPage === totalPages}
                >
                  Last »
                </button>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Open</th>
                    <th>High</th>
                    <th>Low</th>
                    <th>Close</th>
                    <th>Volume</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => (
                    <tr key={row.date}>
                      <td>{row.date}</td>
                      <td>{row.open}</td>
                      <td>{row.high}</td>
                      <td>{row.low}</td>
                      <td>{row.close}</td>
                      <td>{row.volume}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* RIGHT: chart */}
          <div className="detail-chart-card">
            <h2 className="chart-title">Close price – full history</h2>

            {ohlcv.length === 0 ? (
              <p className="error-text">No OHLCV data for this coin.</p>
            ) : (
              <ResponsiveContainer width="100%" height={380}>
                <LineChart data={ohlcv}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d) => d.slice(0, 4)}
                    minTickGap={20}
                  />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="close" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
