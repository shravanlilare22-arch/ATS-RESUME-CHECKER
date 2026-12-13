from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.db.database import analyses_collection, db


# ======================================================
# MONGODB COLLECTION
# ======================================================

usage_collection = db["analysis_usage"]

FREE_DAILY_LIMIT = 3


# Prevent duplicate daily usage documents for the same email.
usage_collection.create_index(
    [("email", 1), ("date", 1)],
    unique=True,
    name="unique_email_daily_usage",
)
# Fast per-user history lookups (latest first).
analyses_collection.create_index(
    [("email", 1), ("created_at", -1)],
    name="email_created_at",
)


# ======================================================
# RESUME ANALYSIS FUNCTIONS
# ======================================================

def _to_iso(value):
    """MongoDB ka naive UTC datetime timezone ke saath ISO string banata hai
    (warna browser time 5.5 ghante galat dikhata hai)."""
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()

    return value


def save_analysis(filename: str, result: dict, email: str) -> str:
    """Save resume analysis to MongoDB for one verified email."""
    normalized_email = email.strip().lower()

    if not normalized_email:
        raise ValueError("A verified email is required to save an analysis.")

    document = {
        "email": normalized_email,
        "filename": filename,
        "result": result,
        "created_at": datetime.now(timezone.utc),
    }

    inserted = analyses_collection.insert_one(document)
    return str(inserted.inserted_id)


def get_history(email: str, limit: int = 20) -> list:
    """Return the latest analyses of ONE user (without the resume text)."""
    normalized_email = email.strip().lower()

    if not normalized_email:
        return []

    limit = max(1, min(int(limit), 100))

    projection = {
        "filename": 1,
        "created_at": 1,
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
    """Retrieve ONE analysis, but only if it belongs to this email."""
    normalized_email = email.strip().lower()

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
    """Delete an analysis, but only if it belongs to this email."""
    normalized_email = email.strip().lower()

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
# DAILY FREE USAGE
# ======================================================

def get_daily_usage(email: str, date_key: str) -> dict:
    """Get daily usage for a verified email."""
    normalized_email = email.strip().lower()

    return usage_collection.find_one(
        {
            "email": normalized_email,
            "date": date_key,
        }
    ) or {
        "email": normalized_email,
        "date": date_key,
        "free_count": 0,
    }


def _ensure_daily_usage_document(email: str, date_key: str) -> None:
    """Ensure a daily usage document exists."""
    normalized_email = email.strip().lower()
    now = datetime.now(timezone.utc)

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
    No paid credits or subscription bypasses are supported.
    """
    normalized_email = email.strip().lower()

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
            "$set": {"updated_at": datetime.now(timezone.utc)},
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

    email = reservation.get("email", "").strip().lower()
    date_key = reservation.get("date")

    if not email or not date_key:
        return False

    result = usage_collection.update_one(
        {
            "email": email,
            "date": date_key,
            "free_count": {"$gt": 0},
        },
        {
            "$inc": {"free_count": -1},
            "$set": {"updated_at": datetime.now(timezone.utc)},
        },
    )

    return result.modified_count == 1


def get_usage_status(email: str, date_key: str) -> dict:
    """Return the daily free-analysis usage status."""
    usage = get_daily_usage(email, date_key)
    used = int(usage.get("free_count", 0))

    return {
        "date": date_key,
        "free_limit": FREE_DAILY_LIMIT,
        "free_used": used,
        "free_remaining": max(0, FREE_DAILY_LIMIT - used),
    }