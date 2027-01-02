from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_admin_user
from app.db.user_crud import count_users, get_admin_stats, list_users

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/stats")
def admin_stats(
    days: int = Query(30, ge=7, le=180),
    admin: dict = Depends(get_admin_user),
):
    try:
        return get_admin_stats(days)
    except Exception as exc:
        print("Admin stats error:", str(exc))
        raise HTTPException(
            status_code=500,
            detail="Could not load the stats.",
        ) from exc


@router.get("/users")
def admin_users(
    limit: int = Query(100, ge=1, le=500),
    skip: int = Query(0, ge=0),
    admin: dict = Depends(get_admin_user),
):
    try:
        return {
            "total": count_users(),
            "items": list_users(limit, skip),
        }
    except Exception as exc:
        print("Admin users error:", str(exc))
        raise HTTPException(
            status_code=500,
            detail="Could not load the users.",
        ) from exc