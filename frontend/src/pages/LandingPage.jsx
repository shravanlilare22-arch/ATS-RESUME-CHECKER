import { useState, useEffect, useRef } from "react";
import logo from "../assets/logo.png";
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useReducedMotion,
} from "framer-motion";
import { useNavigate } from "react-router-dom";
import NameEmailModal from "../components/NameEmailModal";
import { saveVisitor } from "../services/api";
import { getProfilePhoto } from "../services/profileStore";
import NotificationBell from "../components/NotificationBell";
import { UPDATES } from "../data/updates";
import "../landing.css";

// ================= ICONS =================
const ICONS = {
  home: (
    <>
      <path d="M3 11l9-8 9 8" />
      <path d="M5 10v10h14V10" />
    </>
  ),
  features: <path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z" />,
  how: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 015 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01" />
    </>
  ),
  tips: (
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0012 3z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6" />
      <path d="M16 4.5a3.5 3.5 0 010 7M18 14c2.5.6 4 2.5 4 5" />
    </>
  ),
  trend: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  checkc: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.5 2.5L16 9.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M8.5 12l2.5 2.5L16 9.5" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9" r="6" />
      <path d="M8.5 14l-1.5 7 5-3 5 3-1.5-7" />
    </>
  ),
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  heart: <path d="M12 21s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 10c0 6-8 11-8 11z" />,
  doc: (
    <>
      <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </>
  ),
  tick: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  logout: (
    <>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
      <path d="M16 17l5-5-5-5M21 12H9" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  warn: (
    <>
      <path d="M12 4l9 16H3z" />
      <path d="M12 10v4M12 17h.01" />
    </>
  ),
  compare: <path d="M8 7l-4 5 4 5M16 7l4 5-4 5" />,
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

const NAV_LINKS = [
  { label: "Home", icon: "home", target: "home" },
  { label: "Features", icon: "features", target: "features" },
  { label: "How It Works", icon: "how", target: "how-it-works" },
  { label: "Tips", icon: "tips", target: "tips" },
];

// ================= PAGE CONTENT =================

const STATS = [
  { icon: "users", value: "3", title: "Free Analyses Daily", desc: "Check your resume every day at no cost." },
  { icon: "trend", value: "10 MB", title: "Max File Size", desc: "Upload PDF, DOCX or TXT files up to 10 MB." },
  { icon: "checkc", value: "AI", title: "Role-Specific Score", desc: "Scored for the exact role you are targeting." },
  { icon: "clock", value: "1 Report", title: "Score + Fixes", desc: "Strengths, gaps and suggestions in one place." },
];

const HOW_STEPS = [
  {
    title: "1. Upload your resume",
    desc: "Upload your resume (PDF, DOCX or TXT) to the resume score checker, enter your target role, and view your score.",
  },
  {
    title: "2. Review checker report",
    desc: "Look at your resume review report to see the areas the resume checker recommends fixing.",
  },
  {
    title: "3. Optimize using our suggestions",
    desc: "Use the suggestions and the AI chat to make the recommended changes and improve your resume score.",
  },
  {
    title: "4. Download and send",
    desc: "Save your improved resume in your desired format, run the check again, and send it with confidence.",
  },
];

const TRUST = [
  { icon: "shield", title: "Secure Email Verification", desc: "Verify your email with a one-time code before you analyze." },
  { icon: "award", title: "AI-Powered Accuracy", desc: "Analysis powered by Google Gemini, tailored to the role you choose." },
  { icon: "bolt", title: "Lightning Fast Analysis", desc: "Upload, pick a role and get your full report in moments." },
  { icon: "heart", title: "Free to Use", desc: "3 free analyses every day. No credit card required." },
];

const CHECK_GROUPS = [
  {
    icon: "doc",
    title: "Content",
    items: [
      "ATS parse rate",
      "Repetition of words and phrases",
      "Spelling and grammar",
      "Quantifying impact in experience section with examples",
    ],
  },
  { icon: "tips", title: "Skills suggestion", items: ["Hard skills", "Soft skills"] },
  {
    letter: "A",
    title: "Style",
    items: [
      "Resume design",
      "Email address",
      "Usage of active voice",
      "Usage of buzzwords and cliches",
    ],
  },
];

const CHECK_EXTRA = ["Resume length", "Long bullet points with suggestions on how to shorten"];

const TIPS = [
  { title: "Use standard section headings", desc: "Stick to names like Experience, Education and Skills so the ATS can find each section." },
  { title: "Mirror the job's keywords", desc: "Use the exact skills and tools from the job post, but only the ones you really have." },
  { title: "Keep the layout simple", desc: "Use one column. Avoid tables, text boxes, icons and images for important details." },
  { title: "Quantify your impact", desc: "Numbers stand out. Write \"reduced load time by 40%\" instead of \"improved performance\"." },
  { title: "Start bullets with action verbs", desc: "Use short, active bullet points such as Built, Led or Reduced. Keep each to one or two lines." },
  { title: "Save it the right way", desc: "Upload a PDF or DOCX with a clear name like FirstName_LastName_Role.pdf." },
];

const COMPARE = [
  { label: "ATS Compatibility Check", others: false },
  { label: "Real-time Analysis", others: false },
  { label: "Detailed Score Breakdown", others: true },
  { label: "Job Description Matching", others: false, soon: true },
  { label: "Keyword Optimization", others: true },
  { label: "Grammar & Spelling Check", others: true },
  { label: "Style Recommendations", others: false },
  { label: "Role-Specific Scoring", others: false },
  { label: "AI Chat About Your Resume", others: false },
];

const FEEDBACK = [];

const FEATURES = [
  {
    icon: "checkc",
    viz: "role",
    title: "Role-Specific",
    desc: "Analysis tailored to the specific role and field you're targeting — not generic keyword matching.",
  },
  {
    icon: "bolt",
    viz: "chat",
    title: "AI-Powered",
    desc: "Powered by AI that reads and understands your resume like a real recruiter would.",
  },
  {
    icon: "tips",
    viz: "list",
    title: "Actionable Suggestions",
    desc: "Not just a score — clear, specific suggestions on what to fix and improve.",
  },
];

const TRUTH_RULES = [
  "Add only what you actually know and can explain in an interview.",
  "List a skill only if you have used it in a project, course or practice.",
  "Add a number or percentage only if you have the real figure.",
  "Leave out photo, date of birth, gender, marital status, full address and father's name.",
];

// Jo ATS padhta hai: columns aur icons ki wajah se text bikhar jata hai
const ATS_LINES = [
  ["OM PATEL ", { g: "[icon]" }, " OM.patel@example.com ", { g: "[icon]" }, " +91 98xxx xxxxx"],
  ["SKILLS Python ", { g: "●●●●○" }, " JavaScript ", { g: "●●●○○" }, " React ", { g: "●●●○○" }],
  ["EXPERIENCE Web Development Intern Jun 2024 - Aug 2024 PROFILE"],
  ["Final-year student Built a dashboard with React Fixed layout bugs"],
  ["EDUCATION B.Sc. Computer Science 2022 - 2025 ", { g: "[image]" }],
];

// ================= SCAN HERO =================
const SCAN_CYCLE_MS = 9500;
const REPORT_SCORE = 78;
const RING_LENGTH = 2 * Math.PI * 34;

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const kw = (highlight, text) => (
  <span className={highlight ? "lx-kw" : undefined}>{text}</span>
);

function PaperContent({ hi }) {
  return (
    <div className="lx-paper-body">
      <div className="lx-paper-name">Om Patel</div>
      <div className="lx-paper-role">Software Engineer</div>

      <div className="lx-paper-h">Summary</div>
      <p>
        Final-year computer science student building web apps and{" "}
        {kw(hi, "REST APIs")}.
      </p>

      <div className="lx-paper-h">Skills</div>
      <p>
        {kw(hi, "Python")}, JavaScript, {kw(hi, "React")}, {kw(hi, "FastAPI")},{" "}
        {kw(hi, "MongoDB")}, Git
      </p>

      <div className="lx-paper-h">Projects</div>
      <ul>
        <li>Built a resume analyzer with a score dashboard.</li>
        <li>
          Stored reports in {kw(hi, "MongoDB")} and served them through{" "}
          {kw(hi, "REST APIs")}.
        </li>
      </ul>

      <div className="lx-paper-h">Education</div>
      <p>B.Sc. Computer Science, 2022 - 2025</p>
    </div>
  );
}

function ScanStage() {
  const stageRef = useRef(null);

  // Reduced motion ho to seedha final state dikhao
  const [p, setP] = useState(() => (prefersReducedMotion() ? 0.8 : 0));

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;

    let raf = 0;
    let visible = true;
    let last = -1;
    const startedAt = performance.now();

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: 0.1 }
    );

    if (stageRef.current) observer.observe(stageRef.current);

    const tick = (now) => {
      if (visible && !document.hidden) {
        const next = ((now - startedAt) % SCAN_CYCLE_MS) / SCAN_CYCLE_MS;

        if (Math.abs(next - last) > 0.004) {
          last = next;
          setP(next);
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  const scanT = clamp((p - 0.08) / 0.54);
  const scanning = p > 0.08 && p < 0.62;
  const scoreT = clamp((p - 0.1) / 0.6);
  const fade = p > 0.95 ? clamp(1 - (p - 0.95) / 0.05) : 1;
  const eased = easeOut(scoreT) * fade;
  const score = Math.round(REPORT_SCORE * eased);
  const done = scoreT >= 0.98 && fade === 1;

  const bars = [
    ["Keywords", 82],
    ["Formatting", 90],
    ["Experience", 65],
  ];

  return (
    <>
      <div className="lx-stage" ref={stageRef} aria-hidden="true">
        <div className="lx-paper">
          <PaperContent hi={false} />

          <div
            className="lx-paper-scanned"
            style={{ clipPath: `inset(0 0 ${(1 - scanT) * 100}% 0)` }}
          >
            <PaperContent hi />
          </div>

          <div
            className="lx-scanline"
            style={{ top: `${scanT * 100}%`, opacity: scanning ? 1 : 0 }}
          />
        </div>

        <div className="lx-report">
          <div className="lx-report-top">
            <span className="lx-tag">Sample report</span>
            <span className={`lx-tag ${done ? "ok" : "busy"}`}>
              {done ? "Good match" : "Scanning"}
            </span>
          </div>

          <h3>Software Engineer Resume</h3>

          <div className="lx-report-row">
            <div className="lx-ring">
              <svg viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="34" className="lx-ring-track" />
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  className="lx-ring-fill"
                  strokeDasharray={RING_LENGTH}
                  strokeDashoffset={RING_LENGTH * (1 - score / 100)}
                />
              </svg>
              <b>{score}</b>
            </div>

            <div className="lx-bars">
              {bars.map(([label, value]) => (
                <div key={label}>
                  <span className="lx-bar-label">{label}</span>
                  <div className="lx-bar">
                    <i style={{ width: `${Math.round(value * eased)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lx-report-miss">
            <span>Missing</span>
            {["Docker", "CI/CD", "SQL"].map((word) => (
              <span
                key={word}
                className={`lx-kwchip ${scanT >= 0.92 ? "on" : ""}`}
              >
                {word}
              </span>
            ))}
          </div>

          <p className="lx-report-note">
            <b>Suggestion:</b> Add measurable results to your project bullet
            points.
          </p>
        </div>
      </div>

      <p className="lx-sr">
        Sample report for a Software Engineer resume. Score 78 out of 100.
        Keywords 82, formatting 90, experience 65. Suggestion: add measurable
        results to your project bullet points.
      </p>
    </>
  );
}

// ================= WHAT RECRUITERS SEE VS WHAT ATS READS =================
function AtsVision({ onBuild }) {
  const [pos, setPos] = useState(55);

  return (
    <section className="lx-sec" aria-labelledby="lx-vision-h">
      <div className="lx-wrap">
        <div className="lx-head">
          <h2 id="lx-vision-h" className="lx-h2">
            See your resume the way an ATS does
          </h2>
          <p className="lx-sub">
            Columns, icons and skill bars look nice to people, but an ATS
            flattens them into one stream of text. Drag the slider to compare.
          </p>
        </div>

        <div
          className="lx-vision-stage"
          role="group"
          aria-label="Comparison of a designed resume and the text an ATS reads"
        >
          <div className="lx-vision-ats">
            <span className="lx-vision-tag ats">What the ATS reads</span>

            <div className="lx-ats-text">
              {ATS_LINES.map((line, i) => (
                <p key={i}>
                  {line.map((part, j) =>
                    typeof part === "string" ? (
                      part
                    ) : (
                      <span key={j} className="lx-garble">
                        {part.g}
                      </span>
                    )
                  )}
                </p>
              ))}
            </div>
          </div>

          <div
            className="lx-vision-human"
            style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
            aria-hidden="true"
          >
            <span className="lx-vision-tag human">What recruiters see</span>

            <div className="lx-cv">
              <aside className="lx-cv-side">
                <div className="lx-cv-name">Om Patel</div>

                <div className="lx-cv-block">
                  <span className="lx-cv-h">Contact</span>
                  <span>om.patel@example.com</span>
                  <span>+91 98xxx xxxxx</span>
                </div>

                <div className="lx-cv-block">
                  <span className="lx-cv-h">Skills</span>
                  {[
                    ["Python", 80],
                    ["JavaScript", 60],
                    ["React", 60],
                  ].map(([name, value]) => (
                    <div className="lx-cv-skill" key={name}>
                      <span>{name}</span>
                      <i>
                        <b style={{ width: `${value}%` }} />
                      </i>
                    </div>
                  ))}
                </div>
              </aside>

              <div className="lx-cv-main">
                <span className="lx-cv-h dark">Profile</span>
                <p>Final-year student</p>

                <span className="lx-cv-h dark">Experience</span>
                <p className="lx-cv-job">
                  Web Development Intern <em>Jun 2024 - Aug 2024</em>
                </p>
                <ul>
                  <li>Built a dashboard with React</li>
                  <li>Fixed layout bugs</li>
                </ul>

                <span className="lx-cv-h dark">Education</span>
                <p>B.Sc. Computer Science, 2022 - 2025</p>
              </div>
            </div>
          </div>

          <div className="lx-vision-handle" style={{ left: `${pos}%` }}>
            <span>
              <Icon name="compare" size={20} />
            </span>
          </div>

          <input
            type="range"
            min="0"
            max="100"
            value={pos}
            onChange={(e) => setPos(Number(e.target.value))}
            className="lx-vision-range"
            aria-label="Drag to compare what recruiters see with what an ATS reads"
          />
        </div>

        <div className="lx-vision-foot">
          <p>
            A simple one-column resume keeps your experience in the order you
            wrote it.
          </p>
          <button
            type="button"
            className="lx-btn lx-btn-ghost"
            onClick={onBuild}
          >
            Build my resume
          </button>
        </div>
      </div>
    </section>
  );
}

// ================= TRUTH SECTION =================
function TruthSection({ onBuild }) {
  const [confirmed, setConfirmed] = useState(false);

  return (
    <section className="lx-sec" aria-labelledby="lx-truth-h">
      <div className="lx-wrap lx-truth-grid">
        <div>
          <h2 id="lx-truth-h" className="lx-h2">
            Only write the truth
          </h2>
          <p className="lx-sub">
            The Resume Builder is made for honest resumes. It nudges you to add
            only what you can stand behind in an interview.
          </p>

          <ul className="lx-rules">
            {TRUTH_RULES.map((rule) => (
              <li key={rule}>
                <Icon name="tick" size={18} />
                <span>{rule}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            className="lx-btn lx-btn-ghost"
            onClick={onBuild}
          >
            Build my resume
          </button>
        </div>

        <div className="lx-mock">
          <p className="lx-mock-cap">A peek at the Resume Builder</p>

          <div className="lx-mock-warn">
            <Icon name="warn" size={18} />
            <span>
              Some bullet points contain a percentage. Keep it only if it is
              your real, measurable result.
            </span>
          </div>

          <label className="lx-declare">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span>
              I confirm that everything in this resume is true, and I can
              explain every line in an interview.
            </span>
          </label>

          <div
            className={`lx-mock-btn ${confirmed ? "ready" : ""}`}
            aria-hidden="true"
          >
            Download ATS resume (PDF)
          </div>

          <p className="lx-mock-hint" aria-live="polite">
            {confirmed
              ? "Download unlocked."
              : "The download stays locked until you tick the declaration."}
          </p>
        </div>
      </div>
    </section>
  );
}

// ================= HOW IT WORKS =================
function HowItWorks() {
  const wrapRef = useRef(null);
  const reduce = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: wrapRef,
    offset: ["start 70%", "end 60%"],
  });

  return (
    <section className="lx-sec" id="how-it-works">
      <div className="lx-wrap">
        <div className="lx-head">
          <h2 className="lx-h2">How our free resume scanner works</h2>
          <p className="lx-sub">
            Our resume ATS checker will automatically scan your resume's
            structure, grammar, spelling, and wording to provide actionable
            steps for improvement.
          </p>
        </div>

        <div className="lx-steps-wrap" ref={wrapRef}>
          <div className="lx-rail" aria-hidden="true">
            <motion.span
              className="lx-rail-fill"
              style={{ scaleY: reduce ? 1 : scrollYProgress }}
            />
          </div>

          <ol className="lx-steps">
            {HOW_STEPS.map((step, i) => (
              <li key={step.title}>
                <span className="lx-step-node">{i + 1}</span>
                <div>
                  <h3>{step.title.replace(/^\d+\.\s*/, "")}</h3>
                  <p>{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Mark({ ok }) {
  return (
    <span
      className={`lx-mark ${ok ? "yes" : "no"}`}
      role="img"
      aria-label={ok ? "Yes" : "No"}
    >
      <Icon name={ok ? "tick" : "close"} size={14} />
    </span>
  );
}

// ================= FEATURE TILE VISUALS =================
function FeatureViz({ kind }) {
  if (kind === "role") {
    return (
      <div className="lx-viz" aria-hidden="true">
        <span className="lx-viz-pill">Data Analyst</span>
        <div className="lx-viz-chips">
          <span className="m">SQL</span>
          <span className="m">Excel</span>
          <span className="x">Tableau</span>
          <span className="m">Statistics</span>
          <span className="x">Power BI</span>
        </div>
      </div>
    );
  }

  if (kind === "chat") {
    return (
      <div className="lx-viz lx-viz-chat" aria-hidden="true">
        <div className="lx-bubble user">How do I fix the formatting issue?</div>
        <div className="lx-bubble ai">
          Use one column and standard headings so the ATS reads each section
          in order.
        </div>
      </div>
    );
  }

  return (
    <ul className="lx-viz lx-viz-list" aria-hidden="true">
      <li>
        <Icon name="tick" size={16} />
        Add measurable results to your project bullet points.
      </li>
      <li>
        <Icon name="tick" size={16} />
        Use the exact skills from the job post that you really have.
      </li>
      <li>
        <Icon name="tick" size={16} />
        Keep each bullet to one or two lines.
      </li>
    </ul>
  );
}

// ================= PAGE =================
function LandingPage() {
  const navigate = useNavigate();
  const profileRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [showVisitorModal, setShowVisitorModal] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoOpen, setLogoOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Page ke upar patli scroll-progress line
  const { scrollYProgress } = useScroll();
  const progressX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    mass: 0.2,
  });

  // Load saved visitor profile from localStorage
  const [user, setUser] = useState(() => {
    try {
      const savedProfile = localStorage.getItem("visitorProfile");
      return savedProfile ? JSON.parse(savedProfile) : null;
    } catch (error) {
      console.error("Failed to load visitor profile:", error);
      return null;
    }
  });

  // Profile page me save ki hui photo
  const photo = user ? getProfilePhoto(user.email) : "";

  // Navbar scroll par blur + border le
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Mobile menu khula ho to page scroll band
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  // Logo aur profile photo preview: Escape + background scroll lock
  useEffect(() => {
    if (!logoOpen && !photoOpen) return;

    const onKey = (e) => {
      if (e.key === "Escape") {
        setLogoOpen(false);
        setPhotoOpen(false);
      }
    };

    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [logoOpen, photoOpen]);

  // Dropdown ke bahar click karne pe band
  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Profile photo click
  const handlePhotoPreview = (e) => {
    e.stopPropagation();
    if (photo) {
      setPhotoOpen(true);
    }
  };

  // ================= SCROLL =================
  const scrollToSection = (id) => {
    if (id === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      document.getElementById(id)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  const handleNavClick = (id) => {
    setMenuOpen(false);
    setTimeout(() => scrollToSection(id), 50);
  };

  // ================= CHECK RESUME =================
  const handleCheckResumeClick = () => {
    const savedProfile = localStorage.getItem("visitorProfile");

    if (savedProfile) {
      navigate("/ats-score");
    } else {
      setShowVisitorModal(true);
    }
  };

  const handleBuildResume = () => navigate("/resume-builder");

  // ================= VISITOR SUBMIT =================
  const handleVisitorSubmit = async (name, email) => {
    try {
      const response = await saveVisitor(name, email);

      const profile = {
        name: name,
        email: email,
        visitorId: response?.visitor_id || null,
      };

      localStorage.setItem("visitorProfile", JSON.stringify(profile));
      sessionStorage.setItem("visitorSubmitted", "true");

      setUser(profile);
      setShowVisitorModal(false);
      navigate("/ats-score");
    } catch (error) {
      console.error("Visitor submission failed:", error);
      throw error;
    }
  };

  // ================= LOGOUT =================
  const handleLogout = () => {
    localStorage.removeItem("visitorProfile");
    sessionStorage.removeItem("visitorSubmitted");

    setUser(null);
    setProfileOpen(false);
    setMenuOpen(false);

    navigate("/");
  };

  // ================= PROFILE =================
  const handleProfilePage = () => {
    setProfileOpen(false);
    setMenuOpen(false);
    navigate("/profile");
  };

  const newUpdates = UPDATES.filter((item) => item.type === "new");
  const soonUpdates = UPDATES.filter((item) => item.type === "soon");

  return (
    <div className="lx">
      <motion.div className="lx-progress" style={{ scaleX: progressX }} />

      {/* ================= NAVBAR ================= */}
      <header className={`lx-nav ${scrolled ? "scrolled" : ""}`}>
        <div className="lx-nav-in">
          <button
            type="button"
            className="lx-brand"
            onClick={() => setLogoOpen(true)}
            aria-label="View logo"
          >
            <img src={logo} alt="ATS Resume Checker" />
            <span>ATS Resume Checker</span>
          </button>

          <nav className="lx-links" aria-label="Main">
            {NAV_LINKS.map((l) => (
              <button
                key={l.target}
                type="button"
                className="lx-link"
                onClick={() => scrollToSection(l.target)}
              >
                {l.label}
              </button>
            ))}
          </nav>

          <div className="lx-nav-right">
            <NotificationBell user={user} />

            <div className="lx-desktop-only">
              {user ? (
                <div className="lx-profile-wrap" ref={profileRef}>
                  <button
                    type="button"
                    className={`lx-chip ${profileOpen ? "open" : ""}`}
                    onClick={() => setProfileOpen((prev) => !prev)}
                  >
                    <span className="lx-avatar">
                      {photo ? (
                        <img
                          src={photo}
                          alt="Profile photo"
                          onClick={handlePhotoPreview}
                          style={{ cursor: "zoom-in" }}
                          title="Click to zoom"
                        />
                      ) : (
                        user.name.charAt(0).toUpperCase()
                      )}
                    </span>
                    {user.name}
                    <Icon name="chevron" size={16} className="lx-chev" />
                  </button>

                  <AnimatePresence>
                    {profileOpen && (
                      <motion.div
                        className="lx-dropdown"
                        initial={{ opacity: 0, y: -8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.97 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="lx-user-box">
                          <div
                            className="lx-avatar big"
                            onClick={handlePhotoPreview}
                            style={{ cursor: photo ? "zoom-in" : "default" }}
                          >
                            {photo ? (
                              <img src={photo} alt="Profile photo" />
                            ) : (
                              user.name.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="lx-user-info">
                            <strong>{user.name}</strong>
                            <small>{user.email}</small>
                          </div>
                        </div>

                        <div className="lx-sep" />

                        <button
                          type="button"
                          className="lx-menu-item"
                          onClick={handleProfilePage}
                        >
                          <Icon name="user" />
                          Profile
                        </button>

                        <button
                          type="button"
                          className="lx-menu-item danger"
                          onClick={handleLogout}
                        >
                          <Icon name="logout" />
                          Logout
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <button
                  type="button"
                  className="lx-btn lx-btn-primary lx-btn-sm"
                  onClick={() => setShowVisitorModal(true)}
                >
                  <Icon name="user" size={18} />
                  Get Started
                </button>
              )}
            </div>

            <button
              type="button"
              className="lx-burger"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Icon name="menu" size={24} />
            </button>
          </div>
        </div>
      </header>

      {/* ================= MOBILE DRAWER ================= */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="lx-drawer-root"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="lx-overlay" onClick={() => setMenuOpen(false)} />

            <motion.aside
              className="lx-drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.28 }}
            >
              <div className="lx-drawer-head">
                <button
                  type="button"
                  className="lx-brand"
                  onClick={() => {
                    setMenuOpen(false);
                    setLogoOpen(true);
                  }}
                  aria-label="View logo"
                >
                  <img src={logo} alt="ATS Resume Checker" />
                  <span>ATS Resume Checker</span>
                </button>

                <button
                  type="button"
                  className="lx-burger lx-burger-in"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                >
                  <Icon name="close" size={24} />
                </button>
              </div>

              <div className="lx-drawer-links">
                {NAV_LINKS.map((l) => (
                  <button
                    key={l.target}
                    type="button"
                    className="lx-drawer-item"
                    onClick={() => handleNavClick(l.target)}
                  >
                    <Icon name={l.icon} size={22} />
                    {l.label}
                  </button>
                ))}
              </div>

              {user ? (
                <>
                  <div className="lx-drawer-user">
                    <div
                      className="lx-avatar big"
                      onClick={handlePhotoPreview}
                      style={{ cursor: photo ? "zoom-in" : "default" }}
                    >
                      {photo ? (
                        <img src={photo} alt="Profile photo" />
                      ) : (
                        user.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="lx-user-info">
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </div>
                  </div>

                  <div className="lx-drawer-links">
                    <button
                      type="button"
                      className="lx-drawer-item"
                      onClick={handleProfilePage}
                    >
                      <Icon name="user" size={22} />
                      Profile
                    </button>
                    <button
                      type="button"
                      className="lx-drawer-item danger"
                      onClick={handleLogout}
                    >
                      <Icon name="logout" size={22} />
                      Logout
                    </button>
                  </div>
                </>
              ) : (
                <div className="lx-drawer-cta">
                  <button
                    type="button"
                    className="lx-btn lx-btn-primary"
                    onClick={() => {
                      setMenuOpen(false);
                      setShowVisitorModal(true);
                    }}
                  >
                    <Icon name="user" size={20} />
                    Get Started
                  </button>
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="lx-main">
        {/* ================= HERO ================= */}
        <section className="lx-hero" id="home">
          <div className="lx-wrap lx-hero-grid">
            <div className="lx-hero-text">
              <span className="lx-live">
                <i />
                Smarter Resume Insights
              </span>

              <h1 className="lx-h1">
                Know if your resume passes the ATS before you hit apply.
              </h1>

              <p className="lx-hero-p">
                Upload your resume, tell us the role you're targeting, and get
                an AI-powered analysis with a real ATS-style score, honest
                feedback, and concrete suggestions to improve.
              </p>

              <div className="lx-hero-btns">
                <button
                  type="button"
                  className="lx-btn lx-btn-primary"
                  onClick={handleCheckResumeClick}
                >
                  Check my resume
                  <Icon name="arrow" size={18} />
                </button>

                <button
                  type="button"
                  className="lx-btn lx-btn-ghost"
                  onClick={handleBuildResume}
                >
                  Build my resume
                </button>

                <button
                  type="button"
                  className="lx-btn lx-btn-link"
                  onClick={() => scrollToSection("how-it-works")}
                >
                  How it works
                </button>
              </div>
            </div>

            <ScanStage />
          </div>
        </section>

        {/* ================= WHAT'S NEW ================= */}
        <section className="lx-sec lx-sec-flush" aria-labelledby="lx-new-h">
          <div className="lx-wrap">
            <div className="lx-head">
              <h2 id="lx-new-h" className="lx-h2">
                What's new
              </h2>
              <p className="lx-sub">
                These are live now. More is on the way.
              </p>
            </div>

            <div className="lx-new-grid">
              {newUpdates.map((item) => (
                <article className="lx-new-item" key={item.id}>
                  <span className="lx-new-ico" aria-hidden="true">
                    {item.icon}
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>

                  {item.path && (
                    <button
                      type="button"
                      className="lx-btn lx-btn-link lx-btn-inline"
                      onClick={() => navigate(item.path)}
                    >
                      {item.cta || "Open"}
                      <Icon name="arrow" size={16} />
                    </button>
                  )}
                </article>
              ))}
            </div>

            {soonUpdates.length > 0 && (
              <div className="lx-soon">
                <h3>Coming soon</h3>

                <ul>
                  {soonUpdates.map((item) => (
                    <li key={item.id}>
                      <span aria-hidden="true">{item.icon}</span>
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.text}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* ================= FEATURES ================= */}
        <section className="lx-sec" id="features" aria-label="Features">
          <div className="lx-wrap">
            <div className="lx-bento">
              {FEATURES.map((f, i) => (
                <article
                  key={f.title}
                  className={`lx-tile ${i === 0 ? "lx-tile-tall" : ""}`}
                >
                  <span className="lx-tile-ico">
                    <Icon name={f.icon} size={22} />
                  </span>
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
                  <FeatureViz kind={f.viz} />
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================= ATS VISION ================= */}
        <AtsVision onBuild={handleBuildResume} />

        {/* ================= TRUTH ================= */}
        <TruthSection onBuild={handleBuildResume} />

        {/* ================= BUILT FOR JOB SEEKERS ================= */}
        <section className="lx-sec">
          <div className="lx-wrap">
            <div className="lx-head">
              <h2 className="lx-h2">Built for Job Seekers</h2>
              <p className="lx-sub">
                Our ATS checker helps you improve your resume with an
                AI-powered, role-specific analysis.
              </p>
            </div>

            <div className="lx-stats">
              {STATS.map((s) => (
                <div className="lx-stat" key={s.title}>
                  <Icon name={s.icon} size={24} className="lx-stat-ico" />
                  <b>{s.value}</b>
                  <strong>{s.title}</strong>
                  <p>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================= HOW IT WORKS ================= */}
        <HowItWorks />

        {/* ================= WHY PROFESSIONALS TRUST US ================= */}
        <section className="lx-sec">
          <div className="lx-wrap">
            <div className="lx-head">
              <h2 className="lx-h2">Why Professionals Trust Us</h2>
              <p className="lx-sub">
                We're committed to providing the most reliable, secure, and
                effective resume analysis tool available.
              </p>
            </div>

            <div className="lx-trust">
              {TRUST.map((t) => (
                <div className="lx-trust-item" key={t.title}>
                  <span className="lx-trust-ico">
                    <Icon name={t.icon} size={22} />
                  </span>
                  <div>
                    <strong>{t.title}</strong>
                    <p>{t.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================= LIST OF THE CHECKS ================= */}
        <section className="lx-sec">
          <div className="lx-wrap">
            <div className="lx-head">
              <h2 className="lx-h2">List of the checks you'll receive:</h2>
            </div>

            <div className="lx-checks">
              {CHECK_GROUPS.map((g) => (
                <div className="lx-check-col" key={g.title}>
                  <h3>
                    <span className="lx-check-ico">
                      {g.letter ? g.letter : <Icon name={g.icon} size={18} />}
                    </span>
                    {g.title}
                  </h3>
                  <ul>
                    {g.items.map((item) => (
                      <li key={item}>
                        <Icon name="checkc" size={16} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="lx-check-extra">
                {CHECK_EXTRA.map((item) => (
                  <div className="lx-check-xitem" key={item}>
                    <Icon name="checkc" size={18} />
                    <strong>{item}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================= TIPS ================= */}
        <section className="lx-sec" id="tips">
          <div className="lx-wrap">
            <div className="lx-head">
              <h2 className="lx-h2">Resume tips that help you pass the ATS</h2>
              <p className="lx-sub">
                Small changes make a big difference. Follow these before you
                upload your resume.
              </p>
            </div>

            <div className="lx-tips">
              {TIPS.map((tip) => (
                <div className="lx-tip" key={tip.title}>
                  <h3>{tip.title}</h3>
                  <p>{tip.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================= WHY CHOOSE OUR ATS CHECKER ================= */}
        <section className="lx-sec">
          <div className="lx-wrap lx-narrow">
            <div className="lx-head">
              <h2 className="lx-h2">Why Choose Our ATS Checker?</h2>
              <p className="lx-sub">
                Compare our comprehensive tool with other resume checkers in
                the market.
              </p>
            </div>

            <div className="lx-table-wrap">
              <table className="lx-table">
                <thead>
                  <tr>
                    <th scope="col">Features</th>
                    <th scope="col" className="lx-ours">
                      Our ATS Checker
                    </th>
                    <th scope="col">Other Tools</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE.map((row) => (
                    <tr key={row.label}>
                      <td>
                        {row.label}
                        {row.soon && <span className="lx-soon-tag">Soon</span>}
                      </td>
                      <td className="lx-ours">
                        <Mark ok />
                      </td>
                      <td>
                        <Mark ok={row.others} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lx-table-foot">
              <p>
                Get 3 free analyses every day - no hidden costs, no
                subscriptions!
              </p>
              <button
                type="button"
                className="lx-btn lx-btn-primary"
                onClick={handleCheckResumeClick}
              >
                Try It Now
              </button>
            </div>
          </div>
        </section>

        {/* ================= USER FEEDBACK ================= */}
        {FEEDBACK.length > 0 && (
          <section className="lx-sec">
            <div className="lx-wrap">
              <div className="lx-head">
                <h2 className="lx-h2">What our users say</h2>
                <p className="lx-sub">
                  Real feedback from people who tried the checker.
                </p>
              </div>

              <div className="lx-feedback">
                {FEEDBACK.map((f) => (
                  <div className="lx-fb" key={f.name}>
                    <p>"{f.text}"</p>
                    <div className="lx-fb-who">
                      <span className="lx-avatar">
                        {f.name.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <strong>{f.name}</strong>
                        <small>{f.role}</small>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ================= READY TO LAND YOUR DREAM JOB ================= */}
        <section className="lx-sec">
          <div className="lx-wrap">
            <div className="lx-cta2">
              <h2>Ready to Land Your Dream Job?</h2>
              <p>
                Check your resume against the role you want and get clear fixes
                before you apply.
              </p>
              <button
                type="button"
                className="lx-btn lx-btn-primary lx-btn-lg"
                onClick={handleCheckResumeClick}
              >
                Start Free Analysis Now
                <Icon name="arrow" size={18} />
              </button>

              <ul className="lx-cta2-points">
                <li>
                  <Icon name="tick" size={16} />3 free analyses every day
                </li>
                <li>
                  <Icon name="tick" size={16} />
                  Role-specific report
                </li>
                <li>
                  <Icon name="tick" size={16} />
                  AI follow-up chat
                </li>
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* ================= FOOTER ================= */}
      <footer className="lx-footer">
        <div className="lx-wrap">
          <div className="lx-credits">
            <p>
              <strong>Developed by</strong> <span>Shravan Lilare</span>
            </p>

            <p>
              <strong>Contributors</strong> <span>Parth Masram</span>
              {"  ·  "}
              <span>Sumit Mende</span>
            </p>
          </div>

          <p className="lx-copy">
            © 2026 ATS-RESUME-CHECKER Redressal Portal. All rights reserved.
          </p>
        </div>
      </footer>

      {/* ================= LOGO PREVIEW ================= */}
      <AnimatePresence>
        {logoOpen && (
          <motion.div
            className="pf-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setLogoOpen(false)}
          >
            <motion.div
              className="pf-lightbox-box"
              initial={{ scale: 0.85, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.85, y: 20 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="pf-lightbox-close"
                onClick={() => setLogoOpen(false)}
                aria-label="Close"
              >
                <Icon name="close" size={20} />
              </button>

              <img
                className="pf-lightbox-img"
                src={logo}
                alt="ATS Resume Checker logo"
              />

              <h3>ATS Resume Checker</h3>
              <p>Know if your resume passes the ATS before you hit apply.</p>

              <button
                type="button"
                className="pf-lightbox-home"
                onClick={() => {
                  setLogoOpen(false);
                  handleCheckResumeClick();
                }}
              >
                Check my resume →
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= PROFILE PHOTO ZOOM PREVIEW ================= */}
      <AnimatePresence>
        {photoOpen && photo && (
          <motion.div
            className="pf-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setPhotoOpen(false)}
            style={{ cursor: "zoom-out" }}
          >
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.7, opacity: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                maxWidth: "90vw",
                maxHeight: "90vh",
              }}
            >
              <button
                type="button"
                className="pf-lightbox-close"
                onClick={() => setPhotoOpen(false)}
                aria-label="Close profile photo"
                style={{
                  position: "absolute",
                  top: "-16px",
                  right: "-16px",
                  zIndex: 5,
                }}
              >
                <Icon name="close" size={20} />
              </button>

              <img
                src={photo}
                alt={`${user?.name || "User"} profile photo`}
                style={{
                  display: "block",
                  width: "auto",
                  height: "auto",
                  maxWidth: "85vw",
                  maxHeight: "85vh",
                  objectFit: "contain",
                  borderRadius: "12px",
                  boxShadow: "0 15px 60px rgba(0,0,0,0.45)",
                  cursor: "default",
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= VISITOR MODAL ================= */}
      {showVisitorModal && (
        <NameEmailModal
          onSubmit={handleVisitorSubmit}
          onClose={() => setShowVisitorModal(false)}
        />
      )}
    </div>
  );
}

export default LandingPage;