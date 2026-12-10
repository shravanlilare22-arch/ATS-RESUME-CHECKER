import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { analyzeResume, chatAboutResume, getUsageStatus, matchJobDescription } from "../services/api";
import { getProfilePhoto } from "../services/profileStore";
import {getFriendlyError,isRetryableError,validateResumeFile,validateTargetRole,} from "../utils/validation";
import { generateAtsReport } from "../utils/generateReport";
import "../App.css";

// ================= CONSTANTS =================
const SESSION_MESSAGE =
  "Your session has expired. Please verify your email again.";

const DEFAULT_TARGET_ROLE = "web developer";
const MIN_JD_LENGTH = 50;
const MAX_JD_LENGTH = 8000;

const isAuthError = (err) => [401, 403].includes(err?.response?.status);

// ================= GAUGE =================
const GAUGE_R = 80;
const GAUGE_LEN = Math.PI * GAUGE_R;
const GAUGE_ARC = "M 20 100 A 80 80 0 0 1 180 100";

function getScoreMeta(score) {
  if (score >= 70) return { label: "Strong match", color: "#22c55e" };
  if (score >= 40) return { label: "Moderate match", color: "#f59e0b" };
  return { label: "Needs work", color: "#ef4444" };
}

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
    <div className="gx-block">
      <div className="gx">
        <svg viewBox="0 0 200 118" className="gx-svg">
          {ticks.map((t) => (
            <line
              key={t.key}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={
                t.major
                  ? "rgba(255,255,255,0.35)"
                  : "rgba(255,255,255,0.15)"
              }
              strokeWidth={t.major ? 1.6 : 1}
              strokeLinecap="round"
            />
          ))}

          <path
            d={GAUGE_ARC}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="12"
            fill="none"
            strokeLinecap="round"
          />

          {progress > 0 && (
            <path
              d={GAUGE_ARC}
              stroke={meta.color}
              strokeWidth="12"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={GAUGE_LEN}
              strokeDashoffset={GAUGE_LEN * (1 - progress)}
              style={{
                filter: `drop-shadow(0 0 6px ${meta.color}80)`,
              }}
            />
          )}

          {progress > 0 && (
            <circle
              cx={knobX}
              cy={knobY}
              r="7"
              fill="#f1f0fb"
              stroke={meta.color}
              strokeWidth="3"
            />
          )}

          <text x="20" y="114" textAnchor="middle" className="gx-end">
            0
          </text>
          <text x="180" y="114" textAnchor="middle" className="gx-end">
            100
          </text>
        </svg>

        <div className="gx-value">
          <span className="gx-number">{display}</span>
          <span className="gx-outof">/100</span>
        </div>
      </div>

      <span
        className="gx-badge"
        style={{
          color: meta.color,
          background: `${meta.color}1f`,
          borderColor: `${meta.color}55`,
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
        className="ats-profile-button"
        onClick={() => navigate("/")}
      >
        👤 Get Started
      </button>
    );
  }

  return (
    <div className="ats-profile-wrapper">
      <button
        type="button"
        className="ats-profile-button"
        onClick={() => setProfileOpen((prev) => !prev)}
      >
        <span className="ats-profile-avatar-small">
          {profilePhoto ? (
            <img
              src={profilePhoto}
              alt="Profile"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                borderRadius: "50%",
                display: "block",
              }}
            />
          ) : (
            user.name?.charAt(0).toUpperCase() || "U"
          )}
        </span>

        <span className="ats-profile-name">{user.name}</span>

        <span className="ats-profile-arrow">
          {profileOpen ? "▲" : "▼"}
        </span>
      </button>

      <AnimatePresence>
        {profileOpen && (
          <motion.div
            className="ats-profile-dropdown"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.18 }}
          >
            <div className="ats-profile-dropdown-header">
              <div className="ats-profile-avatar-large">
                {profilePhoto ? (
                  <img
                    src={profilePhoto}
                    alt="Profile"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      borderRadius: "50%",
                      display: "block",
                    }}
                  />
                ) : (
                  user.name?.charAt(0).toUpperCase() || "U"
                )}
              </div>

              <div className="ats-profile-user-info">
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
            </div>

            <div className="ats-profile-divider"></div>

            <button
              type="button"
              className="ats-profile-menu-item"
              onClick={() => {
                setProfileOpen(false);
                navigate("/profile");
              }}
            >
              👤 Profile
            </button>

            <button
              type="button"
              className="ats-profile-menu-item ats-logout-item"
              onClick={handleLogout}
            >
              🚪 Logout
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
      setJdError("Job description is too long. Please keep it under 8000 characters.");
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

  const fadeUp = {
    hidden: { opacity: 0, y: 20 },
    visible: (i = 0) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: i * 0.08,
        duration: 0.5,
        ease: "easeOut",
      },
    }),
  };

  return (
    <div className="page">
      <div className="container">
        <motion.header
          className="header"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="ats-header-topbar">
            <button
              type="button"
              className="ats-back-btn"
              onClick={() => navigate("/")}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              <span>Back</span>
            </button>

            
          </div>

          <h1>ATS Resume Checker</h1>

          <p className="subtitle">
            Upload your resume and tell us your target role.
          </p>
        </motion.header>

        {/* DAILY USAGE */}
        <motion.section
          className="usage-card"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="usage-card-top">
            <div className="usage-icon" aria-hidden="true">
              ✦
            </div>

            <div className="usage-heading">
              <h3>Daily Free Analyses</h3>
              <p>Your daily resume analysis allowance</p>
            </div>

            <span className="usage-plan-badge">FREE PLAN</span>
          </div>

          {usageLoading ? (
            <p className="usage-loading">
              Loading your daily allowance...
            </p>
          ) : usage ? (
            <>
              <div className="usage-count-row">
                <div>
                  <span className="usage-count">
                    {usage.free_remaining ?? 0}
                  </span>

                  <span className="usage-total">
                    {" "}of {usage.free_limit ?? 3} remaining
                  </span>
                </div>

                <span className="usage-used">
                  {usage.free_used ?? 0} used today
                </span>
              </div>

              <div
                className="usage-progress-track"
                role="progressbar"
                aria-label="Daily free analyses used"
                aria-valuemin={0}
                aria-valuemax={usage.free_limit ?? 3}
                aria-valuenow={usage.free_used ?? 0}
              >
                <div
                  className={`usage-progress-fill ${
                    usage.free_remaining === 0
                      ? "usage-progress-empty"
                      : ""
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        0,
                        ((usage.free_used ?? 0) /
                          Math.max(usage.free_limit ?? 3, 1)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>

              <div className="usage-steps" aria-hidden="true">
                {[1, 2, 3].map((step) => (
                  <span
                    key={step}
                    className={
                      step <= (usage.free_used ?? 0)
                        ? "usage-step usage-step-used"
                        : "usage-step"
                    }
                  />
                ))}
              </div>

              <div
                className={`usage-footer ${
                  usage.free_remaining === 0
                    ? "usage-footer-warning"
                    : ""
                }`}
              >
                <span>
                  {usage.free_remaining === 0
                    ? "Daily limit reached. Come back tomorrow."
                    : `You have ${usage.free_remaining} free ${
                        usage.free_remaining === 1
                          ? "analysis"
                          : "analyses"
                      } remaining today.`}
                </span>

                <span className="usage-reset">
                  Resets at midnight IST
                </span>
              </div>
            </>
          ) : (
            <div className="usage-unavailable">
              <p>Daily usage is temporarily unavailable.</p>

              <button
                type="button"
                onClick={loadUsage}
                className="usage-retry-button"
              >
                Retry
              </button>
            </div>
          )}
        </motion.section>

        {/* RESUME FORM */}
        <motion.form
          onSubmit={handleSubmit}
          className="card"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <div className="form-group">
            <label>Resume</label>

            <motion.div
              className={`dropzone ${
                dragActive ? "active" : ""
              } ${file ? "has-file" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() =>
                document.getElementById("fileInput").click()
              }
              whileHover={{ scale: 1.005 }}
              whileTap={{ scale: 0.995 }}
              animate={
                dragActive
                  ? { scale: 1.02 }
                  : { scale: 1 }
              }
            >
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

              <AnimatePresence mode="wait">
                {file ? (
                  <motion.p
                    key="file"
                    className="file-name"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    📄 {file.name}
                  </motion.p>
                ) : (
                  <motion.p
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    Drag & drop your resume, or click to browse
                    (PDF, DOCX or TXT, max 10 MB)
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.div>
          </div>

          <div className="form-group">
            <label>Target role</label>

            <input
              type="text"
              className="text-input"
              placeholder="e.g. Frontend Developer, Data Analyst, Backend Engineer"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
            />
          </div>

          <div className="button-row">
            <motion.button
              type="submit"
              disabled={loading}
              whileHover={!loading ? { scale: 1.02 } : {}}
              whileTap={!loading ? { scale: 0.98 } : {}}
            >
              {loading ? (
                <span className="spinner"></span>
              ) : (
                "Analyze my resume"
              )}
            </motion.button>

            {(file || targetRole !== DEFAULT_TARGET_ROLE || result) && (
              <motion.button
                type="button"
                className="secondary"
                onClick={handleReset}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                Reset
              </motion.button>
            )}
          </div>

          <AnimatePresence>
            {loading && slowLoading && (
              <motion.p
                className="slow-hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                Still working on it… The server may be waking up
                after being idle, so the first request can take
                up to a minute.
              </motion.p>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {error && (
              <motion.div
                className="error-box"
                role="alert"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                <p className="error">{error}</p>

                {sessionExpired && (
                  <button
                    type="button"
                    className="retry-btn"
                    onClick={handleVerifyAgain}
                  >
                    Verify email again
                  </button>
                )}

                {retryable && !loading && (
                  <button
                    type="button"
                    className="retry-btn"
                    onClick={runAnalysis}
                  >
                    Try again
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.form>

        {/* ANALYSIS RESULT */}
        <AnimatePresence>
          {result && (
            <motion.div
              className="card result"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <motion.div
                className="score-block"
                initial="hidden"
                animate="visible"
                custom={0}
                variants={fadeUp}
              >
                <GaugeScore value={result.ats_score} />

                <p className="gx-role">
                  ATS score for <b>{result.target_role}</b>
                </p>

                <p className="verdict">
                  {result.overall_verdict}
                </p>

                <div className="gx-stats">
                  <div className="gx-stat">
                    <b className="ok">
                      {result.strengths?.length ?? 0}
                    </b>
                    <span>Strengths</span>
                  </div>

                  <div className="gx-stat">
                    <b className="bad">
                      {result.weaknesses?.length ?? 0}
                    </b>
                    <span>Weaknesses</span>
                  </div>

                  <div className="gx-stat">
                    <b className="warn">
                      {result.missing_skills?.length ?? 0}
                    </b>
                    <span>Missing skills</span>
                  </div>
                </div>
                  <div className="pdf-download-row">
                  <motion.button
                    type="button"
                    className="pdf-download-btn"
                    onClick={handleDownloadReport}
                    disabled={pdfLoading}
                    whileHover={!pdfLoading ? { scale: 1.03 } : {}}
                    whileTap={!pdfLoading ? { scale: 0.97 } : {}}
                  >
                    {pdfLoading ? "Preparing PDF..." : "⬇ Download PDF report"}
                  </motion.button>

                  <motion.button
                    type="button"
                    className="pdf-download-btn"
                    onClick={() => navigate("/resume-builder")}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                  >
                    ✨ Build ATS resume
                  </motion.button>
                </div>

                {pdfError && <p className="error pdf-error">{pdfError}</p>}
              </motion.div>

              <div className="result-grid">
                {result.category_scores &&
                  result.category_scores.length > 0 && (
                    <motion.div
                      className="grid-box category-section"
                      initial="hidden"
                      animate="visible"
                      custom={1}
                      variants={fadeUp}
                    >
                      <h3>Score by category</h3>

                      {result.category_scores.map((cat, i) => (
                        <div
                          key={cat.category}
                          className="accordion-item"
                        >
                          <div
                            className="accordion-header"
                            onClick={() =>
                              setExpandedCategory(
                                expandedCategory === i ? null : i
                              )
                            }
                          >
                            <span className="category-name">
                              {cat.category}
                            </span>

                            <div className="accordion-right">
                              <span
                                className={`mini-score ${
                                  cat.score >= 70
                                    ? "fill-high"
                                    : cat.score >= 40
                                    ? "fill-mid"
                                    : "fill-low"
                                }`}
                              >
                                {cat.score}%
                              </span>

                              <span
                                className={`accordion-arrow ${
                                  expandedCategory === i ? "open" : ""
                                }`}
                              >
                                ▾
                              </span>
                            </div>
                          </div>

                          <AnimatePresence>
                            {expandedCategory === i && (
                              <motion.div
                                className="accordion-body"
                                initial={{ height: 0, opacity: 0 }}
                                animate={{
                                  height: "auto",
                                  opacity: 1,
                                }}
                                exit={{
                                  height: 0,
                                  opacity: 0,
                                }}
                                transition={{ duration: 0.25 }}
                              >
                                <p>{cat.reason}</p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      ))}
                    </motion.div>
                  )}

                {result.strengths && result.weaknesses && (
                  <motion.div
                    className="grid-box balance-section"
                    initial="hidden"
                    animate="visible"
                    custom={2}
                    variants={fadeUp}
                  >
                    <h3>Overall Balance</h3>

                    <div className="balance-bar-bg">
                      <motion.div
                        className="balance-bar-fill"
                        initial={{ width: 0 }}
                        animate={{
                          width: `${
                            result.strengths.length +
                              result.weaknesses.length ===
                            0
                              ? 0
                              : Math.round(
                                  (result.strengths.length /
                                    (result.strengths.length +
                                      result.weaknesses.length)) *
                                    100
                                )
                          }%`,
                        }}
                        transition={{
                          duration: 0.8,
                          delay: 0.5,
                          ease: "easeOut",
                        }}
                      />
                    </div>

                    <div className="balance-labels">
                      <span className="balance-label-strength">
                        {result.strengths.length} Strengths
                      </span>

                      <span className="balance-label-weakness">
                        {result.weaknesses.length} Weaknesses
                      </span>
                    </div>
                  </motion.div>
                )}
              </div>

              <div className="result-grid">
                <motion.div
                  className="grid-box ai-section"
                  initial="hidden"
                  animate="visible"
                  custom={3}
                  variants={fadeUp}
                >
                  <h3>
                    <span className="dot success"></span>
                    Strengths
                  </h3>

                  <ul className="ai-list">
                    {result.strengths?.map((item, i) => (
                      <li key={i} className="strength-item">
                        {item}
                      </li>
                    ))}
                  </ul>
                </motion.div>

                <motion.div
                  className="grid-box ai-section"
                  initial="hidden"
                  animate="visible"
                  custom={4}
                  variants={fadeUp}
                >
                  <h3>
                    <span className="dot danger"></span>
                    Weaknesses
                  </h3>

                  <ul className="ai-list">
                    {result.weaknesses?.map((item, i) => (
                      <li key={i} className="weakness-item">
                        {item}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </div>

              <motion.div
                className="ai-section"
                initial="hidden"
                animate="visible"
                custom={5}
                variants={fadeUp}
              >
                <h3>Missing skills</h3>

                <div className="keyword-tags missing">
                  {result.missing_skills?.map((kw) => (
                    <span key={kw} className="tag">
                      {kw}
                    </span>
                  ))}
                </div>
              </motion.div>

              <motion.div
                className="ai-section"
                initial="hidden"
                animate="visible"
                custom={6}
                variants={fadeUp}
              >
                <h3>💡 Suggestions</h3>

                <ul className="ai-list suggestions">
                  {result.suggestions?.map((item, i) => (
                    <li key={i} className="suggestion-item">
                      {item}
                    </li>
                  ))}
                </ul>
              </motion.div>
                            <motion.div
                className="ai-section jd-section"
                initial="hidden"
                animate="visible"
                custom={7}
                variants={fadeUp}
              >
                <h3>🎯 Match with a job description</h3>

                <p className="jd-hint">
                  Paste a job description to see how well your resume
                  matches it.
                </p>

                <form onSubmit={handleJdMatch}>
                  <textarea
                    className="jd-textarea"
                    rows={7}
                    placeholder="Paste the full job description here..."
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                    maxLength={MAX_JD_LENGTH}
                  />

                  <div className="jd-meta">
                    <span>
                      {jdText.length} / {MAX_JD_LENGTH}
                    </span>
                  </div>

                  <div className="button-row">
                    <motion.button
                      type="submit"
                      disabled={jdLoading || !jdText.trim()}
                      whileHover={!jdLoading ? { scale: 1.02 } : {}}
                      whileTap={!jdLoading ? { scale: 0.98 } : {}}
                    >
                      {jdLoading ? (
                        <span className="spinner"></span>
                      ) : (
                        "Check JD match"
                      )}
                    </motion.button>

                    {(jdText || jdResult) && (
                      <motion.button
                        type="button"
                        className="secondary"
                        onClick={resetJdMatch}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        Clear
                      </motion.button>
                    )}
                  </div>
                </form>

                <AnimatePresence>
                  {jdError && (
                    <motion.div
                      className="error-box"
                      role="alert"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <p className="error">{jdError}</p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {jdResult && jdMeta && (
                  <motion.div
                    className="jd-result"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                  >
                    <div className="jd-score-row">
                      <div
                        className="jd-score-number"
                        style={{ color: jdMeta.color }}
                      >
                        {Math.round(jdResult.match_score)}%
                      </div>

                      <div className="jd-score-info">
                        <span
                          className="jd-score-label"
                          style={{
                            color: jdMeta.color,
                            background: `${jdMeta.color}1f`,
                            borderColor: `${jdMeta.color}55`,
                          }}
                        >
                          {jdMeta.label}
                        </span>

                        <p>
                          {jdResult.matched_keywords.length} of{" "}
                          {jdResult.total_keywords} job keywords found in
                          your resume
                        </p>
                      </div>
                    </div>

                    <div className="jd-bar-bg">
                      <motion.div
                        className="jd-bar-fill"
                        style={{ background: jdMeta.color }}
                        initial={{ width: 0 }}
                        animate={{ width: `${jdResult.match_score}%` }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                      />
                    </div>

                    <h4 className="jd-sub">
                      ✅ Matched keywords ({jdResult.matched_keywords.length})
                    </h4>

                    {jdResult.matched_keywords.length > 0 ? (
                      <div className="keyword-tags matched">
                        {jdResult.matched_keywords.map((kw) => (
                          <span key={kw} className="tag">
                            {kw}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="empty-note">
                        No keywords matched yet.
                      </p>
                    )}

                    <h4 className="jd-sub">
                      ❌ Missing keywords ({jdResult.missing_keywords.length})
                    </h4>

                    {jdResult.missing_keywords.length > 0 ? (
                      <div className="keyword-tags missing">
                        {jdResult.missing_keywords.map((kw) => (
                          <span key={kw} className="tag">
                            {kw}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="empty-note">
                        Great! Your resume covers every keyword from this
                        job description.
                      </p>
                    )}

                    <p className="jd-tip">
                      Tip: add a missing keyword only if you genuinely have
                      that skill. Put it in your skills section or in a
                      project or experience bullet.
                    </p>
                  </motion.div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* AI CHAT BUTTON AND PANEL */}
      {result && (
        <>
          <motion.button
            className="chat-fab"
            onClick={() => setChatOpen(!chatOpen)}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.95 }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{
              delay: 0.3,
              type: "spring",
              stiffness: 300,
            }}
          >
            {chatOpen ? "✕" : "💬"}
          </motion.button>

          <AnimatePresence>
            {chatOpen && (
              <motion.div
                className="chat-panel"
                initial={{
                  opacity: 0,
                  y: 30,
                  scale: 0.95,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                }}
                exit={{
                  opacity: 0,
                  y: 30,
                  scale: 0.95,
                }}
                transition={{ duration: 0.25 }}
              >
                <div className="chat-panel-header">
                  <span>💬 Ask AI about your resume</span>

                  <button
                    className="chat-close"
                    onClick={() => setChatOpen(false)}
                  >
                    ✕
                  </button>
                </div>

                <div className="chat-box">
                  {chatMessages.length === 0 && (
                    <p className="chat-placeholder">
                      Ask a follow-up question — e.g.
                      "How do I fix the formatting issue?"
                      or "What project should I add?"
                    </p>
                  )}

                  <div className="chat-messages">
                    {chatMessages.map((msg, i) => (
                      <motion.div
                        key={i}
                        className={`chat-bubble ${
                          msg.role === "user"
                            ? "chat-user"
                            : "chat-ai"
                        }`}
                        initial={{
                          opacity: 0,
                          y: 10,
                        }}
                        animate={{
                          opacity: 1,
                          y: 0,
                        }}
                        transition={{ duration: 0.3 }}
                      >
                        {msg.content}
                      </motion.div>
                    ))}

                    {chatLoading && (
                      <motion.div
                        className="chat-bubble chat-ai chat-typing"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                      >
                        <span className="typing-dot"></span>
                        <span className="typing-dot"></span>
                        <span className="typing-dot"></span>
                      </motion.div>
                    )}

                    <div ref={chatEndRef}></div>
                  </div>
                </div>

                <form
                  className="chat-input-row"
                  onSubmit={handleChatSend}
                >
                  <input
                    type="text"
                    className="text-input"
                    placeholder="Type your question..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                  />

                  <motion.button
                    type="submit"
                    disabled={chatLoading || !chatInput.trim()}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                  >
                    Send
                  </motion.button>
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
