// ================= PDF REPORT GENERATOR =================

const PAGE = { width: 210, height: 297, margin: 16 };

const COLORS = {
  ink: [30, 27, 58],
  text: [55, 55, 75],
  muted: [120, 120, 140],
  accent: [109, 93, 230],
  green: [34, 197, 94],
  amber: [245, 158, 11],
  red: [239, 68, 68],
};

const CHIP = {
  green: { fill: [220, 247, 230], text: [22, 130, 60] },
  red: { fill: [253, 226, 226], text: [185, 40, 40] },
};

const getScoreColor = (score) => {
  if (score >= 70) return COLORS.green;
  if (score >= 40) return COLORS.amber;
  return COLORS.red;
};

const getScoreLabel = (score) => {
  if (score >= 70) return "Strong match";
  if (score >= 40) return "Moderate match";
  return "Needs work";
};

// jsPDF ke default font me emoji / special symbols nahi chalte, isliye saaf karte hain
const clean = (value) =>
  String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2192\u21D2]/g, "->")
    .replace(/[\u2022\u25CF\u25AA]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/[^\x20-\x7E]/g, "")
    .trim();

const toSlug = (text) =>
  clean(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "resume";

export async function generateAtsReport(result, jdResult = null) {
  // jsPDF sirf tab load hoti hai jab button dabta hai (page fast rehta hai)
  const { jsPDF } = await import("jspdf");

  const doc = new jsPDF({ unit: "mm", format: "a4" });

  const { width, height, margin } = PAGE;
  const contentW = width - margin * 2;

  let y = 0;

  const ensureSpace = (needed) => {
    if (y + needed > height - 18) {
      doc.addPage();
      y = margin;
    }
  };

  const heading = (title) => {
    ensureSpace(20);
    y += 5;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...COLORS.ink);
    doc.text(clean(title), margin, y);

    y += 2.5;
    doc.setDrawColor(...COLORS.accent);
    doc.setLineWidth(0.7);
    doc.line(margin, y, margin + 14, y);

    y += 6;
  };

  const paragraph = (text, { size = 10, color = COLORS.text, bold = false } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);

    const lines = doc.splitTextToSize(clean(text), contentW);
    const lineH = size * 0.5;

    lines.forEach((line) => {
      ensureSpace(lineH);
      doc.text(line, margin, y);
      y += lineH;
    });

    y += 1.5;
  };

  const bulletList = (items, dotColor) => {
    (items || []).forEach((item) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);

      const lines = doc.splitTextToSize(clean(item), contentW - 8);
      const lineH = 5;

      ensureSpace(lines.length * lineH + 2);

      doc.setFillColor(...dotColor);
      doc.circle(margin + 2, y - 1.2, 0.9, "F");

      doc.setTextColor(...COLORS.text);

      lines.forEach((line) => {
        doc.text(line, margin + 6, y);
        y += lineH;
      });

      y += 1.5;
    });
  };

  const chips = (items, style) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);

    const h = 6.5;
    const gap = 2;
    let x = margin;

    ensureSpace(h + 4);

    (items || []).forEach((item) => {
      const label = clean(item);
      if (!label) return;

      const w = doc.getTextWidth(label) + 6;

      if (x + w > margin + contentW) {
        x = margin;
        y += h + gap;
        ensureSpace(h + 4);
      }

      doc.setFillColor(...style.fill);
      doc.roundedRect(x, y - 4.6, w, h, 3, 3, "F");

      doc.setTextColor(...style.text);
      doc.text(label, x + 3, y);

      x += w + gap;
    });

    y += h + 3;
  };

  // ---------- HEADER BAND ----------
  doc.setFillColor(...COLORS.ink);
  doc.rect(0, 0, width, 32, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text("ATS Resume Report", margin, 15);

  const today = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(200, 196, 235);
  doc.text(
    `Target role: ${clean(result.target_role)}   |   ${today}`,
    margin,
    24
  );

  y = 42;

  // ---------- SCORE BOX ----------
  const score = Math.round(Number(result.ats_score) || 0);
  const scoreColor = getScoreColor(score);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);

  const verdictLines = doc.splitTextToSize(
    clean(result.overall_verdict || ""),
    contentW - 56
  );

  const boxH = Math.max(34, 16 + verdictLines.length * 5);

  doc.setFillColor(246, 246, 252);
  doc.roundedRect(margin, y, contentW, boxH, 3, 3, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(32);
  doc.setTextColor(...scoreColor);
  doc.text(String(score), margin + 8, y + 17);

  const numW = doc.getTextWidth(String(score));

  doc.setFontSize(11);
  doc.setTextColor(...COLORS.muted);
  doc.text("/100", margin + 8 + numW + 1, y + 17);

  doc.setFontSize(10);
  doc.setTextColor(...scoreColor);
  doc.text(getScoreLabel(score), margin + 8, y + 26);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.text);

  verdictLines.forEach((line, i) => {
    doc.text(line, margin + 48, y + 9 + i * 5);
  });

  y += boxH + 7;

  paragraph(
    `${result.strengths?.length ?? 0} strengths   |   ${
      result.weaknesses?.length ?? 0
    } weaknesses   |   ${result.missing_skills?.length ?? 0} missing skills`,
    { size: 9, color: COLORS.muted }
  );

  // ---------- CATEGORY SCORES ----------
  if (result.category_scores?.length) {
    heading("Score by category");

    result.category_scores.forEach((cat) => {
      const s = Math.round(Number(cat.score) || 0);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);

      const reasonLines = doc.splitTextToSize(clean(cat.reason || ""), contentW);

      ensureSpace(14 + reasonLines.length * 4.6);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...COLORS.ink);
      doc.text(clean(cat.category), margin, y);

      doc.setTextColor(...getScoreColor(s));
      doc.text(`${s}%`, margin + contentW, y, { align: "right" });

      y += 3;

      doc.setFillColor(235, 235, 242);
      doc.roundedRect(margin, y, contentW, 2.6, 1.3, 1.3, "F");

      if (s > 0) {
        doc.setFillColor(...getScoreColor(s));
        doc.roundedRect(
          margin,
          y,
          Math.max(2.6, (contentW * Math.min(s, 100)) / 100),
          2.6,
          1.3,
          1.3,
          "F"
        );
      }

      y += 7;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.muted);

      reasonLines.forEach((line) => {
        doc.text(line, margin, y);
        y += 4.6;
      });

      y += 3;
    });
  }

  // ---------- STRENGTHS / WEAKNESSES ----------
  heading("Strengths");
  if (result.strengths?.length) {
    bulletList(result.strengths, COLORS.green);
  } else {
    paragraph("No strengths listed.", { color: COLORS.muted });
  }

  heading("Weaknesses");
  if (result.weaknesses?.length) {
    bulletList(result.weaknesses, COLORS.red);
  } else {
    paragraph("No weaknesses listed.", { color: COLORS.muted });
  }

  // ---------- MISSING SKILLS ----------
  heading("Missing skills");
  if (result.missing_skills?.length) {
    chips(result.missing_skills, CHIP.red);
  } else {
    paragraph("No missing skills found.", { color: COLORS.muted });
  }

  // ---------- SUGGESTIONS ----------
  heading("Suggestions");
  if (result.suggestions?.length) {
    bulletList(result.suggestions, COLORS.accent);
  } else {
    paragraph("No suggestions listed.", { color: COLORS.muted });
  }

  // ---------- JOB DESCRIPTION MATCH (agar chalaya ho) ----------
  if (jdResult) {
    const jdScore = Math.round(Number(jdResult.match_score) || 0);

    heading("Job description match");

    paragraph(
      `Match score: ${jdScore}%  (${jdResult.matched_keywords?.length ?? 0} of ${
        jdResult.total_keywords ?? 0
      } keywords found)`,
      { bold: true, color: getScoreColor(jdScore) }
    );

    paragraph("Matched keywords", { bold: true, color: COLORS.ink });
    if (jdResult.matched_keywords?.length) {
      chips(jdResult.matched_keywords, CHIP.green);
    } else {
      paragraph("None matched.", { color: COLORS.muted });
    }

    paragraph("Missing keywords", { bold: true, color: COLORS.ink });
    if (jdResult.missing_keywords?.length) {
      chips(jdResult.missing_keywords, CHIP.red);
    } else {
      paragraph("Your resume covers every keyword.", { color: COLORS.muted });
    }
  }

  // ---------- NOTE ----------
  y += 4;
  paragraph(
    "This report is AI-generated and is a guide to improve your resume. It does not guarantee results in any specific ATS.",
    { size: 8, color: COLORS.muted }
  );

  // ---------- FOOTER (har page par) ----------
  const totalPages = doc.getNumberOfPages();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text(
      `ATS Resume Checker   |   Page ${i} of ${totalPages}`,
      width / 2,
      height - 8,
      { align: "center" }
    );
  }

  doc.save(`ATS-Report-${toSlug(result.target_role)}.pdf`);
}