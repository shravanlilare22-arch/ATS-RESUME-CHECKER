import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import logo from "../assets/logo.png";
import ThemeToggle from "../components/ThemeToggle";
import IntroSplash from "../components/IntroSplash";
import "../profile.css";

// ================= ICONS =================
const ICONS = {
  back: <path d="M19 12H5M12 19l-7-7 7-7" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </>
  ),
  file: (
    <>
      <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M8.5 12l2.5 2.5L16 9.5" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
      <path d="M16 17l5-5-5-5M21 12H9" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 012-2h9" />
    </>
  ),
  tick: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  home: (
    <>
      <path d="M3 11l9-8 9 8" />
      <path d="M5 10v10h14V10" />
    </>
  ),
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  camera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  phone: (
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" />
  ),
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
    </>
  ),
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </>
  ),
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 13h18" />
    </>
  ),
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  arrow: <path d="M7 17L17 7M9 7h8v8" />,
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

// ================= STORAGE HELPERS =================
// visitorProfile         -> naam + email (logout pe delete hota hai, jaise pehle)
// profileDetails:<email> -> baaki details (logout ke baad bhi bachi rehti hain)

const EMPTY_EXTRAS = {
  jobTitle: "",
  phone: "",
  location: "",
  linkedin: "",
  github: "",
  website: "",
  summary: "",
  photo: "",
};

// Resume Builder ka draft yahi key use karta hai (ResumeBuilderPage.jsx me DRAFT_KEY)
const BUILDER_DRAFT_KEY = "resumeBuilderDraft";

function loadUser() {
  try {
    const saved = localStorage.getItem("visitorProfile");
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.error("Failed to load visitor profile:", error);
    return null;
  }
}

function extrasKey(email) {
  return `profileDetails:${(email || "").toLowerCase()}`;
}

function loadExtras(email) {
  if (!email) return { ...EMPTY_EXTRAS };
  try {
    const saved = localStorage.getItem(extrasKey(email));
    return saved ? { ...EMPTY_EXTRAS, ...JSON.parse(saved) } : { ...EMPTY_EXTRAS };
  } catch (error) {
    console.error("Failed to load profile details:", error);
    return { ...EMPTY_EXTRAS };
  }
}

function toDraft(user, extras) {
  return { name: user?.name || "", ...EMPTY_EXTRAS, ...extras };
}

// ================= VALIDATION HELPERS =================
function checkUrl(value, host) {
  const v = value.trim();
  if (!v) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    if (!u.hostname.includes(".")) return "Enter a valid link.";
    if (host && !(u.hostname === host || u.hostname.endsWith(`.${host}`))) {
      return `Link must be from ${host}.`;
    }
    return "";
  } catch {
    return "Enter a valid link.";
  }
}

