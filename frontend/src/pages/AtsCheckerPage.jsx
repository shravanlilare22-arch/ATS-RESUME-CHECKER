import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  analyzeResume,
  chatAboutResume,
  getUsageStatus,
  matchJobDescription,
} from "../services/api";
import { getProfilePhoto } from "../services/profileStore";
import {
  getFriendlyError,
  isRetryableError,
  validateResumeFile,
  validateTargetRole,
} from "../utils/validation";
import ThemeToggle from "../components/ThemeToggle";
import IntroSplash from "../components/IntroSplash";
import { generateAtsReport } from "../utils/generateReport";
import "../ats.css";

// ================= CONSTANTS =================
const SESSION_MESSAGE =
  "Your session has expired. Please verify your email again.";

const DEFAULT_TARGET_ROLE = "web developer";
const MIN_JD_LENGTH = 50;
const MAX_JD_LENGTH = 8000;

const isAuthError = (err) => [401, 403].includes(err?.response?.status);

// ================= ICONS =================
const ICONS = {
  back: <path d="M19 12H5M12 19l-7-7 7-7" />,
  doc: (
    <>
      <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </>
  ),
  spark: <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  download: <path d="M12 4v12M7 11l5 5 5-5M4 20h16" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  tick: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  chat: <path d="M21 12a8 8 0 01-11.5 7.2L4 20l1-4.5A8 8 0 1121 12z" />,
  send: <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
      <path d="M16 17l5-5-5-5M21 12H9" />
    </>
  ),
};

