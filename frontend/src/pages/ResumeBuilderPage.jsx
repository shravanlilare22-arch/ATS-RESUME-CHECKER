import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  SKILL_GROUPS,
  SECTION_TITLES,
  buildResumeModel,
  hasSection,
  validateResume,
  generateResumePdf,
} from "../utils/resumeBuilder";
import ThemeToggle from "../components/ThemeToggle";
import IntroSplash from "../components/IntroSplash";
import "../App.css";

// ================= DRAFT + BLANK ITEMS =================
const DRAFT_KEY = "resumeBuilderDraft";

let idCounter = 0;
const uid = () =>
  `${Date.now().toString(36)}-${idCounter++}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;

const blankEducation = () => ({
  id: uid(),
  degree: "",
  college: "",
  startYear: "",
  endYear: "",
  score: "",
});

const blankProject = () => ({
  id: uid(),
  title: "",
  techStack: "",
  link: "",
  bullets: "",
});

const blankExperience = () => ({
  id: uid(),
  role: "",
  company: "",
  startDate: "",
  endDate: "",
  bullets: "",
});

const blankCertification = () => ({
  id: uid(),
  name: "",
  issuer: "",
  year: "",
});

const createEmptyResume = () => ({
  personal: {
    fullName: "",
    phone: "",
    email: "",
    city: "",
    linkedin: "",
    github: "",
    portfolio: "",
  },
  summary: "",
  education: [blankEducation()],
  skills: { languages: "", frameworks: "", databases: "", tools: "" },
  projects: [blankProject()],
  experience: [],
  certifications: [],
  achievements: "",
});

const loadInitialResume = () => {
  const base = createEmptyResume();

  try {
    const saved = localStorage.getItem(DRAFT_KEY);

    if (saved) {
      const parsed = JSON.parse(saved);

      return {
        ...base,
        ...parsed,
        personal: { ...base.personal, ...parsed.personal },
        skills: { ...base.skills, ...parsed.skills },
        education: Array.isArray(parsed.education)
          ? parsed.education
          : base.education,
        projects: Array.isArray(parsed.projects)
          ? parsed.projects
          : base.projects,
        experience: Array.isArray(parsed.experience) ? parsed.experience : [],
        certifications: Array.isArray(parsed.certifications)
          ? parsed.certifications
          : [],
      };
    }

    // Pehli baar: login wale profile se naam aur email bhar do
    const visitor = JSON.parse(localStorage.getItem("visitorProfile") || "null");

    if (visitor) {
      base.personal.fullName = visitor.name || "";
      base.personal.email = visitor.email || "";
    }
  } catch (error) {
    console.error("Failed to load resume draft:", error);
  }

  return base;
};

// ================= SMALL FORM COMPONENTS =================
function Field({ label, value, onChange, placeholder, hint, type = "text" }) {
  return (
    <div className="rb-field">

      <label>{label}</label>

      <input
        type={type}
        className="text-input"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />

      {hint && <small className="rb-hint">{hint}</small>}
    </div>
  );
}

function AreaField({ label, value, onChange, placeholder, hint, rows = 4 }) {
  return (
    <div className="rb-field">
      <label>{label}</label>

      <textarea
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />

      {hint && <small className="rb-hint">{hint}</small>}
    </div>
  );
}

function Card({ title, hint, children }) {
  return (
    <section className="rb-card">
      <h3>{title}</h3>
      {hint && <p className="rb-card-hint">{hint}</p>}
      {children}
    </section>
  );
}

function Entry({ onRemove, children }) {
  return (
    <div className="rb-entry">
      {onRemove && (
        <button type="button" className="rb-remove" onClick={onRemove}>
          Remove
        </button>
      )}
      {children}
    </div>
  );
}

// ================= LIVE PREVIEW =================
function ResumePreview({ model }) {
  const sections = model.order.filter((key) => hasSection(model, key));

  const isEmpty =
    !model.name && model.contact.length === 0 && sections.length === 0;

  const renderEntry = (entry, i) => (
    <div className="rb-p-entry" key={i}>
      <div className="rb-p-row">
        <b>{entry.title}</b>
        {entry.right && <span>{entry.right}</span>}
      </div>

      {entry.detail && <div className="rb-p-detail">{entry.detail}</div>}

      {entry.bullets.length > 0 && (
        <ul>
          {entry.bullets.map((line, j) => (
            <li key={j}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );

  const renderBody = (key) => {
    switch (key) {
      case "summary":
        return <p>{model.summary}</p>;

      case "skills":
        return model.skills.map((group) => (
          <p key={group.label} className="rb-p-skill">
            <b>{group.label}:</b> {group.items.join(", ")}
          </p>
        ));

      case "education":
      case "experience":
      case "projects":
        return model[key].map(renderEntry);

      case "certifications":
      case "achievements":
        return (
          <ul>
            {model[key].map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        );

      default:
        return null;
    }
  };

  return (
    <div className="rb-paper">
      {isEmpty ? (
        <p className="rb-paper-empty">
          Your resume preview will appear here as you fill the form.
        </p>
      ) : (
        <>
          <h2 className="rb-p-name">{model.name || "Your Name"}</h2>

          {model.contact.length > 0 && (
            <p className="rb-p-contact">{model.contact.join(" | ")}</p>
          )}

          {sections.map((key) => (
            <div className="rb-p-section" key={key}>
              <h4>{SECTION_TITLES[key]}</h4>
              {renderBody(key)}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

// ================= MAIN PAGE =================
function ResumeBuilderPage() {
  const navigate = useNavigate();

  const [data, setData] = useState(loadInitialResume);
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState([]);
  const [downloading, setDownloading] = useState(false);
  const [downloadInfo, setDownloadInfo] = useState("");

  // Draft browser me save hota rahe
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch (error) {
      console.error("Failed to save resume draft:", error);
    }
  }, [data]);

  const model = useMemo(() => buildResumeModel(data), [data]);
  const validation = useMemo(() => validateResume(data), [data]);

  // ---------- update helpers ----------
  const updatePersonal = (field, value) =>
    setData((prev) => ({
      ...prev,
      personal: { ...prev.personal, [field]: value },
    }));

  const updateSkills = (field, value) =>
    setData((prev) => ({
      ...prev,
      skills: { ...prev.skills, [field]: value },
    }));

  const updateTop = (field, value) =>
    setData((prev) => ({ ...prev, [field]: value }));

  const updateItem = (listKey, id, field, value) =>
    setData((prev) => ({
      ...prev,
      [listKey]: prev[listKey].map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));

  const addItem = (listKey, blankFactory) =>
    setData((prev) => ({
      ...prev,
      [listKey]: [...prev[listKey], blankFactory()],
    }));

  const removeItem = (listKey, id) =>
    setData((prev) => ({
      ...prev,
      [listKey]: prev[listKey].filter((item) => item.id !== id),
    }));

  // ---------- actions ----------
  const handleDownload = async () => {
    if (downloading) return;

    const { errors: found } = validateResume(data);

    if (found.length > 0) {
      setErrors(found);
      setDownloadInfo("");
      return;
    }

    if (!confirmed) {
      setErrors(["Please tick the declaration before downloading."]);
      return;
    }

    setErrors([]);
    setDownloadInfo("");
    setDownloading(true);

    try {
      const { pages } = await generateResumePdf(data);

      setDownloadInfo(
        pages > 1
          ? `Your resume is ${pages} pages long. For freshers, 1 page works best. Try shortening the summary or older points.`
          : "Done! Your 1-page ATS resume was downloaded."
      );
    } catch (error) {
      console.error("Resume PDF failed:", error);
      setErrors(["Could not create the PDF. Please try again."]);
    } finally {
      setDownloading(false);
    }
  };

  const handleClear = () => {
    if (!window.confirm("Clear all the details you have entered?")) return;

    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (error) {
      console.error("Failed to clear draft:", error);
    }

    setData(createEmptyResume());
    setConfirmed(false);
    setErrors([]);
    setDownloadInfo("");
  };

  return (
    <div className="page">
      <div className="rb-container">
        <IntroSplash />
        <header className="header">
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
            

            <button
              type="button"
              className="rb-score-btn"
              onClick={() => navigate("/ats-score")}
            >
              <span>Check my ATS score</span>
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
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>

          <h1>ATS Resume Builder</h1>

          <p className="subtitle">
            Fill in your details and get a clean, ATS-friendly resume.
          </p>
        </header>

        <div className="rb-honesty">
          <h3>✅ Only write the truth</h3>

          <ul>
            <li>
              Add only what you actually know and can explain in an interview.
            </li>
            <li>
              List a skill only if you have used it in a project, course or
              practice.
            </li>
            <li>
              Add a number or percentage (like "40% faster") only if you have
              the real figure.
            </li>
            <li>
              Leave out: photo, date of birth, gender, marital status, full
              address and father's name. ATS does not need them.
            </li>
          </ul>
        </div>

        <div className="rb-layout">
          {/* ============ FORM ============ */}
          <div className="rb-form-col">
            <Card title="Personal details">
              <div className="rb-grid-2">
                <Field
                  label="Full name"
                  value={data.personal.fullName}
                  onChange={(v) => updatePersonal("fullName", v)}
                  placeholder="Your full name"
                />

                <Field
                  label="Phone"
                  value={data.personal.phone}
                  onChange={(v) => updatePersonal("phone", v)}
                  placeholder="+91 98765 43210"
                />

                <Field
                  label="Email"
                  type="email"
                  value={data.personal.email}
                  onChange={(v) => updatePersonal("email", v)}
                  placeholder="name@example.com"
                  hint="Use a professional email."
                />

                <Field
                  label="City, State"
                  value={data.personal.city}
                  onChange={(v) => updatePersonal("city", v)}
                  placeholder="Nagpur, Maharashtra"
                  hint="City and state are enough. No full address."
                />

                <Field
                  label="LinkedIn"
                  value={data.personal.linkedin}
                  onChange={(v) => updatePersonal("linkedin", v)}
                  placeholder="linkedin.com/in/your-name"
                />

                <Field
                  label="GitHub"
                  value={data.personal.github}
                  onChange={(v) => updatePersonal("github", v)}
                  placeholder="github.com/your-username"
                />
              </div>

              <Field
                label="Portfolio / website (optional)"
                value={data.personal.portfolio}
                onChange={(v) => updatePersonal("portfolio", v)}
                placeholder="your-portfolio.com"
              />
            </Card>

            <Card
              title="Summary"
              hint="2-3 lines about you. Keep it true and simple. If you have no experience, write about your education and skills."
            >
              <AreaField
                label="Professional summary"
                rows={4}
                value={data.summary}
                onChange={(v) => updateTop("summary", v)}
                placeholder="Final-year BCA student with hands-on experience building web apps using React and FastAPI. Looking for a junior web developer role."
              />
            </Card>

            <Card title="Education">
              {data.education.map((item) => (
                <Entry
                  key={item.id}
                  onRemove={
                    data.education.length > 1
                      ? () => removeItem("education", item.id)
                      : null
                  }
                >
                  <div className="rb-grid-2">
                    <Field
                      label="Degree / course"
                      value={item.degree}
                      onChange={(v) => updateItem("education", item.id, "degree", v)}
                      placeholder="B.Sc. Computer Science"
                    />

                    <Field
                      label="College / university"
                      value={item.college}
                      onChange={(v) => updateItem("education", item.id, "college", v)}
                      placeholder="Your college or university"
                    />

                    <Field
                      label="Start year"
                      value={item.startYear}
                      onChange={(v) => updateItem("education", item.id, "startYear", v)}
                      placeholder="2022"
                    />

                    <Field
                      label="End year (or expected)"
                      value={item.endYear}
                      onChange={(v) => updateItem("education", item.id, "endYear", v)}
                      placeholder="2025"
                    />
                  </div>

                  <Field
                    label="CGPA / percentage"
                    value={item.score}
                    onChange={(v) => updateItem("education", item.id, "score", v)}
                    placeholder="8.2 CGPA or 78%"
                  />
                </Entry>
              ))}

              <button
                type="button"
                className="rb-add"
                onClick={() => addItem("education", blankEducation)}
              >
                + Add education
              </button>
            </Card>

            <Card
              title="Skills"
              hint="Separate with commas. Add only skills you have really used in a project, course or practice."
            >
              {SKILL_GROUPS.map((group) => (
                <Field
                  key={group.key}
                  label={group.label}
                  value={data.skills[group.key]}
                  onChange={(v) => updateSkills(group.key, v)}
                  placeholder={
                    group.key === "languages"
                      ? "Python, JavaScript, SQL"
                      : group.key === "frameworks"
                      ? "React, FastAPI"
                      : group.key === "databases"
                      ? "MongoDB, MySQL"
                      : "Git, GitHub, VS Code"
                  }
                />
              ))}
            </Card>

            <Card
              title="Projects"
              hint="Projects you built yourself. For each one, write what you built and which technologies you used."
            >
              {data.projects.map((item) => (
                <Entry
                  key={item.id}
                  onRemove={() => removeItem("projects", item.id)}
                >
                  <div className="rb-grid-2">
                    <Field
                      label="Project name"
                      value={item.title}
                      onChange={(v) => updateItem("projects", item.id, "title", v)}
                      placeholder="ATS Resume Checker"
                    />

                    <Field
                      label="Project link (optional)"
                      value={item.link}
                      onChange={(v) => updateItem("projects", item.id, "link", v)}
                      placeholder="github.com/you/project"
                    />
                  </div>

                  <Field
                    label="Tech stack"
                    value={item.techStack}
                    onChange={(v) => updateItem("projects", item.id, "techStack", v)}
                    placeholder="React, FastAPI, MongoDB"
                  />

                  <AreaField
                    label="What you did (one point per line)"
                    rows={4}
                    value={item.bullets}
                    onChange={(v) => updateItem("projects", item.id, "bullets", v)}
                    placeholder={
                      "Built a web app that scores resumes against a target role\nCreated REST APIs with FastAPI and stored data in MongoDB"
                    }
                    hint="Write only what you really did. Add numbers only if they are real."
                  />
                </Entry>
              ))}

              <button
                type="button"
                className="rb-add"
                onClick={() => addItem("projects", blankProject)}
              >
                + Add project
              </button>
            </Card>

            <Card
              title="Experience / internships (optional)"
              hint="Skip this if you have none. Freshers can leave it empty."
            >
              {data.experience.map((item) => (
                <Entry
                  key={item.id}
                  onRemove={() => removeItem("experience", item.id)}
                >
                  <div className="rb-grid-2">
                    <Field
                      label="Role"
                      value={item.role}
                      onChange={(v) => updateItem("experience", item.id, "role", v)}
                      placeholder="Web Development Intern"
                    />

                    <Field
                      label="Company"
                      value={item.company}
                      onChange={(v) => updateItem("experience", item.id, "company", v)}
                      placeholder="Company name"
                    />

                    <Field
                      label="Start date"
                      value={item.startDate}
                      onChange={(v) => updateItem("experience", item.id, "startDate", v)}
                      placeholder="Jun 2024"
                    />

                    <Field
                      label="End date"
                      value={item.endDate}
                      onChange={(v) => updateItem("experience", item.id, "endDate", v)}
                      placeholder="Aug 2024"
                    />
                  </div>

                  <AreaField
                    label="What you did (one point per line)"
                    rows={4}
                    value={item.bullets}
                    onChange={(v) => updateItem("experience", item.id, "bullets", v)}
                    placeholder="Fixed UI bugs in the company website using React"
                  />
                </Entry>
              ))}

              <button
                type="button"
                className="rb-add"
                onClick={() => addItem("experience", blankExperience)}
              >
                + Add experience
              </button>
            </Card>

            <Card title="Certifications (optional)">
              {data.certifications.map((item) => (
                <Entry
                  key={item.id}
                  onRemove={() => removeItem("certifications", item.id)}
                >
                  <div className="rb-grid-2">
                    <Field
                      label="Certificate name"
                      value={item.name}
                      onChange={(v) => updateItem("certifications", item.id, "name", v)}
                      placeholder="Python for Everybody"
                    />

                    <Field
                      label="Issued by"
                      value={item.issuer}
                      onChange={(v) => updateItem("certifications", item.id, "issuer", v)}
                      placeholder="Coursera"
                    />
                  </div>

                  <Field
                    label="Year"
                    value={item.year}
                    onChange={(v) => updateItem("certifications", item.id, "year", v)}
                    placeholder="2024"
                  />
                </Entry>
              ))}

              <button
                type="button"
                className="rb-add"
                onClick={() => addItem("certifications", blankCertification)}
              >
                + Add certification
              </button>
            </Card>

            <Card title="Achievements (optional)">
              <AreaField
                label="One achievement per line"
                rows={3}
                value={data.achievements}
                onChange={(v) => updateTop("achievements", v)}
                placeholder="Winner, college hackathon 2024"
                hint="Only real achievements you can show proof of."
              />
            </Card>

            <section className="rb-card rb-download">
              <h3>Download</h3>

              <label className="rb-declare">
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

              {errors.length > 0 && (
                <div className="error-box" role="alert">
                  {errors.map((message, i) => (
                    <p key={i} className="error">
                      {message}
                    </p>
                  ))}
                </div>
              )}

              {validation.warnings.length > 0 && (
                <div className="rb-warnings">
                  <b>Suggestions to improve</b>

                  <ul>
                    {validation.warnings.map((message, i) => (
                      <li key={i}>{message}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rb-actions">
                <button
                  type="button"
                  className="rb-download-btn"
                  disabled={!confirmed || downloading}
                  onClick={handleDownload}
                >
                  {downloading
                    ? "Preparing PDF..."
                    : "⬇ Download ATS resume (PDF)"}
                </button>

                <button
                  type="button"
                  className="rb-clear-btn"
                  onClick={handleClear}
                >
                  Clear all
                </button>
              </div>

              {!confirmed && (
                <p className="rb-note">
                  Tick the declaration above to enable the download.
                </p>
              )}

              {downloadInfo && <p className="rb-info">{downloadInfo}</p>}

              <p className="rb-note">
                Your details are saved only in this browser. On a shared
                computer, use "Clear all" when you are done.
              </p>
            </section>
          </div>

          {/* ============ LIVE PREVIEW ============ */}
          <div className="rb-preview-col">
            <h3 className="rb-preview-title">Live preview</h3>
            <ResumePreview model={model} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default ResumeBuilderPage;