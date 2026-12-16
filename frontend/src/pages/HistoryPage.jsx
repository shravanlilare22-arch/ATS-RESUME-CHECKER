import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { getHistory, deleteHistoryItem } from "../services/api";
import { getFriendlyError } from "../utils/validation";
import "../history.css";
import ThemeToggle from "../components/ThemeToggle";
import IntroSplash from "../components/IntroSplash";
// ================= CONSTANTS =================
const SESSION_MESSAGE =
  "Your session has expired. Please verify your email again.";

const isAuthError = (err) => [401, 403].includes(err?.response?.status);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function getScoreMeta(score) {
  if (score >= 70) return { label: "Strong match", color: "var(--score-good)" };
  if (score >= 40) return { label: "Moderate match", color: "var(--score-mid)" };
  return { label: "Needs work", color: "var(--score-low)" };
}

// Kisi bhi color ka halka (transparent) version
const tint = (color, percent) =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`;

const formatShort = (date) =>
  date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });

const formatFull = (date) =>
  date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

// ================= ICONS =================
const ICONS = {
  back: <path d="M19 12H5M12 19l-7-7 7-7" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  chart: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  doc: (
    <>
      <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </>
  ),
};

function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

// ================= SCORE CHART (SVG, koi library nahi) =================
function ScoreChart({ series }) {
  const W = 640;
  const H = 270;
  const L = 42;
  const R = 18;
  const T = 18;
  const B = 36;
  const innerW = W - L - R;
  const innerH = H - T - B;

  const xAt = (i) =>
    series.length === 1 ? L + innerW / 2 : L + (innerW * i) / (series.length - 1);
  const yAt = (score) => T + innerH * (1 - clamp(score, 0, 100) / 100);

  const points = series.map((entry, i) => ({
    ...entry,
    x: xAt(i),
    y: yAt(entry.score),
  }));

  const line = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const baseY = T + innerH;
  const area =
    points.length > 1
      ? `${line} L ${points[points.length - 1].x.toFixed(1)} ${baseY} L ${points[0].x.toFixed(1)} ${baseY} Z`
      : "";

  const last = points.length - 1;
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  const showLabel = (i) =>
    i === last || (i % labelEvery === 0 && last - i >= labelEvery);

  const summary = series
    .map((e) => `${formatShort(e.date)}: ${e.score}`)
    .join(", ");

  return (
    <svg
      className="hx-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`ATS score over time. ${summary}`}
    >
      <defs>
        <linearGradient id="hx-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#35d6e4" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#35d6e4" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0, 25, 50, 75, 100].map((tick) => (
        <g key={tick}>
          <line
            x1={L}
            x2={W - R}
            y1={yAt(tick)}
            y2={yAt(tick)}
            className="hx-grid"
          />
          <text x={L - 10} y={yAt(tick) + 4} textAnchor="end" className="hx-axis">
            {tick}
          </text>
        </g>
      ))}

      {/* 70 = Strong match line */}
      <line
        x1={L}
        x2={W - R}
        y1={yAt(70)}
        y2={yAt(70)}
        className="hx-threshold"
      />
      <text x={W - R} y={yAt(70) - 6} textAnchor="end" className="hx-threshold-label">
        70 strong match
      </text>

      {area && <path d={area} fill="url(#hx-area)" />}

      {points.length > 1 && <path d={line} className="hx-line" />}

      {points.map((p, i) => (
        <g key={p.id}>
          <circle
            cx={p.x}
            cy={p.y}
            r={i === last ? 7 : 5}
            style={{ fill: getScoreMeta(p.score).color }}
            className="hx-dot"
          >
            <title>
              {formatFull(p.date)}: {p.score} ({p.role})
            </title>
          </circle>

          {i === last && (
            <text x={p.x} y={p.y - 14} textAnchor="middle" className="hx-last">
              {p.score}
            </text>
          )}

          {showLabel(i) && (
            <text x={p.x} y={H - 10} textAnchor="middle" className="hx-axis">
              {formatShort(p.date)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

// ================= PAGE =================
function HistoryPage() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [notice, setNotice] = useState("");
  const [roleKey, setRoleKey] = useState("all");
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");
    setSessionExpired(false);

    try {
      const data = await getHistory(50);
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load history:", err);

      if (isAuthError(err)) {
        setSessionExpired(true);
        setError(SESSION_MESSAGE);
      } else {
        setError(
          getFriendlyError(
            err,
            "Could not load your history. Please try again."
          )
        );
      }

      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleVerifyAgain = () => {
    localStorage.removeItem("visitorProfile");
    sessionStorage.removeItem("visitorSubmitted");
    sessionStorage.removeItem("access_token");

    navigate("/");
  };

  // Newest first
  const entries = useMemo(
    () =>
      items
        .map((doc) => ({
          id: doc._id,
          filename: doc.filename || "Resume",
          date: new Date(doc.created_at),
          score: Number(doc.result?.ats_score ?? 0),
          role: String(doc.result?.target_role || "").trim() || "Unknown role",
          verdict: doc.result?.overall_verdict || "",
        }))
        .filter((entry) => !Number.isNaN(entry.date.getTime()))
        .sort((a, b) => b.date - a.date),
    [items]
  );

  const roles = useMemo(() => {
    const map = new Map();

    entries.forEach((entry) => {
      const key = entry.role.toLowerCase();

      if (!map.has(key)) {
        map.set(key, { key, label: entry.role, count: 0 });
      }

      map.get(key).count += 1;
    });

    return [...map.values()];
  }, [entries]);

  const activeKey =
    roleKey === "all" || roles.some((r) => r.key === roleKey) ? roleKey : "all";

  const visible = useMemo(
    () =>
      activeKey === "all"
        ? entries
        : entries.filter((entry) => entry.role.toLowerCase() === activeKey),
    [entries, activeKey]
  );

  // Oldest -> newest (chart ke liye)
  const series = useMemo(
    () => [...visible].sort((a, b) => a.date - b.date),
    [visible]
  );

  const latest = series[series.length - 1];
  const first = series[0];
  const best = series.reduce((max, entry) => Math.max(max, entry.score), 0);
  const change = series.length > 1 ? latest.score - first.score : null;

  const handleDelete = async (id) => {
    setDeletingId(id);
    setNotice("");

    try {
      await deleteHistoryItem(id);
      setItems((prev) => prev.filter((doc) => doc._id !== id));
      setConfirmId(null);
    } catch (err) {
      console.error("Delete failed:", err);

      setNotice(
        isAuthError(err)
          ? SESSION_MESSAGE
          : getFriendlyError(err, "Could not delete this analysis. Please try again.")
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="hx">
      <IntroSplash />
      <header className="hx-topbar">
        <button
          type="button"
          className="hx-back"
          onClick={() => navigate("/ats-score")}
        >
          <Icon name="back" size={18} />
          ATS Checker
        </button>
        

        <button
          type="button"
          className="hx-btn hx-btn-primary hx-btn-sm"
          onClick={() => navigate("/ats-score")}
        >
          Analyze a resume
        </button>
      </header>

      <div className="hx-wrap">
        <div className="hx-head">
          <h1>Analysis history</h1>
          <p>Track how your ATS score improves over time.</p>
        </div>

        {loading ? (
          <p className="hx-note">Loading your history...</p>
        ) : error ? (
          <div className="hx-alert" role="alert">
            <p>{error}</p>

            <div className="hx-alert-actions">
              {sessionExpired ? (
                <button
                  type="button"
                  className="hx-btn hx-btn-ghost hx-btn-sm"
                  onClick={handleVerifyAgain}
                >
                  Verify email again
                </button>
              ) : (
                <button
                  type="button"
                  className="hx-btn hx-btn-ghost hx-btn-sm"
                  onClick={load}
                >
                  Try again
                </button>
              )}
            </div>
          </div>
        ) : entries.length === 0 ? (
          <div className="hx-empty">
            <span className="hx-empty-ico">
              <Icon name="chart" size={28} />
            </span>
            <h2>No analyses yet</h2>
            <p>
              Analyze your first resume and your scores will show up here, so
              you can see your progress.
            </p>
            <button
              type="button"
              className="hx-btn hx-btn-primary"
              onClick={() => navigate("/ats-score")}
            >
              Analyze my resume
            </button>
          </div>
        ) : (
          <>
            {roles.length > 1 && (
              <div className="hx-roles" role="group" aria-label="Filter by role">
                <button
                  type="button"
                  className={`hx-role ${activeKey === "all" ? "on" : ""}`}
                  onClick={() => setRoleKey("all")}
                >
                  All roles
                  <span>{entries.length}</span>
                </button>

                {roles.map((role) => (
                  <button
                    type="button"
                    key={role.key}
                    className={`hx-role ${activeKey === role.key ? "on" : ""}`}
                    onClick={() => setRoleKey(role.key)}
                  >
                    {role.label}
                    <span>{role.count}</span>
                  </button>
                ))}
              </div>
            )}

            {/* ---------- stats ---------- */}
            <div className="hx-stats">
              <div>
                <b style={{ color: getScoreMeta(latest.score).color }}>
                  {latest.score}
                </b>
                <span>Latest score</span>
              </div>

              <div>
                <b>{best}</b>
                <span>Best score</span>
              </div>

              <div>
                <b
                  className={
                    change === null ? "" : change > 0 ? "up" : change < 0 ? "down" : ""
                  }
                >
                  {change === null ? "-" : change > 0 ? `+${change}` : change}
                </b>
                <span>Change since first</span>
              </div>

              <div>
                <b>{series.length}</b>
                <span>{series.length === 1 ? "Analysis" : "Analyses"}</span>
              </div>
            </div>

            {/* ---------- chart ---------- */}
            <section className="hx-chart-card">
              <h2>Score over time</h2>
              <ScoreChart series={series} />

              {series.length === 1 && (
                <p className="hx-note">
                  Analyze again after improving your resume to see your
                  progress line.
                </p>
              )}
            </section>

            {/* ---------- list ---------- */}
            {notice && (
              <div className="hx-alert" role="alert">
                <p>{notice}</p>
              </div>
            )}

            <section className="hx-list-wrap">
              <h2>All analyses</h2>

              <ul className="hx-list">
                {visible.map((entry) => {
                  const meta = getScoreMeta(entry.score);
                  const confirming = confirmId === entry.id;
                  const deleting = deletingId === entry.id;

                  return (
                    <li className="hx-row" key={entry.id}>
                      <span
                        className="hx-score"
                        style={{
                          color: meta.color,
                          background: tint(meta.color, 12),
                          borderColor: tint(meta.color, 33),
                        }}
                        title={meta.label}
                      >
                        {entry.score}
                      </span>

                      <div className="hx-row-main">
                        <strong>{entry.role}</strong>

                        <div className="hx-row-meta">
                          <span className="hx-file">
                            <Icon name="doc" size={14} />
                            {entry.filename}
                          </span>
                          <span>{formatFull(entry.date)}</span>
                        </div>

                        {entry.verdict && (
                          <p className="hx-verdict">{entry.verdict}</p>
                        )}
                      </div>

                      <div className="hx-row-actions">
                        {confirming ? (
                          <>
                            <button
                              type="button"
                              className="hx-btn hx-btn-ghost hx-btn-sm"
                              onClick={() => setConfirmId(null)}
                              disabled={deleting}
                            >
                              Cancel
                            </button>

                            <button
                              type="button"
                              className="hx-btn hx-btn-danger hx-btn-sm"
                              onClick={() => handleDelete(entry.id)}
                              disabled={deleting}
                            >
                              {deleting ? "Deleting..." : "Delete"}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="hx-icon-btn"
                            onClick={() => setConfirmId(entry.id)}
                            aria-label={`Delete analysis of ${entry.filename}`}
                            title="Delete"
                          >
                            <Icon name="trash" size={17} />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default HistoryPage;