function Icon({ name, size = 20, className = "" }) {
  return (
    <svg
      className={className}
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

// ================= GAUGE =================
const GAUGE_R = 80;
const GAUGE_LEN = Math.PI * GAUGE_R;
const GAUGE_ARC = "M 20 100 A 80 80 0 0 1 180 100";

function getScoreMeta(score) {
  if (score >= 70) return { label: "Strong match", color: "var(--score-good)" };
  if (score >= 40) return { label: "Moderate match", color: "var(--score-mid)" };
  return { label: "Needs work", color: "var(--score-low)" };
}

// Kisi bhi color ka halka (transparent) version
const tint = (color, percent) =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`;

function GaugeScore({ value }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let start = 0;
    const duration = 1200;
    const stepTime = 16;
    const steps = duration / stepTime;
    const increment = value / steps;

    const timer = setInterval(() => {
      start += increment;

      if (start >= value) {
        setDisplay(value);
        clearInterval(timer);
      } else {
        setDisplay(Math.round(start));
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [value]);

  const meta = getScoreMeta(display);
  const progress = Math.min(Math.max(display, 0), 100) / 100;

  const theta = Math.PI * (1 - progress);
  const knobX = 100 + GAUGE_R * Math.cos(theta);
  const knobY = 100 - GAUGE_R * Math.sin(theta);

  const ticks = Array.from({ length: 11 }, (_, i) => {
    const a = Math.PI * (1 - i / 10);
    const outer = i % 5 === 0 ? 99 : 96;

    return {
      key: i,
      x1: 100 + 91 * Math.cos(a),
      y1: 100 - 91 * Math.sin(a),
      x2: 100 + outer * Math.cos(a),
      y2: 100 - outer * Math.sin(a),
      major: i % 5 === 0,
    };
  });

  return (
    <div className="ax-gauge">
      <div className="ax-gauge-box">
        <svg viewBox="0 0 200 118" className="ax-gauge-svg">
          {ticks.map((t) => (
            <line
              key={t.key}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke="currentColor"
              strokeOpacity={t.major ? 0.35 : 0.15}
              strokeWidth={t.major ? 1.6 : 1}
              strokeLinecap="round"
            />
          ))}

          <path
            d={GAUGE_ARC}
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeWidth="12"
            fill="none"
            strokeLinecap="round"
          />

          {progress > 0 && (
            <path
              d={GAUGE_ARC}
              strokeWidth="12"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={GAUGE_LEN}
              strokeDashoffset={GAUGE_LEN * (1 - progress)}
              style={{
                stroke: meta.color,
                filter: `drop-shadow(0 0 6px ${tint(meta.color, 50)})`,
              }}
            />
          )}

          {progress > 0 && (
            <circle
              cx={knobX}
              cy={knobY}
              r="7"
              strokeWidth="3"
              style={{ fill: "var(--ax-text)", stroke: meta.color }}
            />
          )}

          <text x="20" y="114" textAnchor="middle" className="ax-gauge-end">
            0
          </text>
          <text x="180" y="114" textAnchor="middle" className="ax-gauge-end">
            100
          </text>
        </svg>

        <div className="ax-gauge-value">
          <span className="ax-gauge-number">{display}</span>
          <span className="ax-gauge-outof">/100</span>
        </div>
      </div>

      <span
        className="ax-gauge-badge"
        style={{
          color: meta.color,
          background: tint(meta.color, 12),
          borderColor: tint(meta.color, 33),
        }}
      >
        {meta.label}
      </span>
    </div>
  );
}

// ================= PROFILE MENU =================
function ProfileMenu() {
  const navigate = useNavigate();
  const wrapRef = useRef(null);

  const [profileOpen, setProfileOpen] = useState(false);

  const [user, setUser] = useState(() => {
    try {
      const savedProfile = localStorage.getItem("visitorProfile");
      return savedProfile ? JSON.parse(savedProfile) : null;
    } catch (error) {
      console.error("Failed to load visitor profile:", error);
      return null;
    }
  });

  // Load saved profile photo
  const [profilePhoto, setProfilePhoto] = useState(() => {
    try {
      const savedProfile = localStorage.getItem("visitorProfile");
      const parsedProfile = savedProfile ? JSON.parse(savedProfile) : null;

      return parsedProfile?.email
        ? getProfilePhoto(parsedProfile.email)
        : null;
    } catch (error) {
      console.error("Failed to load profile photo:", error);
      return null;
    }
  });

  // Refresh photo whenever the user profile changes
  useEffect(() => {
    if (!user?.email) {
      setProfilePhoto(null);
      return;
    }

    try {
      setProfilePhoto(getProfilePhoto(user.email));
    } catch (error) {
      console.error("Failed to refresh profile photo:", error);
      setProfilePhoto(null);
    }
  }, [user?.email]);

  // Bahar click karne par dropdown band
  useEffect(() => {
    if (!profileOpen) return undefined;

    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [profileOpen]);

  const handleLogout = () => {
    localStorage.removeItem("visitorProfile");
    sessionStorage.removeItem("visitorSubmitted");

    setUser(null);
    setProfilePhoto(null);
    setProfileOpen(false);

    navigate("/");
  };

  if (!user) {
    return (
      <button
        type="button"
        className="ax-chip"
        onClick={() => navigate("/")}
      >
        <Icon name="user" size={18} />
        Get Started
      </button>
    );
  }

  const initial = user.name?.charAt(0).toUpperCase() || "U";

  return (
    <div className="ax-profile" ref={wrapRef}>
      <button
        type="button"
        className={`ax-chip ${profileOpen ? "open" : ""}`}
        onClick={() => setProfileOpen((prev) => !prev)}
        aria-expanded={profileOpen}
      >
        <span className="ax-avatar">
          {profilePhoto ? <img src={profilePhoto} alt="Profile" /> : initial}
        </span>

        <span className="ax-chip-name">{user.name}</span>

        <Icon name="chevron" size={16} className="ax-chev" />
      </button>

      <AnimatePresence>
        {profileOpen && (
          <motion.div
            className="ax-dropdown"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.18 }}
          >
            <div className="ax-user-box">
              <span className="ax-avatar big">
                {profilePhoto ? (
                  <img src={profilePhoto} alt="Profile" />
                ) : (
                  initial
                )}
              </span>

              <div className="ax-user-info">
                <strong>{user.name}</strong>
                <small>{user.email}</small>
              </div>
            </div>

            <div className="ax-sep" />

            <button
              type="button"
              className="ax-menu-item"
              onClick={() => {
                setProfileOpen(false);
                navigate("/profile");
              }}
            >
              <Icon name="user" size={18} />
              Profile
            </button>

            <button
              type="button"
              className="ax-menu-item danger"
              onClick={handleLogout}
            >
              <Icon name="logout" size={18} />
              Logout
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ================= MAIN ATS PAGE =================
function AtsCheckerPage() {
  const navigate = useNavigate();

  const [file, setFile] = useState(null);

  // Default target role
  const [targetRole, setTargetRole] = useState(DEFAULT_TARGET_ROLE);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [usage, setUsage] = useState(null);
  const [usageLoading, setUsageLoading] = useState(true);

  const [slowLoading, setSlowLoading] = useState(false);
  const [retryable, setRetryable] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Job description match
  const [jdText, setJdText] = useState("");
  const [jdResult, setJdResult] = useState(null);
  const [jdLoading, setJdLoading] = useState(false);
  const [jdError, setJdError] = useState("");

  // PDF report
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");

  const loadUsage = async () => {
    try {
      const data = await getUsageStatus();
      setUsage(data);
    } catch (err) {
      console.error("Failed to load daily usage:", err);
      setUsage(null);

      if (isAuthError(err)) {
        setError(SESSION_MESSAGE);
        setSessionExpired(true);
      }
    } finally {
      setUsageLoading(false);
    }
  };

  useEffect(() => {
    loadUsage();
  }, []);

  // Show server hint after 8 seconds
  useEffect(() => {
    if (!loading) {
      setSlowLoading(false);
      return;
    }

    const timer = setTimeout(() => setSlowLoading(true), 8000);

    return () => clearTimeout(timer);
  }, [loading]);

  const [chatOpen, setChatOpen] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const chatEndRef = useRef(null);

  const showValidationError = (message) => {
    setError(message);
    setRetryable(false);
    setSessionExpired(false);
  };

  const handleFile = (selectedFile) => {
    if (!selectedFile) return;

    const problem = validateResumeFile(selectedFile);

    if (problem) {
      setFile(null);
      showValidationError(problem);
      return;
    }

    setError("");
    setRetryable(false);
    setSessionExpired(false);
    setFile(selectedFile);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    handleFile(e.dataTransfer.files[0]);
  };

  const openFilePicker = () => document.getElementById("fileInput")?.click();

  // Resume analysis
  const runAnalysis = async () => {
    setError("");
    setRetryable(false);
    setSessionExpired(false);
    setLoading(true);
    resetJdMatch();
    setResult(null);
    setChatMessages([]);
    setChatOpen(false);

    try {
      const data = await analyzeResume(file, targetRole.trim());

      if (data.error) {
        setError(data.error);
      } else {
        setResult(data);

        if (data.usage) {
          setUsage(data.usage);
        } else {
          await loadUsage();
        }
      }
    } catch (err) {
      const status = err.response?.status;

      if (isAuthError(err)) {
        setError(SESSION_MESSAGE);
        setSessionExpired(true);
      } else {
        setError(
          getFriendlyError(
            err,
            "Something went wrong while analyzing your resume. Please try again."
          )
        );

        setRetryable(isRetryableError(err));
      }

      if (status === 429 || status === 402) {
        await loadUsage();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (loading) return;

    const fileProblem = validateResumeFile(file);

    if (fileProblem) {
      showValidationError(fileProblem);
      return;
    }

    const roleProblem = validateTargetRole(targetRole);

    if (roleProblem) {
      showValidationError(roleProblem);
      return;
    }

    runAnalysis();
  };

  // ---------- Job description match ----------
  const resetJdMatch = () => {
    setJdText("");
    setJdResult(null);
    setJdError("");
    setJdLoading(false);
  };

  const jdMeta = jdResult ? getScoreMeta(jdResult.match_score) : null;

  const handleJdMatch = async (e) => {
    e.preventDefault();

    if (jdLoading || !result) return;

    const text = jdText.trim();

    if (text.length < MIN_JD_LENGTH) {
      setJdError(
        "Please paste the full job description (at least a few lines)."
      );
      return;
    }

    if (text.length > MAX_JD_LENGTH) {
      setJdError(
        "Job description is too long. Please keep it under 8000 characters."
      );
      return;
    }

    setJdError("");
    setJdResult(null);
    setJdLoading(true);

    try {
      const data = await matchJobDescription(result.resume_text, text);
      setJdResult(data);
    } catch (err) {
      setJdError(
        isAuthError(err)
          ? SESSION_MESSAGE
          : getFriendlyError(
              err,
              "Could not match the job description. Please try again."
            )
      );
    } finally {
      setJdLoading(false);
    }
  };

  // ---------- PDF report ----------
  const handleDownloadReport = async () => {
    if (!result || pdfLoading) return;

    setPdfError("");
    setPdfLoading(true);

    try {
      await generateAtsReport(result, jdResult);
    } catch (err) {
      console.error("PDF report failed:", err);
      setPdfError("Could not create the PDF report. Please try again.");
    } finally {
      setPdfLoading(false);
    }
  };

  // Verify email again
  const handleVerifyAgain = () => {
    localStorage.removeItem("visitorProfile");
    sessionStorage.removeItem("visitorSubmitted");
    sessionStorage.removeItem("access_token");

    navigate("/");
  };

  // Reset form but keep default target role
  const handleReset = () => {
    setFile(null);
    setTargetRole(DEFAULT_TARGET_ROLE);
    resetJdMatch();
    setResult(null);
    setError("");
    setRetryable(false);
    setSessionExpired(false);
    setChatMessages([]);
    setChatInput("");
    setChatOpen(false);
  };

  // AI chat
  const handleChatSend = async (e) => {
    e.preventDefault();

    if (!chatInput.trim() || chatLoading) return;

    const userMessage = chatInput.trim();

    const updatedHistory = [
      ...chatMessages,
      { role: "user", content: userMessage },
    ];

    setChatMessages(updatedHistory);
    setChatInput("");
    setChatLoading(true);

    try {
      const data = await chatAboutResume(
        result.resume_text,
        result.target_role,
        chatMessages,
        userMessage
      );

      if (data.reply) {
        setChatMessages([
          ...updatedHistory,
          { role: "ai", content: data.reply },
        ]);
      } else {
        setChatMessages([
          ...updatedHistory,
          {
            role: "ai",
            content: "Sorry, I couldn't process that. Please try again.",
          },
        ]);
      }
    } catch (err) {
      setChatMessages([
        ...updatedHistory,
        {
          role: "ai",
          content: isAuthError(err)
            ? SESSION_MESSAGE
            : getFriendlyError(
                err,
                "Something went wrong. Please try again."
              ),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatLoading]);

  // ---------- derived values ----------
  const strengthCount = result?.strengths?.length ?? 0;
  const weaknessCount = result?.weaknesses?.length ?? 0;
  const missingCount = result?.missing_skills?.length ?? 0;
  const balanceTotal = strengthCount + weaknessCount;
  const strengthPct =
    balanceTotal === 0 ? 0 : Math.round((strengthCount / balanceTotal) * 100);

  const usageLimit = usage?.free_limit ?? 3;
  const usageUsed = usage?.free_used ?? 0;
  const usageLeft = usage?.free_remaining ?? 0;

  return (
    <div className="ax">
      <IntroSplash />
      {/* ================= TOP BAR ================= */}
      <header className="ax-topbar">
        <button
          type="button"
          className="ax-back"
          onClick={() => navigate("/")}
        >
          <Icon name="back" size={18} />
          Back
        </button>

                <div className="ax-topbar-right">
                  <ThemeToggle />
          <button
            type="button"
            className="ax-back"
            onClick={() => navigate("/history")}
          >
            History
          </button>

          <ProfileMenu />
        </div>
      </header>

      <div className="ax-wrap">
        <div className="ax-head">
          <h1>ATS Resume Checker</h1>
          <p>Upload your resume and tell us your target role.</p>
        </div>

        {/* ================= DAILY USAGE ================= */}
        <section className="ax-usage">
          <div className="ax-usage-top">
            <span className="ax-usage-ico" aria-hidden="true">
              <Icon name="spark" size={20} />
            </span>

            <div>
              <h3>Daily Free Analyses</h3>
              <p>Your daily resume analysis allowance</p>
            </div>

            <span className="ax-plan">FREE PLAN</span>
          </div>

          {usageLoading ? (
            <p className="ax-usage-note">Loading your daily allowance...</p>
          ) : usage ? (
            <>
              <div className="ax-usage-count">
                <div>
                  <b>{usageLeft}</b>
                  <span> of {usageLimit} remaining</span>
                </div>

                <span className="ax-usage-used">{usageUsed} used today</span>
              </div>

              <div
                className="ax-segs"
                style={{
                  gridTemplateColumns: `repeat(${usageLimit}, 1fr)`,
                }}
                role="progressbar"
                aria-label="Daily free analyses used"
                aria-valuemin={0}
                aria-valuemax={usageLimit}
                aria-valuenow={usageUsed}
              >
                {Array.from({ length: usageLimit }, (_, i) => (
                  <i key={i} className={i < usageLeft ? "on" : ""} />
                ))}
              </div>

              <div
                className={`ax-usage-foot ${
                  usageLeft === 0 ? "warn" : ""
                }`}
              >
                <span>
                  {usageLeft === 0
                    ? "Daily limit reached. Come back tomorrow."
                    : `You have ${usageLeft} free ${
                        usageLeft === 1 ? "analysis" : "analyses"
                      } remaining today.`}
                </span>

                <span className="ax-usage-reset">Resets at midnight IST</span>
              </div>
            </>
          ) : (
            <div className="ax-usage-fail">
              <p>Daily usage is temporarily unavailable.</p>

              <button
                type="button"
                onClick={loadUsage}
                className="ax-btn ax-btn-ghost ax-btn-sm"
              >
                Retry
              </button>
            </div>
          )}
        </section>

        {/* ================= RESUME FORM ================= */}
        <form onSubmit={handleSubmit} className="ax-card">
          <div className="ax-field">
            <div className="ax-label">Resume</div>

            <div
              className={`ax-drop ${dragActive ? "active" : ""} ${
                file ? "has-file" : ""
              } ${loading ? "scanning" : ""}`}
              role="button"
              tabIndex={0}
              aria-label="Upload your resume"
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={openFilePicker}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openFilePicker();
                }
              }}
            >
              <i className="ax-corner tl" aria-hidden="true" />
              <i className="ax-corner tr" aria-hidden="true" />
              <i className="ax-corner bl" aria-hidden="true" />
              <i className="ax-corner br" aria-hidden="true" />

              <input
                id="fileInput"
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={(e) => {
                  handleFile(e.target.files[0]);
                  e.target.value = "";
                }}
                hidden
              />

              {file ? (
                <div className="ax-drop-body">
                  <span className="ax-drop-ico">
                    <Icon name="doc" size={26} />
                  </span>
                  <strong>{file.name}</strong>
                  <span className="ax-drop-sub">
                    {loading
                      ? "Scanning your resume..."
                      : "Ready to analyze. Click to choose a different file."}
                  </span>
                </div>
              ) : (
                <div className="ax-drop-body">
                  <span className="ax-drop-ico">
                    <Icon name="upload" size={26} />
                  </span>
                  <strong>Drag &amp; drop your resume, or click to browse</strong>
                  <span className="ax-drop-sub">
                    PDF, DOCX or TXT, max 10 MB
                  </span>
                </div>
              )}

              <span className="ax-scanbar" aria-hidden="true" />
            </div>
          </div>

          <div className="ax-field">
            <label className="ax-label" htmlFor="targetRole">
              Target role
            </label>

            <input
              id="targetRole"
              type="text"
              className="ax-input"
              placeholder="e.g. Frontend Developer, Data Analyst, Backend Engineer"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
            />
          </div>

          <div className="ax-btn-row">
            <button
              type="submit"
              className="ax-btn ax-btn-primary"
              disabled={loading}
            >
              {loading ? (
                <span className="ax-spinner" />
              ) : (
                "Analyze my resume"
              )}
            </button>

            {(file || targetRole !== DEFAULT_TARGET_ROLE || result) && (
              <button
                type="button"
                className="ax-btn ax-btn-ghost"
                onClick={handleReset}
              >
                Reset
              </button>
            )}
          </div>

          <AnimatePresence>
            {loading && slowLoading && (
              <motion.p
                className="ax-slow"
                role="status"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                Still working on it… The server may be waking up after being
                idle, so the first request can take up to a minute.
              </motion.p>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {error && (
              <motion.div
                className="ax-alert"
                role="alert"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                <p>{error}</p>

                <div className="ax-alert-actions">
                  {sessionExpired && (
                    <button
                      type="button"
                      className="ax-btn ax-btn-ghost ax-btn-sm"
                      onClick={handleVerifyAgain}
                    >
                      Verify email again
                    </button>
                  )}

                  {retryable && !loading && (
                    <button
                      type="button"
                      className="ax-btn ax-btn-ghost ax-btn-sm"
                      onClick={runAnalysis}
                    >
                      Try again
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        {/* ================= ANALYSIS RESULT ================= */}
        <AnimatePresence>
          {result && (
            <motion.section
              className="ax-report"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div className="ax-report-head">
                <GaugeScore value={result.ats_score} />

                <div className="ax-summary">
                  <p className="ax-role">
                    ATS score for <b>{result.target_role}</b>
                  </p>

                  <p className="ax-verdict">{result.overall_verdict}</p>

                  <div className="ax-stats">
                    <div>
                      <b className="ok">{strengthCount}</b>
                      <span>Strengths</span>
                    </div>

                    <div>
                      <b className="bad">{weaknessCount}</b>
                      <span>Weaknesses</span>
                    </div>

                    <div>
                      <b className="warn">{missingCount}</b>
                      <span>Missing skills</span>
                    </div>
                  </div>

                  <div className="ax-actions">
                    <button
                      type="button"
                      className="ax-btn ax-btn-ghost"
                      onClick={handleDownloadReport}
                      disabled={pdfLoading}
                    >
                      <Icon name="download" size={18} />
                      {pdfLoading ? "Preparing PDF..." : "Download PDF report"}
                    </button>

                    <button
                      type="button"
                      className="ax-btn ax-btn-primary"
                      onClick={() => navigate("/resume-builder")}
                    >
                      <Icon name="edit" size={18} />
                      Build ATS resume
                    </button>
                  </div>

                  {pdfError && <p className="ax-err">{pdfError}</p>}
                </div>
              </div>

              {/* ---------- categories + balance ---------- */}
              <div className="ax-grid-2">
                {result.category_scores &&
                  result.category_scores.length > 0 && (
                    <section className="ax-block">
                      <h3>Score by category</h3>

                      <div className="ax-cats">
                        {result.category_scores.map((cat, i) => {
                          const tone =
                            cat.score >= 70
                              ? "high"
                              : cat.score >= 40
                              ? "mid"
                              : "low";
                          const open = expandedCategory === i;

                          return (
                            <div
                              key={cat.category}
                              className={`ax-cat ${open ? "open" : ""}`}
                            >
                              <button
                                type="button"
                                className="ax-cat-head"
                                onClick={() =>
                                  setExpandedCategory(open ? null : i)
                                }
                                aria-expanded={open}
                              >
                                <span className="ax-cat-name">
                                  {cat.category}
                                </span>

                                <span className={`ax-cat-score ${tone}`}>
                                  {cat.score}%
                                </span>

                                <Icon
                                  name="chevron"
                                  size={18}
                                  className="ax-cat-chev"
                                />

                                <span className="ax-cat-bar">
                                  <i
                                    className={tone}
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        Math.max(0, cat.score)
                                      )}%`,
                                    }}
                                  />
                                </span>
                              </button>

                              <AnimatePresence>
                                {open && (
                                  <motion.div
                                    className="ax-cat-body"
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.25 }}
                                  >
                                    <p>{cat.reason}</p>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                {result.strengths && result.weaknesses && (
                  <section className="ax-block">
                    <h3>Overall Balance</h3>

                    <div className="ax-balance-bar">
                      <motion.i
                        initial={{ width: 0 }}
                        animate={{ width: `${strengthPct}%` }}
                        transition={{
                          duration: 0.8,
                          delay: 0.4,
                          ease: "easeOut",
                        }}
                      />
                    </div>

                    <div className="ax-balance-labels">
                      <span className="ok">{strengthCount} Strengths</span>
                      <span className="bad">{weaknessCount} Weaknesses</span>
                    </div>
                  </section>
                )}
              </div>

              {/* ---------- strengths / weaknesses ---------- */}
              <div className="ax-grid-2 even">
                <section className="ax-block">
                  <h3>Strengths</h3>

                  <ul className="ax-list good">
                    {result.strengths?.map((item, i) => (
                      <li key={i}>
                        <Icon name="tick" size={16} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="ax-block">
                  <h3>Weaknesses</h3>

                  <ul className="ax-list bad">
                    {result.weaknesses?.map((item, i) => (
                      <li key={i}>
                        <Icon name="close" size={16} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* ---------- missing skills ---------- */}
              <section className="ax-block">
                <h3>Missing skills</h3>

                {missingCount > 0 ? (
                  <div className="ax-chips">
                    {result.missing_skills.map((kw) => (
                      <span key={kw} className="ax-tag miss">
                        {kw}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="ax-empty">No missing skills found.</p>
                )}
              </section>

              {/* ---------- suggestions ---------- */}
              <section className="ax-block">
                <h3>Suggestions</h3>

                <ul className="ax-list tips">
                  {result.suggestions?.map((item, i) => (
                    <li key={i}>
                      <Icon name="spark" size={16} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* ---------- job description match ---------- */}
              <section className="ax-block ax-jd">
                <h3>Match with a job description</h3>

                <p className="ax-block-sub">
                  Paste a job description to see how well your resume matches
                  it.
                </p>

                <form onSubmit={handleJdMatch}>
                  <textarea
                    className="ax-textarea"
                    rows={7}
                    placeholder="Paste the full job description here..."
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                    maxLength={MAX_JD_LENGTH}
                    aria-label="Job description"
                  />

                  <div className="ax-count">
                    {jdText.length} / {MAX_JD_LENGTH}
                  </div>

                  <div className="ax-btn-row">
                    <button
                      type="submit"
                      className="ax-btn ax-btn-primary"
                      disabled={jdLoading || !jdText.trim()}
                    >
                      {jdLoading ? (
                        <span className="ax-spinner" />
                      ) : (
                        "Check JD match"
                      )}
                    </button>

                    {(jdText || jdResult) && (
                      <button
                        type="button"
                        className="ax-btn ax-btn-ghost"
                        onClick={resetJdMatch}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </form>

                <AnimatePresence>
                  {jdError && (
                    <motion.div
                      className="ax-alert"
                      role="alert"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <p>{jdError}</p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {jdResult && jdMeta && (
                  <motion.div
                    className="ax-jd-result"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                  >
                    <div className="ax-jd-top">
                      <div
                        className="ax-jd-score"
                        style={{ color: jdMeta.color }}
                      >
                        {Math.round(jdResult.match_score)}%
                      </div>

                      <div>
                        <span
                          className="ax-jd-label"
                          style={{
                            color: jdMeta.color,
                            background: tint(jdMeta.color, 12),
                            borderColor: tint(jdMeta.color, 33),
                          }}
                        >
                          {jdMeta.label}
                        </span>

                        <p>
                          {jdResult.matched_keywords.length} of{" "}
                          {jdResult.total_keywords} job keywords found in your
                          resume
                        </p>
                      </div>
                    </div>

                    <div className="ax-jd-bar">
                      <motion.i
                        style={{ background: jdMeta.color }}
                        initial={{ width: 0 }}
                        animate={{ width: `${jdResult.match_score}%` }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                      />
                    </div>

                    <h4>
                      <Icon name="tick" size={16} />
                      Matched keywords ({jdResult.matched_keywords.length})
                    </h4>

                    {jdResult.matched_keywords.length > 0 ? (
                      <div className="ax-chips">
                        {jdResult.matched_keywords.map((kw) => (
                          <span key={kw} className="ax-tag hit">
                            {kw}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="ax-empty">No keywords matched yet.</p>
                    )}

                    <h4>
                      <Icon name="close" size={16} />
                      Missing keywords ({jdResult.missing_keywords.length})
                    </h4>

                    {jdResult.missing_keywords.length > 0 ? (
                      <div className="ax-chips">
                        {jdResult.missing_keywords.map((kw) => (
                          <span key={kw} className="ax-tag miss">
                            {kw}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="ax-empty">
                        Great! Your resume covers every keyword from this job
                        description.
                      </p>
                    )}

                    <p className="ax-tip">
                      Tip: add a missing keyword only if you genuinely have
                      that skill. Put it in your skills section or in a project
                      or experience bullet.
                    </p>
                  </motion.div>
                )}
              </section>
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {/* ================= AI CHAT BUTTON AND PANEL ================= */}
      {result && (
        <>
          <motion.button
            type="button"
            className="ax-fab"
            onClick={() => setChatOpen(!chatOpen)}
            aria-label={chatOpen ? "Close chat" : "Ask AI about your resume"}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 300 }}
          >
            <Icon name={chatOpen ? "close" : "chat"} size={24} />
          </motion.button>

          <AnimatePresence>
            {chatOpen && (
              <motion.div
                className="ax-chat"
                initial={{ opacity: 0, y: 30, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 30, scale: 0.95 }}
                transition={{ duration: 0.25 }}
              >
                <div className="ax-chat-head">
                  <span>Ask AI about your resume</span>

                  <button
                    type="button"
                    className="ax-chat-close"
                    onClick={() => setChatOpen(false)}
                    aria-label="Close chat"
                  >
                    <Icon name="close" size={18} />
                  </button>
                </div>

                <div className="ax-chat-box">
                  {chatMessages.length === 0 && (
                    <p className="ax-chat-hint">
                      Ask a follow-up question — e.g. "How do I fix the
                      formatting issue?" or "What project should I add?"
                    </p>
                  )}

                  <div className="ax-chat-msgs">
                    {chatMessages.map((msg, i) => (
                      <div
                        key={i}
                        className={`ax-bubble ${
                          msg.role === "user" ? "user" : "ai"
                        }`}
                      >
                        {msg.content}
                      </div>
                    ))}

                    {chatLoading && (
                      <div className="ax-bubble ai typing">
                        <span />
                        <span />
                        <span />
                      </div>
                    )}

                    <div ref={chatEndRef} />
                  </div>
                </div>

                <form className="ax-chat-form" onSubmit={handleChatSend}>
                  <input
                    type="text"
                    className="ax-input"
                    placeholder="Type your question..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    aria-label="Your question"
                  />

                  <button
                    type="submit"
                    className="ax-send"
                    disabled={chatLoading || !chatInput.trim()}
                    aria-label="Send"
                  >
                    <Icon name="send" size={18} />
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}

export default AtsCheckerPage;