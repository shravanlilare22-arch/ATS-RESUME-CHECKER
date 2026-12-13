from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_current_user
from app.db.crud import delete_analysis, get_analysis, get_history

router = APIRouter()


def _require_email(current_user: dict) -> str:
    email = current_user.get("email", "").strip().lower()

    if not email:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid. Please verify your email again.",
        )

    return email


@router.get("/history")
def history(
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
):
    email = _require_email(current_user)
    return get_history(email, limit)


@router.get("/history/{analysis_id}")
def history_item(
    analysis_id: str,
    current_user: dict = Depends(get_current_user),
):
    email = _require_email(current_user)
    doc = get_analysis(analysis_id, email)

    if not doc:
        raise HTTPException(status_code=404, detail="Analysis not found")

    return doc


@router.delete("/history/{analysis_id}")
def history_delete(
    analysis_id: str,
    current_user: dict = Depends(get_current_user),
):
    email = _require_email(current_user)

    if not delete_analysis(analysis_id, email):
        raise HTTPException(status_code=404, detail="Analysis not found")

    return {"message": "Deleted", "id": analysis_id}