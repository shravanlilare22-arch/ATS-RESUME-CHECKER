from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.db.database import analyses_collection, usage_collection, users_collection


# ======================================================
# LIMITS
# ======================================================

FREE_DAILY_LIMIT = 3
CHAT_DAILY_LIMIT = 30


# ======================================================
# HELPERS
# ======================================================

def _now() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def _to_iso(value):
    """MongoDB ka naive UTC datetime timezone ke saath ISO string banata hai
    (warna browser time 5.5 ghante galat dikhata hai)."""
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()

    return value


def _as_score(value):
    if isinstance(value, bool):
        return None

    if isinstance(value, (int, float)):
        return value

    return None


# ======================================================
# RESUME ANALYSIS FUNCTIONS
# ======================================================

def save_analysis(filename: str, result: dict, email: str) -> str:
    """
    Ek verified email ke liye analysis ki report save karta hai.

    Resume ka poora text database me save NAHI hota (privacy).
    """
    normalized_email = _normalize_email(email)

    if not normalized_email:
        raise ValueError("A verified email is required to save an analysis.")

    report = {
        key: value
        for key, value in result.items()
        if key not in ("resume_text", "usage", "analysis_id")
    }

    document = {
        "email": normalized_email,
        "filename": filename,
        "target_role": str(report.get("target_role", "")).strip(),
        "ats_score": _as_score(report.get("ats_score")),
        "result": report,
        "created_at": _now(),
    }

    inserted = analyses_collection.insert_one(document)

    # User ka analyses count (admin dashboard ke kaam aata hai)
    users_collection.update_one(
        {"email": normalized_email},
        {"$inc": {"analyses_count": 1}},
    )

    return str(inserted.inserted_id)


def get_history(email: str, limit: int = 20) -> list:
    """Ek user ki latest analyses (resume text ke bina)."""
    normalized_email = _normalize_email(email)

    if not normalized_email:
        return []

    limit = max(1, min(int(limit), 100))

    projection = {
        "filename": 1,
        "created_at": 1,
        "target_role": 1,
        "ats_score": 1,
        "result.ats_score": 1,
        "result.target_role": 1,
        "result.overall_verdict": 1,
        "result.category_scores": 1,
    }

    items = []

    cursor = (
        analyses_collection.find({"email": normalized_email}, projection)
        .sort("created_at", -1)
        .limit(limit)
    )

    for document in cursor:
        document["_id"] = str(document["_id"])
        document["created_at"] = _to_iso(document.get("created_at"))
        items.append(document)

    return items


def get_analysis(analysis_id: str, email: str):
    """Ek analysis, lekin sirf tab jab wo isi email ki ho."""
    normalized_email = _normalize_email(email)

    if not normalized_email:
        return None

    try:
        document = analyses_collection.find_one(
            {
                "_id": ObjectId(analysis_id),
                "email": normalized_email,
            }
        )
    except (InvalidId, TypeError):
        return None

    if document:
        document["_id"] = str(document["_id"])
        document["created_at"] = _to_iso(document.get("created_at"))

    return document


def delete_analysis(analysis_id: str, email: str) -> bool:
    """Analysis delete karta hai, lekin sirf tab jab wo isi email ki ho."""
    normalized_email = _normalize_email(email)

    if not normalized_email:
        return False

    try:
        result = analyses_collection.delete_one(
            {
                "_id": ObjectId(analysis_id),
                "email": normalized_email,
            }
        )
    except (InvalidId, TypeError):
        return False

    return result.deleted_count == 1


# ======================================================
# DAILY USAGE (free analyses + chat messages)
# ======================================================

def get_daily_usage(email: str, date_key: str) -> dict:
    """Get daily usage for a verified email."""
    normalized_email = _normalize_email(email)

    return usage_collection.find_one(
        {
            "email": normalized_email,
            "date": date_key,
        }
    ) or {
        "email": normalized_email,
        "date": date_key,
        "free_count": 0,
        "chat_count": 0,
    }


