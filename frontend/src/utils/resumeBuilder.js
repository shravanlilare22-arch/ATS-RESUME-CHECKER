import { validateEmail } from "./validation";

// ================= CONSTANTS =================
export const SKILL_GROUPS = [
  { key: "languages", label: "Languages" },
  { key: "frameworks", label: "Frameworks & Libraries" },
  { key: "databases", label: "Databases" },
  { key: "tools", label: "Tools & Technologies" },
];

export const SECTION_TITLES = {
  summary: "Summary",
  experience: "Experience",
  projects: "Projects",
  skills: "Skills",
  education: "Education",
  certifications: "Certifications",
  achievements: "Achievements",
};

// ================= TEXT HELPERS =================
// jsPDF ke default font me emoji / special symbols nahi chalte, isliye saaf karte hain
const tidy = (value) =>
  String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2022\u25CF\u25AA]/g, "-")
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "")
    .replace(/\s+/g, " ")
    .trim();

// Har line = ek bullet point
const toLines = (text) =>
  String(text ?? "")
    .split(/\r?\n/)
    .map((line) => tidy(line).replace(/^[-*]+\s*/, ""))
    .filter(Boolean);

// "Python, Java; SQL" -> ["Python", "Java", "SQL"] (duplicates hata deta hai)
const splitList = (text) => {
  const seen = new Set();
  const out = [];

  String(text ?? "")
    .split(/[,;\n]/)
    .forEach((part) => {
      const item = tidy(part);
      const key = item.toLowerCase();

      if (item && !seen.has(key)) {
        seen.add(key);
        out.push(item);
      }
    });

  return out;
};

const stripUrl = (url) =>
  tidy(url)
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(/\/$/, "");

const joinRange = (start, end) => {
  const a = tidy(start);
  const b = tidy(end);

  if (a && b) return `${a} - ${b}`;
  return a || b;
};

