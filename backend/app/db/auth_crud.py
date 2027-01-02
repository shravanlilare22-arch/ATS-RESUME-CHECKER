import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from app.db.database import otp_collection, sessions_collection


# ======================================================
# SETTINGS
# ======================================================

OTP_TTL_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_SECONDS = 60
OTP_MAX_SENDS_PER_HOUR = 5

SESSION_DAYS = 30
MAX_SESSIONS_PER_USER = 5


class AuthError(Exception):
    """Login/OTP ke errors jo user ko seedha dikhte hain."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


# ======================================================
# HELPERS
# ======================================================

def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(value):
    """MongoDB ka naive datetime UTC aware banata hai."""
    if isinstance(value, datetime) and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value


def hash_value(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


# ======================================================
# OTP (MongoDB me, taaki server restart par bhi na jaye)
# ======================================================

def check_otp_rate_limit(email: str) -> None:
    """Resend cooldown (60 sec) aur ghante me max 5 OTP."""
    record = otp_collection.find_one({"email": email})

    if not record:
        return

    now = _now()

    last_sent = _aware(record.get("last_sent_at"))

    if last_sent:
        elapsed = (now - last_sent).total_seconds()

        if elapsed < OTP_RESEND_SECONDS:
            wait = int(OTP_RESEND_SECONDS - elapsed) + 1
            raise AuthError(
                f"Please wait {wait} seconds before requesting another OTP.",
                429,
            )

    window_start = _aware(record.get("window_start"))

    if (
        window_start
        and now - window_start < timedelta(hours=1)
        and int(record.get("sends_in_window", 0)) >= OTP_MAX_SENDS_PER_HOUR
    ):
        raise AuthError(
            "Too many OTP requests. Please try again after some time.",
            429,
        )


def store_otp(email: str, name: str, otp: str) -> None:
    """OTP ka hash save karta hai (asli OTP kabhi save nahi hota)."""
    now = _now()
    record = otp_collection.find_one({"email": email}) or {}

    window_start = _aware(record.get("window_start"))

    if window_start and now - window_start < timedelta(hours=1):
        sends = int(record.get("sends_in_window", 0)) + 1
    else:
        window_start = now
        sends = 1

    otp_expires_at = now + timedelta(minutes=OTP_TTL_MINUTES)

    # Document tab tak rakho jab tak hourly counter aur OTP dono ki zarurat hai
    delete_at = max(
        window_start + timedelta(hours=1),
        otp_expires_at + timedelta(minutes=1),
    )

    otp_collection.update_one(
        {"email": email},
        {
            "$set": {
                "email": email,
                "name": name,
                "otp_hash": hash_value(otp),
                "otp_expires_at": otp_expires_at,
                "attempts": 0,
                "last_sent_at": now,
                "window_start": window_start,
                "sends_in_window": sends,
                "delete_at": delete_at,
            }
        },
        upsert=True,
    )


def _clear_otp(email: str) -> None:
    """Sirf OTP hatata hai, rate-limit ka counter rehne deta hai."""
    otp_collection.update_one(
        {"email": email},
        {"$unset": {"otp_hash": "", "otp_expires_at": "", "attempts": ""}},
    )


def verify_otp_code(email: str, entered_otp: str) -> str:
    """OTP sahi ho to user ka naam return karta hai, warna AuthError."""
    record = otp_collection.find_one({"email": email})

    if not record or not record.get("otp_hash"):
        raise AuthError("OTP not found. Request a new OTP.", 400)

    now = _now()
    expires_at = _aware(record.get("otp_expires_at"))

    if not expires_at or now >= expires_at:
        _clear_otp(email)
        raise AuthError("OTP expired. Request a new OTP.", 400)

    if int(record.get("attempts", 0)) >= OTP_MAX_ATTEMPTS:
        _clear_otp(email)
        raise AuthError("Too many attempts. Request a new OTP.", 429)

    if not secrets.compare_digest(hash_value(entered_otp), record["otp_hash"]):
        otp_collection.update_one({"email": email}, {"$inc": {"attempts": 1}})
        raise AuthError("Incorrect OTP.", 400)

    _clear_otp(email)

    return record.get("name", "")


# ======================================================
# SESSIONS (login tokens)
# ======================================================

def create_session(email: str, name: str) -> str:
    """Naya login token banata hai. Database me sirf uska hash jata hai."""
    token = secrets.token_urlsafe(32)
    now = _now()

    sessions_collection.insert_one(
        {
            "token_hash": hash_value(token),
            "email": email,
            "name": name.strip(),
            "created_at": now,
            "expires_at": now + timedelta(days=SESSION_DAYS),
        }
    )

    _trim_sessions(email)

    return token


def _trim_sessions(email: str) -> None:
    """Ek user ke sirf latest MAX_SESSIONS_PER_USER sessions rakho."""
    old_ids = [
        doc["_id"]
        for doc in sessions_collection.find({"email": email}, {"_id": 1})
        .sort("created_at", -1)
        .skip(MAX_SESSIONS_PER_USER)
    ]

    if old_ids:
        sessions_collection.delete_many({"_id": {"$in": old_ids}})


def get_valid_session(token: str):
    """Token valid ho to session return karta hai, warna None."""
    return sessions_collection.find_one(
        {
            "token_hash": hash_value(token),
            "expires_at": {"$gt": _now()},
        }
    )


def revoke_session(token: str) -> bool:
    """Logout: is token ko hamesha ke liye hata do."""
    result = sessions_collection.delete_one({"token_hash": hash_value(token)})
    return result.deleted_count == 1