def _ensure_daily_usage_document(email: str, date_key: str) -> None:
    """Ensure a daily usage document exists."""
    normalized_email = _normalize_email(email)
    now = _now()

    try:
        usage_collection.update_one(
            {
                "email": normalized_email,
                "date": date_key,
            },
            {
                "$setOnInsert": {
                    "email": normalized_email,
                    "date": date_key,
                    "free_count": 0,
                    "chat_count": 0,
                    "created_at": now,
                },
                "$set": {
                    "updated_at": now,
                },
            },
            upsert=True,
        )
    except DuplicateKeyError:
        # Another request may have created the document concurrently.
        pass


def reserve_analysis_access(email: str, date_key: str) -> dict:
    """
    Atomically reserve one free analysis.

    Maximum: 3 analyses per verified email per India-local date.
    """
    normalized_email = _normalize_email(email)

    if not normalized_email:
        raise ValueError("A verified email is required.")

    _ensure_daily_usage_document(normalized_email, date_key)

    usage = usage_collection.find_one_and_update(
        {
            "email": normalized_email,
            "date": date_key,
            "free_count": {"$lt": FREE_DAILY_LIMIT},
        },
        {
            "$inc": {"free_count": 1},
            "$set": {"updated_at": _now()},
        },
        return_document=ReturnDocument.AFTER,
    )

    if usage is None:
        raise ValueError(
            "You have used all 3 free resume analyses for today. "
            "Please try again tomorrow."
        )

    return {
        "type": "free",
        "email": normalized_email,
        "date": date_key,
    }


def release_analysis_access(reservation: dict) -> bool:
    """
    Return a reserved free slot if the analysis fails.
    Call only when analysis did not complete successfully.
    """
    if not reservation or reservation.get("type") != "free":
        return False

    return _decrement_counter(reservation, "free_count")


def reserve_chat_message(email: str, date_key: str) -> dict:
    """Atomically reserve one AI chat message (roz CHAT_DAILY_LIMIT tak)."""
    normalized_email = _normalize_email(email)

    if not normalized_email:
        raise ValueError("A verified email is required.")

    _ensure_daily_usage_document(normalized_email, date_key)

    usage = usage_collection.find_one_and_update(
        {
            "email": normalized_email,
            "date": date_key,
            "$or": [
                {"chat_count": {"$lt": CHAT_DAILY_LIMIT}},
                {"chat_count": {"$exists": False}},
            ],
        },
        {
            "$inc": {"chat_count": 1},
            "$set": {"updated_at": _now()},
        },
        return_document=ReturnDocument.AFTER,
    )

    if usage is None:
        raise ValueError(
            f"You have reached today's limit of {CHAT_DAILY_LIMIT} chat "
            "messages. Please try again tomorrow."
        )

    return {
        "type": "chat",
        "email": normalized_email,
        "date": date_key,
    }


def release_chat_message(reservation: dict) -> bool:
    """Chat fail ho jaye to reserved message wapas do."""
    if not reservation or reservation.get("type") != "chat":
        return False

    return _decrement_counter(reservation, "chat_count")


def _decrement_counter(reservation: dict, field: str) -> bool:
    email = _normalize_email(reservation.get("email", ""))
    date_key = reservation.get("date")

    if not email or not date_key:
        return False

    result = usage_collection.update_one(
        {
            "email": email,
            "date": date_key,
            field: {"$gt": 0},
        },
        {
            "$inc": {field: -1},
            "$set": {"updated_at": _now()},
        },
    )

    return result.modified_count == 1


def get_usage_status(email: str, date_key: str) -> dict:
    """Return the daily free-analysis usage status."""
    usage = get_daily_usage(email, date_key)
    used = int(usage.get("free_count", 0))
    chats = int(usage.get("chat_count", 0))

    return {
        "date": date_key,
        "free_limit": FREE_DAILY_LIMIT,
        "free_used": used,
        "free_remaining": max(0, FREE_DAILY_LIMIT - used),
        "chat_limit": CHAT_DAILY_LIMIT,
        "chat_used": chats,
        "chat_remaining": max(0, CHAT_DAILY_LIMIT - chats),
    }