const toSlug = (text) =>
  tidy(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "resume";

// ================= MODEL (preview aur PDF dono yahi use karte hain) =================
export function buildResumeModel(data) {
  const p = data?.personal || {};

  const contact = [
    p.city,
    p.phone,
    p.email,
    stripUrl(p.linkedin),
    stripUrl(p.github),
    stripUrl(p.portfolio),
  ]
    .map(tidy)
    .filter(Boolean);

  const education = (data?.education || [])
    .map((item) => {
      const degree = tidy(item.degree);
      const college = tidy(item.college);
      const score = tidy(item.score);

      return {
        title: degree || college,
        detail: [degree ? college : "", score].filter(Boolean).join(" | "),
        right: joinRange(item.startYear, item.endYear),
        bullets: [],
      };
    })
    .filter((item) => item.title);

  const experience = (data?.experience || [])
    .map((item) => {
      const role = tidy(item.role);
      const company = tidy(item.company);

      return {
        title: role || company,
        detail: role ? company : "",
        right: joinRange(item.startDate, item.endDate),
        bullets: toLines(item.bullets),
      };
    })
    .filter((item) => item.title);

  const projects = (data?.projects || [])
    .map((item) => {
      const stack = tidy(item.techStack);

      return {
        title: tidy(item.title),
        detail: stack ? `Tech Stack: ${stack}` : "",
        right: stripUrl(item.link),
        bullets: toLines(item.bullets),
      };
    })
    .filter((item) => item.title);

  const certifications = (data?.certifications || [])
    .map((item) => {
      const name = tidy(item.name);
      const issuer = tidy(item.issuer);
      const year = tidy(item.year);

      if (!name) return "";

      return (
        [name, issuer].filter(Boolean).join(" - ") +
        (year ? ` (${year})` : "")
      );
    })
    .filter(Boolean);

  const skills = SKILL_GROUPS.map((group) => ({
    label: group.label,
    items: splitList(data?.skills?.[group.key]),
  })).filter((group) => group.items.length > 0);

  const hasExperience = experience.length > 0;

  // Experience hai to wo upar, fresher ke liye Education upar
  const order = hasExperience
    ? [
        "summary",
        "experience",
        "projects",
        "skills",
        "education",
        "certifications",
        "achievements",
      ]
    : [
        "summary",
        "education",
        "skills",
        "projects",
        "certifications",
        "achievements",
      ];

  return {
    name: tidy(p.fullName),
    contact,
    summary: tidy(data?.summary),
    education,
    experience,
    projects,
    skills,
    certifications,
    achievements: toLines(data?.achievements),
    order,
  };
}

export const hasSection = (model, key) =>
  key === "summary"
    ? Boolean(model.summary)
    : Array.isArray(model[key]) && model[key].length > 0;

// ================= VALIDATION =================
export function validateResume(data) {
  const errors = [];
  const warnings = [];

  const model = buildResumeModel(data);

  if (!model.name) errors.push("Enter your full name.");

  if (!validateEmail(String(data?.personal?.email ?? ""))) {
    errors.push("Enter a valid email address.");
  }

  const digits = String(data?.personal?.phone ?? "").replace(/\D/g, "");
  if (digits.length < 10) {
    errors.push("Enter a phone number with at least 10 digits.");
  }

  if (model.education.length === 0) {
    errors.push("Add at least one education entry.");
  }

  if (model.skills.length === 0) {
    errors.push("Add your skills (only the ones you really know).");
  }

  // ---- Soft warnings (download rokte nahi) ----
  if (model.projects.length === 0 && model.experience.length === 0) {
    warnings.push(
      "No projects or experience added. For freshers, 1-2 projects you built yourself make the resume much stronger."
    );
  }

  model.projects.forEach((project) => {
    if (project.bullets.length === 0) {
      warnings.push(
        `Project "${project.title}" has no bullet points. Write 2-3 lines: what you built and which technologies you used.`
      );
    }
  });

  if (model.summary.length > 450) {
    warnings.push(
      "Your summary is long. Keep it to 2-3 lines (under 450 characters)."
    );
  }

  const skillCount = model.skills.reduce(
    (total, group) => total + group.items.length,
    0
  );

  if (skillCount > 25) {
    warnings.push(
      `You listed ${skillCount} skills. Keep only the ones you can talk about in an interview.`
    );
  }

  if (!tidy(data?.personal?.linkedin) && !tidy(data?.personal?.github)) {
    warnings.push(
      "Add your LinkedIn or GitHub link. Recruiters usually check it."
    );
  }

  const allBullets = [...model.experience, ...model.projects].flatMap(
    (entry) => entry.bullets
  );

  if (allBullets.some((line) => /\d\s*%/.test(line))) {
    warnings.push(
      "Some bullet points contain a percentage. Keep it only if it is your real, measurable result."
    );
  }

  return { errors, warnings };
}

// ================= PDF =================
export async function generateResumePdf(data) {
  // jsPDF sirf button dabne par load hoti hai (page fast rehta hai)
  const { jsPDF } = await import("jspdf");

  const model = buildResumeModel(data);
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  const W = 210;
  const H = 297;
  const M = 15;
  const contentW = W - M * 2;

  const BODY = 10;
  const LINE = 4.6;

  let y = M + 4;

  doc.setTextColor(0, 0, 0);

  const ensure = (needed) => {
    if (y + needed > H - M) {
      doc.addPage();
      y = M + 2;
    }
  };

  // ---------- NAME + CONTACT ----------
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(model.name, W / 2, y, { align: "center" });
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);

  doc
    .splitTextToSize(model.contact.join(" | "), contentW)
    .forEach((line) => {
      doc.text(line, W / 2, y, { align: "center" });
      y += 4.4;
    });

  // ---------- BUILDING BLOCKS ----------
  const sectionHeading = (title) => {
    ensure(14);
    y += 3;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(title.toUpperCase(), M, y);

    y += 1.8;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.line(M, y, W - M, y);

    y += 5;
  };

  const paragraph = (text) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(BODY);

    doc.splitTextToSize(text, contentW).forEach((line) => {
      ensure(LINE);
      doc.text(line, M, y);
      y += LINE;
    });
  };

  // Left me bold title, right me date / link
  const row = (left, right) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(BODY);

    const rightW = right ? doc.getTextWidth(right) : 0;

    doc.setFont("helvetica", "bold");

    const lines = doc.splitTextToSize(
      left,
      contentW - rightW - (right ? 4 : 0)
    );

    ensure(lines.length * LINE);

    lines.forEach((line, i) => {
      doc.setFont("helvetica", "bold");
      doc.text(line, M, y);

      if (i === 0 && right) {
        doc.setFont("helvetica", "normal");
        doc.text(right, W - M, y, { align: "right" });
      }

      y += LINE;
    });
  };

  const subline = (text) => {
    if (!text) return;

    doc.setFont("helvetica", "italic");
    doc.setFontSize(BODY);

    doc.splitTextToSize(text, contentW).forEach((line) => {
      ensure(LINE);
      doc.text(line, M, y);
      y += LINE;
    });
  };

  const bullets = (items) => {
    items.forEach((item) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(BODY);

      const lines = doc.splitTextToSize(item, contentW - 5);

      ensure(lines.length * LINE);

      doc.setFillColor(0, 0, 0);
      doc.circle(M + 1.6, y - 1.2, 0.6, "F");

      lines.forEach((line) => {
        doc.text(line, M + 5, y);
        y += LINE;
      });
    });
  };

  const entries = (list) => {
    list.forEach((entry) => {
      row(entry.title, entry.right);
      subline(entry.detail);
      bullets(entry.bullets);
      y += 1.5;
    });
  };

  const skillRows = () => {
    model.skills.forEach((group) => {
      const label = `${group.label}: `;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(BODY);
      const labelW = doc.getTextWidth(label);

      doc.setFont("helvetica", "normal");
      const lines = doc.splitTextToSize(
        group.items.join(", "),
        contentW - labelW
      );

      ensure(lines.length * LINE);

      doc.setFont("helvetica", "bold");
      doc.text(label, M, y);

      doc.setFont("helvetica", "normal");
      lines.forEach((line) => {
        doc.text(line, M + labelW, y);
        y += LINE;
      });
    });
  };

  // ---------- SECTIONS ----------
  model.order
    .filter((key) => hasSection(model, key))
    .forEach((key) => {
      sectionHeading(SECTION_TITLES[key]);

      if (key === "summary") paragraph(model.summary);
      else if (key === "skills") skillRows();
      else if (key === "certifications" || key === "achievements")
        bullets(model[key]);
      else entries(model[key]);
    });

  doc.setProperties({ title: `${model.name} - Resume` });
  doc.save(`${toSlug(model.name)}-Resume.pdf`);

  return { pages: doc.getNumberOfPages() };
}