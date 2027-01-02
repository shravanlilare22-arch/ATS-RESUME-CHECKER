"""
Purane MongoDB data ko naye structure me laata hai.

Backend folder me ye chalao:

    python -m scripts.migrate_mongo
        -> sirf dikhata hai ki kya badlega (kuch change nahi karta)

    python -m scripts.migrate_mongo --apply
        -> changes karta hai (indexes, visitors -> users, resume text hatana)

    python -m scripts.migrate_mongo --apply --purge-orphans --drop-visitors
        -> upar ka sab + bina email wali purani analyses delete + visitors collection delete
"""

import argparse
from datetime import datetime, timezone

from app.db.database import (
    analyses_collection,
    db,
    init_indexes,
    users_collection,
)


def aware(value):
    if isinstance(value, datetime) and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value


def title(text: str):
    print()
    print("=" * 60)
    print(text)
    print("=" * 60)


def migrate_visitors(apply: bool, drop: bool):
    title("1. visitors  ->  users")

    visitors = db["visitors"]
    groups = {}

    for doc in visitors.find({}):
        email = (doc.get("email") or "").strip().lower()

        if not email:
            continue

        created = aware(doc.get("created_at"))
        group = groups.setdefault(
            email,
            {"name": "", "first": created, "last": created, "count": 0},
        )

        group["count"] += 1

        if created and (group["first"] is None or created < group["first"]):
            group["first"] = created

        if created and (group["last"] is None or created >= group["last"]):
            group["last"] = created
            group["name"] = (doc.get("name") or "").strip() or group["name"]

        if not group["name"]:
            group["name"] = (doc.get("name") or "").strip()

    total_docs = visitors.count_documents({})
    print(f"visitors documents : {total_docs}")
    print(f"unique emails      : {len(groups)}")
    print(f"duplicates hatenge : {total_docs - len(groups)}")

    if not apply:
        return

    for email, group in groups.items():
        update = {
            "$setOnInsert": {
                "email": email,
                "name": group["name"],
                "created_at": group["first"],
                "analyses_count": 0,
            },
        }

        if group["last"]:
            update["$max"] = {"last_login_at": group["last"]}

        users_collection.update_one({"email": email}, update, upsert=True)

    print(f"users me {len(groups)} emails daal/update kar diye.")

    if drop:
        visitors.drop()
        print("visitors collection delete kar di.")
    else:
        print("visitors collection abhi rakhi hai (--drop-visitors se hatao).")


def migrate_analyses(apply: bool, purge_orphans: bool):
    title("2. analyses  (privacy + structure)")

    total = analyses_collection.count_documents({})
    orphans = analyses_collection.count_documents({"email": {"$exists": False}})
    with_text = analyses_collection.count_documents(
        {"result.resume_text": {"$exists": True}}
    )
    missing_top = analyses_collection.count_documents(
        {"ats_score": {"$exists": False}}
    )

    print(f"total analyses                 : {total}")
    print(f"bina email wali (orphans)      : {orphans}")
    print(f"resume text saved wali         : {with_text}")
    print(f"top-level score/role bharna hai: {missing_top}")

    if not apply:
        return

    if purge_orphans and orphans:
        deleted = analyses_collection.delete_many(
            {"email": {"$exists": False}}
        ).deleted_count
        print(f"orphan analyses delete: {deleted}")
    elif orphans:
        print("orphans abhi rakhe hain (--purge-orphans se hatao).")

    stripped = 0
    filled = 0

    for doc in analyses_collection.find(
        {
            "$or": [
                {"result.resume_text": {"$exists": True}},
                {"ats_score": {"$exists": False}},
            ]
        }
    ):
        result = doc.get("result") or {}

        update_set = {}
        update_unset = {}

        if "resume_text" in result:
            update_unset["result.resume_text"] = ""
            stripped += 1

        if "ats_score" not in doc:
            score = result.get("ats_score")

            if isinstance(score, (int, float)) and not isinstance(score, bool):
                update_set["ats_score"] = score
            else:
                update_set["ats_score"] = None

            update_set["target_role"] = str(
                result.get("target_role", "")
            ).strip()

            filled += 1

        update = {}

        if update_set:
            update["$set"] = update_set

        if update_unset:
            update["$unset"] = update_unset

        if update:
            analyses_collection.update_one({"_id": doc["_id"]}, update)

    print(f"resume text hataya     : {stripped}")
    print(f"top-level fields bhare : {filled}")


def recount_user_analyses(apply: bool):
    title("3. users.analyses_count")

    rows = list(
        analyses_collection.aggregate(
            [
                {"$match": {"email": {"$exists": True}}},
                {"$group": {"_id": "$email", "count": {"$sum": 1}}},
            ]
        )
    )

    print(f"analyses wale users: {len(rows)}")

    if not apply:
        return

    updated = 0

    for row in rows:
        result = users_collection.update_one(
            {"email": row["_id"]},
            {"$set": {"analyses_count": row["count"]}},
        )
        updated += result.matched_count

    print(f"{updated} users ka analyses_count update kiya.")


def main():
    parser = argparse.ArgumentParser(description="MongoDB migration")
    parser.add_argument("--apply", action="store_true", help="changes karo")
    parser.add_argument(
        "--purge-orphans",
        action="store_true",
        help="bina email wali purani analyses delete karo",
    )
    parser.add_argument(
        "--drop-visitors",
        action="store_true",
        help="migrate ke baad visitors collection delete karo",
    )
    args = parser.parse_args()

    print("MODE:", "APPLY (changes honge)" if args.apply else "DRY-RUN (kuch nahi badlega)")

    if args.apply:
        title("0. indexes")
        print("indexes ban gaye." if init_indexes() else "indexes fail hue, upar ka error dekho.")

    migrate_visitors(args.apply, args.drop_visitors)
    migrate_analyses(args.apply, args.purge_orphans)
    recount_user_analyses(args.apply)

    print()
    print("Done." if args.apply else "Ye sirf dry-run tha. Asli change ke liye --apply lagao.")


if __name__ == "__main__":
    main()