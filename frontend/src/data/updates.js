// Naya update dikhana ho to is list me sabse upar ek item daal do.
//
// type: "new"  -> launch ho chuka feature (bell pe laal badge aata hai)
// type: "soon" -> jald aane wala feature (badge nahi aata)
// id   : har item ka alag hona chahiye (naya id = naya badge)
// path : (optional) kisi page ka link, "Try it" button ke liye
export const UPDATES = [
  {
    id: "resume-builder",
    type: "new",
    icon: "✨",
    title: "ATS Resume Builder",
    text: "Fill in your details and download a clean, ATS-friendly resume PDF.",
    path: "/resume-builder",
    cta: "Try it",
  },
  {
    id: "jd-match",
    type: "new",
    icon: "🎯",
    title: "Job Description Match",
    text: "After your analysis, paste a job description to see matched and missing keywords.",
  },
  {
    id: "pdf-report",
    type: "new",
    icon: "📄",
    title: "PDF Report Download",
    text: "Download your full analysis as a clean PDF report.",
  },
  {
    id: "history-chart",
    type: "soon",
    icon: "📈",
    title: "Score history & progress chart",
    text: "Track how your ATS score improves over time.",
  },
  {
    id: "cover-letter",
    type: "soon",
    icon: "✉️",
    title: "Cover letter generator",
    text: "Generate a cover letter from your resume and target role.",
  },
  {
    id: "interview-questions",
    type: "soon",
    icon: "🎤",
    title: "Interview questions",
    text: "Get likely interview questions based on your resume.",
  },
  {
    id: "compare-resumes",
    type: "soon",
    icon: "⚖️",
    title: "Compare two resumes",
    text: "See your old and new resume side by side with scores.",
  },
  {
    id: "skill-roadmap",
    type: "soon",
    icon: "🗺️",
    title: "Skill roadmap",
    text: "A learning plan for the skills your resume is missing.",
  },
  {
    id: "theme-toggle",
    type: "soon",
    icon: "🌗",
    title: "Dark / light theme",
    text: "Switch between dark and light mode.",
  },
  {
    id: "mobile-app",
    type: "soon",
    icon: "📱",
    title: "Mobile app",
    text: "Install the app on your phone.",
  },
];