function normalizeUrl(value) {
  const v = value.trim();
  if (!v) return "";
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

function prettyUrl(url) {
  return url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
}

function validate(d) {
  const e = {};
  const name = d.name.trim();

  if (!name) e.name = "Name is required.";
  else if (name.length < 2) e.name = "Name must be at least 2 characters.";
  else if (name.length > 60) e.name = "Name is too long (max 60).";

  if (d.jobTitle.trim().length > 80) e.jobTitle = "Max 80 characters.";

  if (d.phone.trim() && !/^\+?[0-9][0-9\s\-()]{6,17}$/.test(d.phone.trim())) {
    e.phone = "Enter a valid number, e.g. +91 98765 43210.";
  }

  if (d.location.trim().length > 80) e.location = "Max 80 characters.";

  const li = checkUrl(d.linkedin, "linkedin.com");
  if (li) e.linkedin = li;

  const gh = checkUrl(d.github, "github.com");
  if (gh) e.github = gh;

  const web = checkUrl(d.website, "");
  if (web) e.website = web;

  return e;
}

// Photo ko 256x256 square me crop + compress karta hai (storage halka rahe)
function fileToAvatar(file, size = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("image"));
      img.onload = () => {
        const s = Math.min(img.width, img.height);
        const sx = (img.width - s) / 2;
        const sy = (img.height - s) / 2;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, s, s, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const PHOTO_MAX_MB = 2;

// ================= SEGMENTED RING =================
// Photo ke chaaron taraf 7 hisse: har hissa profile ki ek cheez hai.
// Cheez bhar di to wo hissa jal jata hai.
const RING_GAP = 9;

const polar = (r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [60 + r * Math.cos(rad), 60 + r * Math.sin(rad)];
};

const arcPath = (r, from, to) => {
  const [x0, y0] = polar(r, from);
  const [x1, y1] = polar(r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

function SegmentRing({ items, photo, initial, name }) {
  const step = 360 / items.length;

  return (
    <div className="px-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {items.map((item, i) => (
          <path
            key={item.key}
            d={arcPath(54, i * step + RING_GAP / 2, (i + 1) * step - RING_GAP / 2)}
            pathLength="1"
            className={`px-seg ${item.done ? "on" : ""}`}
            style={{ animationDelay: `${i * 90}ms` }}
          >
            <title>
              {item.label}: {item.done ? "added" : "not added yet"}
            </title>
          </path>
        ))}
      </svg>

      <div className="px-avatar">
        {photo ? <img src={photo} alt={`${name} profile`} /> : initial}
      </div>
    </div>
  );
}

// ================= FORM FIELD =================
function Field({ id, label, icon, error, hint, wide, children }) {
  return (
    <div className={`px-field ${wide ? "wide" : ""}`}>
      <label className="px-label" htmlFor={id}>
        {icon && <Icon name={icon} size={15} />}
        {label}
      </label>
      {children}
      {error ? (
        <p className="px-err" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="px-hint">{hint}</p>
      ) : null}
    </div>
  );
}

function ProfilePage() {
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [copied, setCopied] = useState(false);
  const [logoOpen, setLogoOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  // Saved visitor profile + extra details
  const [user, setUser] = useState(() => loadUser());
  const [extras, setExtras] = useState(() => loadExtras(loadUser()?.email));
  const [draft, setDraft] = useState(() => {
    const u = loadUser();
    return toDraft(u, loadExtras(u?.email));
  });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);

  // Profile nahi hai to landing page pe wapas
  useEffect(() => {
    if (!user) navigate("/", { replace: true });
  }, [user, navigate]);

  // Logo preview khula ho to: Esc se band + page scroll band
  useEffect(() => {
    if (!logoOpen) return;

    const onKey = (e) => {
      if (e.key === "Escape") setLogoOpen(false);
    };

    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [logoOpen]);

  // Toast 2.5 sec baad hat jaye
  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(null), 2500);
    return () => clearTimeout(t);
  }, [status]);

  if (!user) return null;

  const fullName = user.name || "User";
  const firstName = fullName.trim().split(" ")[0];
  const displayFirst =
    firstName.charAt(0).toUpperCase() + firstName.slice(1);

  // Edit mode me card ka avatar/naam/ring live preview dikhata hai
  const source = editing ? draft : extras;
  const shownName = editing ? draft.name.trim() || fullName : fullName;
  const shownInitial = shownName.charAt(0).toUpperCase();
  const shownPhoto = source.photo;
  const shownJob = source.jobTitle.trim();

  const savedDraft = toDraft(user, extras);
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedDraft);

  const handleLogout = () => {
    // sirf visitorProfile delete hota hai, extra details email ke naam se bachi rehti hain
    localStorage.removeItem("visitorProfile");
    sessionStorage.removeItem("visitorSubmitted");
    navigate("/");
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(user.email || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.error("Copy failed:", error);
    }
  };

  // Profile ki details Resume Builder me bhar do (sirf wahi jagah jo builder me khaali hai)
  const handleUseInBuilder = () => {
    try {
      const raw = localStorage.getItem(BUILDER_DRAFT_KEY);
      const saved = raw ? JSON.parse(raw) : {};
      const personal = { ...(saved.personal || {}) };

      const fill = (key, value) => {
        if (value && !String(personal[key] || "").trim()) {
          personal[key] = value;
        }
      };

      fill("fullName", user.name);
      fill("email", user.email);
      fill("phone", extras.phone);
      fill("city", extras.location);
      fill("linkedin", extras.linkedin);
      fill("github", extras.github);
      fill("portfolio", extras.website);

      const summary = String(saved.summary || "").trim()
        ? saved.summary
        : extras.summary;

      localStorage.setItem(
        BUILDER_DRAFT_KEY,
        JSON.stringify({ ...saved, personal, summary: summary || "" })
      );
    } catch (error) {
      console.error("Could not prefill the Resume Builder:", error);
    }

    navigate("/resume-builder");
  };

  // ================= EDIT MODE =================
  const startEdit = (focusId) => {
    setDraft(toDraft(user, extras));
    setErrors({});
    setEditing(true);

    if (typeof focusId === "string") {
      setTimeout(() => document.getElementById(focusId)?.focus(), 80);
    }
  };

  const cancelEdit = () => {
    setDraft(savedDraft);
    setErrors({});
    setEditing(false);
  };

  const setField = (key) => (e) => {
    const value = e.target.value;
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  // ================= PHOTO =================
  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!PHOTO_TYPES.includes(file.type)) {
      setErrors((prev) => ({ ...prev, photo: "Use a PNG, JPG or WebP image." }));
      return;
    }
    if (file.size > PHOTO_MAX_MB * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, photo: `Image must be under ${PHOTO_MAX_MB} MB.` }));
      return;
    }

    try {
      const dataUrl = await fileToAvatar(file);
      setDraft((prev) => ({ ...prev, photo: dataUrl }));
      setErrors((prev) => ({ ...prev, photo: "" }));
    } catch (error) {
      console.error("Photo error:", error);
      setErrors((prev) => ({ ...prev, photo: "Could not read this image. Try another one." }));
    }
  };

  const removePhoto = () => {
    setDraft((prev) => ({ ...prev, photo: "" }));
    setErrors((prev) => ({ ...prev, photo: "" }));
  };

  // ================= SAVE =================
  const handleSave = (e) => {
    e.preventDefault();

    const errs = validate(draft);
    setErrors(errs);

    const firstBad = Object.keys(errs)[0];
    if (firstBad) {
      document.getElementById(`pf-${firstBad}`)?.focus();
      return;
    }

    const cleaned = {
      jobTitle: draft.jobTitle.trim(),
      phone: draft.phone.trim(),
      location: draft.location.trim(),
      linkedin: normalizeUrl(draft.linkedin),
      github: normalizeUrl(draft.github),
      website: normalizeUrl(draft.website),
      summary: draft.summary.trim(),
      photo: draft.photo,
    };
    const updatedUser = { ...user, name: draft.name.trim() };

    try {
      localStorage.setItem(extrasKey(user.email), JSON.stringify(cleaned));
      localStorage.setItem("visitorProfile", JSON.stringify(updatedUser));
    } catch (error) {
      console.error("Save failed:", error);
      setStatus({ type: "err", text: "Could not save. Try a smaller photo." });
      return;
    }

    setUser(updatedUser);
    setExtras(cleaned);
    setDraft(toDraft(updatedUser, cleaned));
    setEditing(false);
    setStatus({ type: "ok", text: "Profile updated" });
  };

  // ================= DISPLAY DATA =================
  const contacts = [
    extras.phone && {
      icon: "phone",
      label: "Mobile",
      value: extras.phone,
      href: `tel:${extras.phone.replace(/[^\d+]/g, "")}`,
    },
    extras.location && { icon: "pin", label: "Location", value: extras.location },
    extras.linkedin && {
      icon: "link",
      label: "LinkedIn",
      value: prettyUrl(extras.linkedin),
      href: extras.linkedin,
    },
    extras.github && {
      icon: "code",
      label: "GitHub",
      value: prettyUrl(extras.github),
      href: extras.github,
    },
    extras.website && {
      icon: "globe",
      label: "Website",
      value: prettyUrl(extras.website),
      href: extras.website,
    },
  ].filter(Boolean);

  // Profile strength (ring ke 7 hisse + list)
  const checklist = [
    { key: "photo", label: "Photo", done: Boolean(source.photo), focus: "pf-photo-btn" },
    { key: "jobTitle", label: "Job title", done: Boolean(source.jobTitle.trim()), focus: "pf-jobTitle" },
    { key: "phone", label: "Mobile number", done: Boolean(source.phone.trim()), focus: "pf-phone" },
    { key: "location", label: "Location", done: Boolean(source.location.trim()), focus: "pf-location" },
    { key: "linkedin", label: "LinkedIn", done: Boolean(source.linkedin.trim()), focus: "pf-linkedin" },
    { key: "github", label: "GitHub", done: Boolean(source.github.trim()), focus: "pf-github" },
    { key: "summary", label: "Summary", done: Boolean(source.summary.trim()), focus: "pf-summary" },
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const percent = Math.round((doneCount / checklist.length) * 100);

  return (
    <div className="px">
      {/* ================= TOP BAR ================= */}
      <header className="px-topbar">
        <button
          type="button"
          className="px-back"
          onClick={() => navigate("/ats-score")}
        >
          <Icon name="back" size={18} />
          ATS Checker
        </button>
        <ThemeToggle />

        {/* Logo pe click -> bada preview */}
        <button
          type="button"
          className="px-brand"
          onClick={() => setLogoOpen(true)}
          aria-label="View logo"
        >
          <img src={logo} alt="ATS Resume Checker" />
          <span>ATS Resume Checker</span>
        </button>
      </header>

      <div className="px-wrap">
        {/* ================= WELCOME ================= */}
        <div className="px-welcome">
          <h1>Welcome, {displayFirst}</h1>
          <p>Your ATS Resume Checker profile</p>
        </div>

        <div className="px-layout">
          {/* ================= ID CARD ================= */}
          <aside className="px-card">
            <SegmentRing
              items={checklist}
              photo={shownPhoto}
              initial={shownInitial}
              name={shownName}
            />

            <p className="px-ring-count">
              {doneCount} of {checklist.length} details added
            </p>

            <h2 className="px-name">{shownName}</h2>

            {shownJob && (
              <p className="px-job">
                <Icon name="briefcase" size={15} />
                {shownJob}
              </p>
            )}

            <div className="px-mail">
              <span>{user.email}</span>
              <button
                type="button"
                className="px-copy"
                onClick={handleCopy}
                aria-label="Copy email"
                title={copied ? "Copied" : "Copy email"}
              >
                <Icon name={copied ? "tick" : "copy"} size={16} />
              </button>
            </div>

            <span className="px-verified">
              <Icon name="shield" size={15} />
              Email verified
            </span>

            <div className="px-actions">
              <button
                type="button"
                className="px-btn primary"
                onClick={() => navigate("/ats-score")}
              >
                <Icon name="file" size={18} />
                Analyze My Resume
              </button>

              <button
                type="button"
                className="px-btn ghost"
                onClick={handleUseInBuilder}
                title="Fills the empty fields of the Resume Builder from this profile"
              >
                <Icon name="edit" size={18} />
                Build my resume
              </button>

              {!editing && (
                <button
                  type="button"
                  className="px-btn ghost"
                  onClick={() => startEdit()}
                >
                  <Icon name="user" size={18} />
                  Edit profile
                </button>
              )}

              <button
                type="button"
                className="px-btn danger"
                onClick={handleLogout}
              >
                <Icon name="logout" size={18} />
                Logout
              </button>
            </div>
          </aside>

          {/* ================= MAIN COLUMN ================= */}
          <div className="px-main">
            {!editing ? (
              <>
                {/* ---------- PROFILE STRENGTH ---------- */}
                <section className="px-sec">
                  <div className="px-sec-head">
                    <h3>Profile strength</h3>
                    <b>{percent}%</b>
                  </div>

                  <div
                    className="px-meter"
                    role="progressbar"
                    aria-label="Profile strength"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                  >
                    <i style={{ width: `${percent}%` }} />
                  </div>

                  <ul className="px-checks">
                    {checklist.map((item) => (
                      <li key={item.key} className={item.done ? "done" : ""}>
                        <span className="px-check-ico">
                          <Icon name={item.done ? "tick" : "plus"} size={14} />
                        </span>
                        <span className="px-check-label">{item.label}</span>

                        {item.done ? (
                          <span className="px-check-state">Added</span>
                        ) : (
                          <button
                            type="button"
                            className="px-add"
                            onClick={() => startEdit(item.focus)}
                          >
                            Add
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>

                  {percent === 100 && (
                    <p className="px-done">Your profile is complete.</p>
                  )}
                </section>

                {/* ---------- ABOUT ---------- */}
                {extras.summary && (
                  <section className="px-sec">
                    <div className="px-sec-head">
                      <h3>About</h3>
                    </div>
                    <p className="px-summary">{extras.summary}</p>
                  </section>
                )}

                {/* ---------- CONTACT & LINKS ---------- */}
                {contacts.length > 0 && (
                  <section className="px-sec">
                    <div className="px-sec-head">
                      <h3>Contact &amp; links</h3>
                    </div>

                    <ul className="px-rows">
                      {contacts.map((c) => {
                        const isTel = c.href?.startsWith("tel:");

                        const inner = (
                          <>
                            <span className="px-row-ico">
                              <Icon name={c.icon} size={18} />
                            </span>
                            <span className="px-row-body">
                              <span className="px-row-label">{c.label}</span>
                              <span className="px-row-value">{c.value}</span>
                            </span>
                            {c.href && !isTel && (
                              <span className="px-row-arrow">
                                <Icon name="arrow" size={16} />
                              </span>
                            )}
                          </>
                        );

                        return (
                          <li key={c.label}>
                            {c.href ? (
                              <a
                                className="px-row link"
                                href={c.href}
                                target={isTel ? undefined : "_blank"}
                                rel="noreferrer"
                              >
                                {inner}
                              </a>
                            ) : (
                              <div className="px-row">{inner}</div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </>
            ) : (
              /* ---------- EDIT MODE ---------- */
              <form className="px-form" onSubmit={handleSave} noValidate>
                <div className="px-sec-head">
                  <h3>Personal information</h3>
                </div>

                {/* Photo */}
                <div className="px-photo">
                  <div className="px-photo-pic">
                    {draft.photo ? (
                      <img src={draft.photo} alt="Profile preview" />
                    ) : (
                      <Icon name="camera" size={28} />
                    )}
                  </div>

                  <div className="px-photo-info">
                    <div className="px-photo-title">
                      Profile photo
                      <span className={`px-pill ${draft.photo ? "on" : ""}`}>
                        {draft.photo ? "Added" : "Not added"}
                      </span>
                    </div>

                    <p className="px-hint">
                      Professional headshot recommended (PNG, JPG or WebP, up to{" "}
                      {PHOTO_MAX_MB} MB).
                    </p>

                    <div className="px-photo-btns">
                      <button
                        type="button"
                        id="pf-photo-btn"
                        className="px-small"
                        onClick={() => fileRef.current?.click()}
                      >
                        <Icon name="upload" size={15} />
                        {draft.photo ? "Change photo" : "Upload photo"}
                      </button>

                      {draft.photo && (
                        <button
                          type="button"
                          className="px-small danger"
                          onClick={removePhoto}
                        >
                          <Icon name="trash" size={15} />
                          Remove
                        </button>
                      )}
                    </div>

                    {errors.photo && (
                      <p className="px-err" role="alert">
                        {errors.photo}
                      </p>
                    )}

                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhoto}
                      hidden
                    />
                  </div>
                </div>

                {/* Fields */}
                <div className="px-form-grid">
                  <Field id="pf-name" label="Full name" icon="user" error={errors.name}>
                    <input
                      id="pf-name"
                      className={`px-input ${errors.name ? "bad" : ""}`}
                      value={draft.name}
                      onChange={setField("name")}
                      maxLength={60}
                      autoComplete="name"
                      placeholder="Your name"
                    />
                  </Field>

                  <Field
                    id="pf-jobTitle"
                    label="Job title / target role"
                    icon="briefcase"
                    error={errors.jobTitle}
                  >
                    <input
                      id="pf-jobTitle"
                      className={`px-input ${errors.jobTitle ? "bad" : ""}`}
                      value={draft.jobTitle}
                      onChange={setField("jobTitle")}
                      maxLength={80}
                      placeholder="e.g. Web Developer"
                    />
                  </Field>

                  <Field
                    id="pf-email"
                    label="Email"
                    icon="mail"
                    hint="Verified email, so it can't be changed."
                  >
                    <div className="px-lock">
                      <input
                        id="pf-email"
                        className="px-input"
                        value={user.email || ""}
                        disabled
                        readOnly
                      />
                      <Icon name="lock" size={16} />
                    </div>
                  </Field>

                  <Field id="pf-phone" label="Mobile number" icon="phone" error={errors.phone}>
                    <input
                      id="pf-phone"
                      className={`px-input ${errors.phone ? "bad" : ""}`}
                      type="tel"
                      inputMode="tel"
                      value={draft.phone}
                      onChange={setField("phone")}
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                    />
                  </Field>

                  <Field id="pf-location" label="Location" icon="pin" error={errors.location}>
                    <input
                      id="pf-location"
                      className={`px-input ${errors.location ? "bad" : ""}`}
                      value={draft.location}
                      onChange={setField("location")}
                      maxLength={80}
                      placeholder="City, State"
                    />
                  </Field>

                  <Field
                    id="pf-website"
                    label="Portfolio / website"
                    icon="globe"
                    error={errors.website}
                  >
                    <input
                      id="pf-website"
                      className={`px-input ${errors.website ? "bad" : ""}`}
                      inputMode="url"
                      value={draft.website}
                      onChange={setField("website")}
                      placeholder="https://yourname.dev"
                    />
                  </Field>

                  <Field id="pf-linkedin" label="LinkedIn" icon="link" error={errors.linkedin}>
                    <input
                      id="pf-linkedin"
                      className={`px-input ${errors.linkedin ? "bad" : ""}`}
                      inputMode="url"
                      value={draft.linkedin}
                      onChange={setField("linkedin")}
                      placeholder="linkedin.com/in/yourname"
                    />
                  </Field>

                  <Field id="pf-github" label="GitHub" icon="code" error={errors.github}>
                    <input
                      id="pf-github"
                      className={`px-input ${errors.github ? "bad" : ""}`}
                      inputMode="url"
                      value={draft.github}
                      onChange={setField("github")}
                      placeholder="github.com/yourname"
                    />
                  </Field>

                  <Field
                    id="pf-summary"
                    label="Professional summary"
                    wide
                    hint={`${draft.summary.length}/500 characters`}
                  >
                    <textarea
                      id="pf-summary"
                      className="px-input px-textarea"
                      rows={4}
                      maxLength={500}
                      value={draft.summary}
                      onChange={setField("summary")}
                      placeholder="2-3 lines about your skills, projects and the role you want."
                    />
                  </Field>
                </div>

                <div className="px-form-actions">
                  <button type="button" className="px-reset" onClick={cancelEdit}>
                    Cancel
                  </button>
                  <button type="submit" className="px-save" disabled={!dirty}>
                    <Icon name="tick" size={18} />
                    Save changes
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* ================= TOAST ================= */}
      <AnimatePresence>
        {status && (
          <motion.div
            className={`px-toast ${status.type}`}
            role="status"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2 }}
          >
            {status.text}
          </motion.div>
        )}
      </AnimatePresence>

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
                onClick={() => navigate("/")}
              >
                <Icon name="home" size={18} />
                Go to Home
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default ProfilePage;