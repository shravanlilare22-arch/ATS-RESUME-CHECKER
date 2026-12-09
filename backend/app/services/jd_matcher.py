import json
import re

from app.services.ai_analyzer import generate_ai_response
from app.services.scorer import calculate_match_score


class JDMatchError(Exception):
    """User ko seedha dikhne wale errors ke liye."""


def _clean_json(raw_text: str) -> str:
    raw_text = raw_text.strip()

    if raw_text.startswith("```"):
        raw_text = raw_text.strip("`")
        raw_text = raw_text.replace("json", "", 1).strip()

    return raw_text


def extract_jd_keywords(jd_text: str) -> list:
    """Gemini se JD ke important keywords (aliases aur groups ke saath) nikalta hai."""

    prompt = f"""
You are an expert ATS keyword extractor.

Read this job description and extract the 12 to 25 most important keywords that an ATS would screen for: technical skills, tools, technologies, frameworks, databases, platforms, certifications and key domain terms.

Do NOT include: the job title itself, company names, generic degree names (like "computer science", "bachelor's degree"), soft skills (like communication), or generic words (team, good, work).

Job description:
---
{jd_text}
---

Return ONLY raw JSON in exactly this structure (no markdown, no extra text):

{{
  "keywords": [
    {{"name": "javascript", "aliases": ["js", "es6"], "group": null}},
    {{"name": "mongodb", "aliases": ["mongo"], "group": "database"}},
    {{"name": "mysql", "aliases": [], "group": "database"}}
  ]
}}

Rules:
- Keep names, aliases and groups lowercase. No duplicates. English only.
- aliases: common spellings and variants a resume may use (e.g. "html5", "restful api", "node js", "ci cd"). Can be an empty list.
- group: if the job description lists ALTERNATIVES where any one is enough (e.g. "MongoDB, MySQL or PostgreSQL" or "AWS, Azure or GCP"), give all of them the same short group name. Otherwise group must be null.
"""

    response = generate_ai_response(prompt, json_mode=True)

    try:
        data = json.loads(_clean_json(response.text))
    except json.JSONDecodeError as exc:
        raise ValueError("AI response could not be parsed") from exc

    cleaned = []
    seen = set()

    for item in data.get("keywords", []):
        if isinstance(item, str):
            name, aliases, group = item, [], None
        elif isinstance(item, dict):
            name = item.get("name", "")
            aliases = item.get("aliases", []) or []
            group = item.get("group")
        else:
            continue

        name = str(name).strip().lower()

        if not name or name in seen:
            continue

        seen.add(name)

        group = str(group).strip().lower() if group else None

        cleaned.append(
            {
                "name": name,
                "aliases": [
                    str(a).strip().lower() for a in aliases if str(a).strip()
                ],
                "group": group or None,
            }
        )

    return cleaned


def _contains(text_lower: str, term: str) -> bool:
    """Pure word match. html5, css3, python3 jaise version wale terms bhi match hote hain."""
    pattern = r"(?<![a-z0-9])" + re.escape(term) + r"[0-9]*(?![a-z0-9])"
    return re.search(pattern, text_lower) is not None


def match_resume_to_jd(resume_text: str, jd_text: str) -> dict:
    keywords = extract_jd_keywords(jd_text)

    if not keywords:
        raise JDMatchError(
            "We couldn't find skills in this job description. "
            "Please paste the full job description."
        )

    resume_lower = resume_text.lower()

    # Same group wale keywords ek requirement maane jaate hain
    units = {}
    order = []

    for item in keywords:
        key = item["group"] or item["name"]

        if key not in units:
            units[key] = []
            order.append(key)

        units[key].append(item)

    matched = []
    missing = []
    found_units = []

    for key in order:
        hit = None

        for member in units[key]:
            terms = [member["name"]] + member["aliases"]

            if any(_contains(resume_lower, term) for term in terms):
                hit = member
                break

        if hit:
            matched.append(hit["name"])
            found_units.append(key)
        else:
            missing.extend(member["name"] for member in units[key])

    score_data = calculate_match_score(found_units, order)

    return {
        "match_score": score_data["match_score"],
        "matched_keywords": matched,
        "missing_keywords": missing,
        "total_keywords": len(order),
    }