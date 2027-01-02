import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.errors import OperationFailure, PyMongoError

# backend/.env ko seedha path se load karo
ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ENV_PATH)

MONGO_URI = os.getenv("MONGO_URI")
if not MONGO_URI:
    print("WARNING: MONGO_URI .env file me nahi mila, local MongoDB try hoga")
    MONGO_URI = "mongodb://localhost:27017"

# MongoClient turant connect nahi karta, isliye import pe crash nahi hoga
client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)

db = client[os.getenv("MONGO_DB_NAME", "ats_resume_checker")]


# ======================================================
# COLLECTIONS (sirf wahi jo kaam ki hain)
#
#   users          -> har verified email ka ek document
#   auth_sessions  -> login tokens (hash), 30 din baad apne aap delete
#   otp_codes      -> OTP (hash) + resend limit, apne aap delete
#   analyses       -> har resume analysis ki report (resume ka text nahi)
#   analysis_usage -> roz ki free analysis + chat limit
# ======================================================

users_collection = db["users"]
sessions_collection = db["auth_sessions"]
otp_collection = db["otp_codes"]
analyses_collection = db["analyses"]
usage_collection = db["analysis_usage"]

# PURANA: abhi sirf isliye hai ki purani visitor_crud.py chalti rahe.
# Last step (safai) me ye line hata denge.
visitors_collection = db["visitors"]


# ======================================================
# RETENTION (kitne din data rakhna hai)
# ======================================================

def _days_from_env(name: str, default: int) -> int:
    try:
        value = int(os.getenv(name, default))
    except ValueError:
        return default

    return value if value > 0 else default


ANALYSIS_RETENTION_DAYS = _days_from_env("ANALYSIS_RETENTION_DAYS", 365)
USAGE_RETENTION_DAYS = _days_from_env("USAGE_RETENTION_DAYS", 60)

DAY_SECONDS = 24 * 60 * 60


# ======================================================
# INDEXES
# Server start hote hi ek baar chalta hai (main.py me).
# Dobara chalane se kuch bigadta nahi.
# ======================================================

def _ensure_index(collection, keys, **options):
    try:
        collection.create_index(keys, **options)

    except OperationFailure as exc:
        name = options.get("name")
        ttl = options.get("expireAfterSeconds")

        # Sirf TTL ki value badli ho to purane index ko update kar do
        if ttl is not None and name and exc.code in (85, 86):
            db.command(
                {
                    "collMod": collection.name,
                    "index": {"name": name, "expireAfterSeconds": ttl},
                }
            )
        else:
            raise


def init_indexes() -> bool:
    """Saare indexes banata hai. Fail ho to server band nahi hota."""
    try:
        _ensure_index(
            users_collection,
            [("email", ASCENDING)],
            unique=True,
            name="unique_user_email",
        )

        _ensure_index(
            sessions_collection,
            [("token_hash", ASCENDING)],
            unique=True,
            name="unique_token_hash",
        )
        _ensure_index(
            sessions_collection,
            [("expires_at", ASCENDING)],
            expireAfterSeconds=0,
            name="sessions_ttl",
        )
        _ensure_index(
            sessions_collection,
            [("email", ASCENDING)],
            name="session_email",
        )

        _ensure_index(
            otp_collection,
            [("email", ASCENDING)],
            unique=True,
            name="unique_otp_email",
        )
        _ensure_index(
            otp_collection,
            [("delete_at", ASCENDING)],
            expireAfterSeconds=0,
            name="otp_ttl",
        )

        _ensure_index(
            analyses_collection,
            [("email", ASCENDING), ("created_at", DESCENDING)],
            name="email_created_at",
        )
        _ensure_index(
            analyses_collection,
            [("created_at", ASCENDING)],
            expireAfterSeconds=ANALYSIS_RETENTION_DAYS * DAY_SECONDS,
            name="analyses_ttl",
        )

        # Pehle se bana hua index, naam aur keys wahi rakhe hain
        _ensure_index(
            usage_collection,
            [("email", ASCENDING), ("date", ASCENDING)],
            unique=True,
            name="unique_email_daily_usage",
        )
        _ensure_index(
            usage_collection,
            [("created_at", ASCENDING)],
            expireAfterSeconds=USAGE_RETENTION_DAYS * DAY_SECONDS,
            name="usage_ttl",
        )

        return True

    except PyMongoError as exc:
        print("MongoDB index setup failed:", str(exc))
        return False