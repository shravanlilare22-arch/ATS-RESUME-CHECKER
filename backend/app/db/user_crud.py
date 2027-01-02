from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from pymongo import ReturnDocument

from app.db.database import (
    analyses_collection,
    otp_collection,
    sessions_collection,
    usage_collection,
    users_collection,
)

INDIA_TIMEZONE = ZoneInfo("Asia/Kolkata")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(value):
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()

    return value


def _clean_user(document: dict) -> dict:
    document["_id"] = str(document["_id"])

    for key in ("created_at", "last_login_at"):
        if key in document:
            document[key] = _iso(document[key])

    return document


# ======================================================
# USERS (har verified email ka sirf ek document)
# ======================================================

def upsert_user_on_login(email: str, name: str) -> str:
    """
    OTP verify hone par user banata ya update karta hai.
    Duplicate documents nahi bante (email unique hai).
    """
    now = _now()

    user = users_collection.find_one_and_update(
        {"email": email},
        {
            "$setOnInsert": {
                "email": email,
                "created_at": now,
                "analyses_count": 0,
            },
            "$set": {
                "name": name.strip(),
                "last_login_at": now,
            },
        },
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )

    return str(user["_id"])


def get_user(email: str):
    document = users_collection.find_one({"email": email})

    if not document:
        return None

    return _clean_user(document)


def count_users() -> int:
    return users_collection.count_documents({})


def list_users(limit: int = 100, skip: int = 0) -> list:
    cursor = (
        users_collection.find({})
        .sort("last_login_at", -1)
        .skip(skip)
        .limit(limit)
    )

    return [_clean_user(document) for document in cursor]


def delete_all_user_data(email: str) -> dict:
    """User ka poora data hata deta hai ("Delete my data")."""
    return {
        "analyses": analyses_collection.delete_many({"email": email}).deleted_count,
        "usage": usage_collection.delete_many({"email": email}).deleted_count,
        "sessions": sessions_collection.delete_many({"email": email}).deleted_count,
        "otp": otp_collection.delete_many({"email": email}).deleted_count,
        "user": users_collection.delete_one({"email": email}).deleted_count,
    }


# ======================================================
# ADMIN STATS
# ======================================================

def get_admin_stats(days: int = 30) -> dict:
    now = _now()
    since_week = now - timedelta(days=7)
    since_days = now - timedelta(days=days)
    today_key = datetime.now(INDIA_TIMEZONE).date().isoformat()

    # Average score
    avg_rows = list(
        analyses_collection.aggregate(
            [
                {"$match": {"ats_score": {"$type": "number"}}},
                {"$group": {"_id": None, "avg": {"$avg": "$ats_score"}}},
            ]
        )
    )
    average_score = round(avg_rows[0]["avg"], 1) if avg_rows else None

    # Top roles
    top_roles = [
        {
            "role": row["_id"],
            "count": row["count"],
            "avg_score": round(row["avg"], 1) if row["avg"] is not None else None,
        }
        for row in analyses_collection.aggregate(
            [
                {"$match": {"target_role": {"$exists": True, "$ne": ""}}},
                {
                    "$group": {
                        "_id": {"$toLower": "$target_role"},
                        "count": {"$sum": 1},
                        "avg": {"$avg": "$ats_score"},
                    }
                },
                {"$sort": {"count": -1}},
                {"$limit": 8},
            ]
        )
    ]

    # Roz kitni analyses (India time)
    per_day = [
        {
            "date": row["_id"],
            "count": row["count"],
            "avg_score": round(row["avg"], 1) if row["avg"] is not None else None,
        }
        for row in analyses_collection.aggregate(
            [
                {"$match": {"created_at": {"$gte": since_days}}},
                {
                    "$group": {
                        "_id": {
                            "$dateToString": {
                                "format": "%Y-%m-%d",
                                "date": "$created_at",
                                "timezone": "Asia/Kolkata",
                            }
                        },
                        "count": {"$sum": 1},
                        "avg": {"$avg": "$ats_score"},
                    }
                },
                {"$sort": {"_id": 1}},
            ]
        )
    ]

    # Aaj kitni free analyses aur chat use hui
    today_rows = list(
        usage_collection.aggregate(
            [
                {"$match": {"date": today_key}},
                {
                    "$group": {
                        "_id": None,
                        "analyses": {"$sum": "$free_count"},
                        "chats": {"$sum": "$chat_count"},
                        "users": {"$sum": 1},
                    }
                },
            ]
        )
    )
    today = today_rows[0] if today_rows else {}

    return {
        "generated_at": now.isoformat(),
        "users": {
            "total": users_collection.count_documents({}),
            "new_7d": users_collection.count_documents(
                {"created_at": {"$gte": since_week}}
            ),
            "active_sessions": sessions_collection.count_documents(
                {"expires_at": {"$gt": now}}
            ),
        },
        "analyses": {
            "total": analyses_collection.count_documents({}),
            "last_7d": analyses_collection.count_documents(
                {"created_at": {"$gte": since_week}}
            ),
            "average_score": average_score,
            "score_buckets": {
                "needs_work": analyses_collection.count_documents(
                    {"ats_score": {"$gte": 0, "$lt": 40}}
                ),
                "moderate": analyses_collection.count_documents(
                    {"ats_score": {"$gte": 40, "$lt": 70}}
                ),
                "strong": analyses_collection.count_documents(
                    {"ats_score": {"$gte": 70}}
                ),
            },
            "top_roles": top_roles,
            "per_day": per_day,
        },
        "today": {
            "date": today_key,
            "analyses": int(today.get("analyses", 0)),
            "chats": int(today.get("chats", 0)),
            "active_users": int(today.get("users", 0)),
        },
    }