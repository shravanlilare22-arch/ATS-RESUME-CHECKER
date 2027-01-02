import os

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.db.auth_crud import get_valid_session

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
):
    """
    Bearer token validate karta hai aur authenticated user return karta hai.
    """

    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Please verify your email and log in first.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials

    session = get_valid_session(token)

    if not session:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid or expired. Please verify your email again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    email = session.get("email", "").strip().lower()

    if not email:
        raise HTTPException(
            status_code=401,
            detail="The authenticated session has no valid email.",
        )

    return {
        "email": email,
        "name": session.get("name", ""),
        "token": token,
    }


def _admin_emails() -> set:
    raw = os.getenv("ADMIN_EMAILS", "")
    return {item.strip().lower() for item in raw.split(",") if item.strip()}


def get_admin_user(current_user: dict = Depends(get_current_user)):
    """Sirf .env ke ADMIN_EMAILS wale users ke liye."""
    if current_user["email"] not in _admin_emails():
        raise HTTPException(
            status_code=403,
            detail="Admin access required.",
        )

    return current_user