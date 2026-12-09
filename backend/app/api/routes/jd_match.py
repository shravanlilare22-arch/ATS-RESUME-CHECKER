from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.deps import get_current_user
from app.api.routes.score import friendly_ai_error
from app.services.jd_matcher import JDMatchError, match_resume_to_jd

router = APIRouter()

MAX_RESUME_CHARS = 30000
MAX_JD_CHARS = 8000
MIN_JD_CHARS = 50


class JDMatchRequest(BaseModel):
    resume_text: str
    job_description: str


@router.post("/match-jd")
def match_jd(
    request: JDMatchRequest,
    current_user: dict = Depends(get_current_user),
):
    resume_text = request.resume_text.strip()
    job_description = request.job_description.strip()

    if not resume_text:
        raise HTTPException(
            status_code=400,
            detail="Please analyze your resume first.",
        )

    if len(resume_text) > MAX_RESUME_CHARS:
        raise HTTPException(
            status_code=400,
            detail="Resume text is too long.",
        )

    if len(job_description) < MIN_JD_CHARS:
        raise HTTPException(
            status_code=400,
            detail="Please paste the full job description (at least a few lines).",
        )

    if len(job_description) > MAX_JD_CHARS:
        raise HTTPException(
            status_code=400,
            detail="Job description is too long. Please keep it under 8000 characters.",
        )

    try:
        return match_resume_to_jd(resume_text, job_description)

    except JDMatchError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    except Exception as exc:
        print("JD match error:", str(exc))
        raise HTTPException(
            status_code=502,
            detail=friendly_ai_error(exc),
        ) from exc