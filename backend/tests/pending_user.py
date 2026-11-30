"""Helper: create/delete a TEST pending Clerk user (pre-registered in Mongo as role=pending, test_account)."""
import json
import os
import sys
import urllib.parse
import urllib.request

from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/backend/.env")
SK = os.environ["CLERK_SECRET_KEY"]
db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
EMAIL = "cftestpending+clerk_test@example.com"


def bapi(path, body=None, method="POST"):
    req = urllib.request.Request("https://api.clerk.com/v1" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + SK, "Content-Type": "application/json",
                                          "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))


def create():
    found = bapi(f"/users?email_address={urllib.parse.quote(EMAIL)}", method="GET")
    u = found[0] if found else bapi("/users", {"email_address": [EMAIL], "password": "ClinFlow-Test-2026!",
                                                "skip_password_checks": True})
    db.users.update_one({"user_id": u["id"]}, {"$set": {"role": "pending", "env": "preview", "email": EMAIL,
                                                       "name": "TEST_Pending", "test_account": True}}, upsert=True)
    s = bapi("/sessions", {"user_id": u["id"]})
    tok = bapi(f"/sessions/{s['id']}/tokens", {"expires_in_seconds": 3600})["jwt"]
    json.dump({"user_id": u["id"], "token": tok}, open("/tmp/clinflow_pending.json", "w"))
    print("created", u["id"])


def delete():
    d = json.load(open("/tmp/clinflow_pending.json"))
    bapi(f"/users/{d['user_id']}", method="DELETE")
    db.users.delete_one({"user_id": d["user_id"], "test_account": True})
    print("deleted", d["user_id"])


if __name__ == "__main__":
    delete() if "--delete" in sys.argv else create()
