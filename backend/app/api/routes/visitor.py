import os
import re
import secrets

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.db.auth_crud import (
    AuthError,
    check_otp_rate_limit,
    create_session,
    revoke_session,
    store_otp,
    verify_otp_code,
)
from app.db.user_crud import (
    delete_all_user_data,
    get_user,
    upsert_user_on_login,
)

load_dotenv()

router = APIRouter()

EMAILJS_SERVICE_ID = os.getenv("EMAILJS_SERVICE_ID")
EMAILJS_TEMPLATE_ID = os.getenv("EMAILJS_TEMPLATE_ID")
EMAILJS_PUBLIC_KEY = os.getenv("EMAILJS_PUBLIC_KEY")
EMAILJS_PRIVATE_KEY = os.getenv("EMAILJS_PRIVATE_KEY")


# Request Models
class VisitorRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: str


class SendOTPRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: str


class VerifyOTPRequest(BaseModel):
    email: str
    otp: str


# Helper Functions
def normalize_email(email: str) -> str:
    return email.strip().lower()


def validate_email(email: str) -> bool:
    email = normalize_email(email)
    pattern = r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$"
    return bool(re.fullmatch(pattern, email))


def send_emailjs_otp(name: str, email: str, otp: str):
    if not all([
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        EMAILJS_PUBLIC_KEY,
    ]):
        raise HTTPException(
            status_code=500,
            detail="EmailJS configuration is incomplete. Check backend .env.",
        )

    payload = {
        "service_id": EMAILJS_SERVICE_ID,
        "template_id": EMAILJS_TEMPLATE_ID,
        "user_id": EMAILJS_PUBLIC_KEY,
        "template_params": {
            "name": name,
            "email": email,
            "to_name": name,
            "to_email": email,
            "otp": otp,
            "passcode": otp,
            "time": "10 minutes",
        },
    }

    if EMAILJS_PRIVATE_KEY:
        payload["accessToken"] = EMAILJS_PRIVATE_KEY

    try:
        response = requests.post(
            "https://api.emailjs.com/api/v1.0/email/send",
            json=payload,
            timeout=15,
        )
        response.raise_for_status()
    except requests.RequestException:
        raise HTTPException(
            status_code=502,
            detail="OTP email failed. Check EmailJS settings and template.",
        )


# ======================================================
# SEND OTP
# POST /send-otp
# ======================================================
@router.post("/send-otp")
def send_otp(request: SendOTPRequest):
    name = request.name.strip()
    email = normalize_email(request.email)

    if not name:
        raise HTTPException(status_code=400, detail="Please enter your name.")

    if not validate_email(email):
        raise HTTPException(status_code=400, detail="Invalid email address.")

    # Resend cooldown + ghante ki limit
    try:
        check_otp_rate_limit(email)
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    otp = f"{secrets.randbelow(1000000):06d}"

    send_emailjs_otp(name, email, otp)

    try:
        store_otp(email, name, otp)
    except Exception as exc:
        print("OTP save error:", str(exc))
        raise HTTPException(
            status_code=500,
            detail="Could not save the OTP. Please try again.",
        )

    return {
        "success": True,
        "message": "OTP sent successfully. Check your email.",
    }


# ======================================================
# VERIFY OTP
# POST /verify-otp
# ======================================================
@router.post("/verify-otp")
def verify_otp(request: VerifyOTPRequest):
    email = normalize_email(request.email)
    entered_otp = request.otp.strip()

    if not validate_email(email):
        raise HTTPException(status_code=400, detail="Invalid email address.")

    if not re.fullmatch(r"\d{6}", entered_otp):
        raise HTTPException(status_code=400, detail="Enter the 6-digit OTP.")

    try:
        name = verify_otp_code(email, entered_otp)
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    try:
        access_token = create_session(email, name)
    except Exception as exc:
        print("Session create error:", str(exc))
        raise HTTPException(
            status_code=500,
            detail="Could not create login session.",
        )

    # User record (duplicate nahi banta). Fail ho to login nahi rukta.
    try:
        upsert_user_on_login(email, name)
    except Exception as exc:
        print("User save error:", str(exc))

    return {
        "verified": True,
        "message": "Email verified successfully.",
        "name": name,
        "email": email,
        "access_token": access_token,
        "token_type": "bearer",
    }


# ======================================================
# SAVE VISITOR (purane frontend ke liye)
# POST /visitor
# User ab /verify-otp me hi ban jata hai, ye sirf uski id wapas deta hai.
# ======================================================
@router.post("/visitor")
def create_visitor(request: VisitorRequest):
    name = request.name.strip()
    email = normalize_email(request.email)

    if not name:
        raise HTTPException(status_code=400, detail="Please enter your name.")

    if not validate_email(email):
        raise HTTPException(status_code=400, detail="Invalid email address.")

    try:
        user = get_user(email)
    except Exception as exc:
        print("Visitor lookup error:", str(exc))
        raise HTTPException(
            status_code=500,
            detail="Could not save visitor.",
        )

    return {
        "success": True,
        "message": "Visitor saved successfully.",
        "visitor_id": user["_id"] if user else None,
    }


# ======================================================
# LOGOUT
# POST /logout
# ======================================================
@router.post("/logout")
def logout(current_user: dict = Depends(get_current_user)):
    try:
        revoke_session(current_user["token"])
    except Exception as exc:
        print("Logout error:", str(exc))
        raise HTTPException(status_code=500, detail="Could not log out.")

    return {"success": True}


# ======================================================
# DELETE MY DATA
# DELETE /account
# ======================================================
@router.delete("/account")
def delete_account(current_user: dict = Depends(get_current_user)):
    try:
        deleted = delete_all_user_data(current_user["email"])
    except Exception as exc:
        print("Account delete error:", str(exc))
        raise HTTPException(
            status_code=500,
            detail="Could not delete your data. Please try again.",
        )

    return {"success": True, "deleted": deleted}