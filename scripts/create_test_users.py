"""Creates Clerk dev test users for each role and prints short-lived session tokens (preview only)."""
import json
import os
import sys
import urllib.error
import urllib.request

from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/backend/.env")
SK = os.environ["CLERK_SECRET_KEY"]
db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
PASSWORD = "ClinFlow-Test-2026!"
USERS = {"admin": "cfadmin+clerk_test@example.com", "nurse": "cfnurse+clerk_test@example.com",
         "doctor": "cfdoctor+clerk_test@example.com", "receptionist": "cfreception+clerk_test@example.com"}


def bapi(path, body=None, method="POST"):
    req = urllib.request.Request("https://api.clerk.com/v1" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + SK, "Content-Type": "application/json",
                                          "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))


def get_or_create(role, email):
    found = bapi(f"/users?email_address={urllib.request.quote(email)}", method="GET")
    if found:
        return found[0]
    try:
        return bapi("/users", {"email_address": [email], "password": PASSWORD, "skip_password_checks": True})
    except urllib.error.HTTPError as e:
        print(e.read().decode()[:500])
        raise


out = {}
for role, email in USERS.items():
    u = get_or_create(role, email)
    db.users.update_one({"user_id": u["id"]}, {"$set": {"role": role, "env": "preview", "email": email,
                                                       "name": f"{role.capitalize()} Test", "test_account": True}}, upsert=True)
    session = bapi("/sessions", {"user_id": u["id"]})
    token = bapi(f"/sessions/{session['id']}/tokens", {"expires_in_seconds": 3600})["jwt"]
    out[role] = {"user_id": u["id"], "token": token}
    if "--tickets" in sys.argv:
        out[role]["ticket"] = bapi("/sign_in_tokens", {"user_id": u["id"], "expires_in_seconds": 3600})["token"]
json.dump(out, open("/tmp/clinflow_tokens.json", "w"))
print("ok", {k: v["user_id"] for k, v in out.items()})
