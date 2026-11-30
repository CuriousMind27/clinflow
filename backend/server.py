import asyncio
import logging
import os
import re
import uuid
from contextlib import suppress
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional, Dict, List

import requests
from dotenv import load_dotenv
from urllib.parse import unquote
from fastapi import FastAPI, APIRouter, Depends, HTTPException, Query, Request
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel, ReturnDocument
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

try:  # launched as `backend.server` (the default)
    from backend.clerk_auth import clerk_router, require_user
    from backend import clinical_ai, demo_samples, emailer
except ModuleNotFoundError:  # launched from inside backend/ as `server`
    from clerk_auth import clerk_router, require_user
    import clinical_ai
    import demo_samples
    import emailer

mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'clinflow')]
logger = logging.getLogger(__name__)

INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
    "patients": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("name", ASCENDING)], name="name"),
        IndexModel([("seed_key", ASCENDING)], name="seed_key", sparse=True),
    ],
    "encounters": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created"),
        IndexModel([("urgent.flagged", ASCENDING)], name="urgent"),
        IndexModel([("patient_id", ASCENDING)], name="patient_id"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api_router = APIRouter(prefix="/api")


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------------- Roles ----------------
ROLES = ["admin", "doctor", "nurse", "receptionist", "pending"]
DEFAULT_ROLE = "pending"
RETIRED_ROLES: dict = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _clerk_profile(user_id: str) -> dict:
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10,
                     headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"})
    r.raise_for_status()
    data = r.json()
    verified = [e["email_address"].lower() for e in data.get("email_addresses", [])
                if (e.get("verification") or {}).get("status") == "verified"]
    name = " ".join(x for x in [data.get("first_name"), data.get("last_name")] if x) or (verified[0] if verified else "")
    return {"email": verified[0] if verified else "", "verified": verified, "name": name}


def _real_emails(key: str) -> list:
    # Placeholder addresses (reserved .example domain) are ignored until real ones are set.
    emails = [e.strip().lower() for e in os.environ.get(key, "").split(",") if e.strip()]
    return [e for e in emails if not e.endswith(".example")]


async def _initial_role(profile: dict) -> str:
    admins = set(_real_emails("ADMIN_EMAIL"))
    if admins:
        return "admin" if any(e in admins for e in profile["verified"]) else DEFAULT_ROLE
    # No ADMIN_EMAIL configured: the first verified account in this environment becomes admin.
    has_admin = await db.users.count_documents({"role": "admin", "test_account": {"$ne": True}, **IN_ENV}) > 0
    return "admin" if (not has_admin and profile["verified"]) else DEFAULT_ROLE


OPEN_ROLES = {"receptionist": "Reception desk", "nurse": "Nurse", "doctor": "Doctor"}


async def current_member(request: Request) -> dict:
    # Demo sign-in: role and name are self-declared and not verified; admin is not available.
    role = request.headers.get("x-clinflow-role", "")
    if role not in OPEN_ROLES:
        raise HTTPException(status_code=401, detail="Sign in first")
    name = unquote(request.headers.get("x-clinflow-name", "")).strip()[:60] or OPEN_ROLES[role]
    return {"user_id": f"demo-{role}", "role": role, "name": name, "email": "", "env": ENV}


async def clerk_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member is None or not member.get("role"):
        profile = await asyncio.to_thread(_clerk_profile, uid)
        role = await _initial_role(profile)
        info = {"email": profile["email"], "name": profile["name"]}
        await db.users.update_one({"user_id": uid, "role": {"$in": [None, ""]}}, {"$set": {"role": role, **info}})
        member = await db.users.find_one_and_update(
            {"user_id": uid}, {"$setOnInsert": {"user_id": uid, "role": role, "created_at": now(), **info}},
            upsert=True, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    return {**member, "env": ENV, "role": effective_role(member["role"])}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not allowed for your role")
        return member
    return check


RECEPTION = require_role("receptionist", "nurse", "admin")
NURSE = require_role("nurse", "admin")
CLINICAL = require_role("nurse", "doctor", "admin")
DOCTOR = require_role("doctor", "admin")


@app.on_event("startup")
async def move_retired_roles():
    for old, new in RETIRED_ROLES.items():
        await db.users.update_many({"role": old}, {"$set": {"role": new}})


@api_router.get("/me")
async def me(member: dict = Depends(current_member)):
    return member


@api_router.get("/users")
async def list_users(admin: dict = Depends(require_role("admin"))):
    people = await db.users.find(IN_ENV, {"_id": 0}).to_list(1000)
    return {"roles": [r for r in ROLES if RANK[r] <= RANK[admin["role"]]],
            "users": [{**p, "role": effective_role(p.get("role"))} for p in people]}


class RoleIn(BaseModel):
    role: str


@api_router.patch("/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(require_role("admin"))):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Not allowed")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if (effective_role(target.get("role")) == "admin" and body.role != "admin"
            and await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1):
        raise HTTPException(status_code=409, detail="Keep at least one admin")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    return {"user_id": user_id, "role": body.role}


# ---------------- Patients ----------------
LANGS = ["Kannada", "Tamil", "Hindi", "English", "Mixed"]


class PatientIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    age: int = Field(ge=0, le=120)
    gender: str = Field(pattern="^(Male|Female|Other)$")
    phone: str = Field(default="", max_length=20)
    language: str


async def _next(counter: str, start: int) -> int:
    doc = await db.counters.find_one_and_update({"_id": counter}, {"$inc": {"seq": 1}}, upsert=True,
                                                return_document=ReturnDocument.AFTER)
    return start + doc["seq"]


async def _create_patient(body: dict, seed_key: Optional[str] = None) -> dict:
    p = {"id": str(uuid.uuid4()), "mrn": f"MRN-{await _next('mrn', 100200)}", **body, "created_at": now()}
    if seed_key:
        p["seed_key"] = seed_key
    await db.patients.insert_one(p)
    p.pop("_id", None)
    return p


@api_router.get("/patients")
async def search_patients(q: str = "", member: dict = Depends(RECEPTION)):
    filt = {}
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        filt = {"$or": [{"name": rx}, {"phone": rx}, {"mrn": rx}]}
    return await db.patients.find(filt, {"_id": 0}).sort("created_at", -1).to_list(50)


@api_router.post("/patients")
async def create_patient(body: PatientIn, member: dict = Depends(RECEPTION)):
    if body.language not in LANGS:
        raise HTTPException(400, "Unsupported language")
    return await _create_patient(body.model_dump())


# ---------------- Encounters ----------------
FIELDS = clinical_ai.FIELDS
AI_KEY_MSG = ("AI key not set: add EMERGENT_LLM_KEY to backend/.env to enable AI features. "
              "You can still complete this step manually.")
ACTIVE = ["waiting", "in_intake", "recovery_required"]
DOCTOR_STATUSES = ["validated", "in_consultation", "completed", "referred"]
LOCKED = DOCTOR_STATUSES


class EncounterIn(BaseModel):
    patient_id: str
    chief_complaint: str = Field(default="", max_length=300)
    fast_track: bool = False


def _audit(member: dict, action: str, detail: str = "") -> dict:
    return {"at": now(), "by": member.get("name") or member.get("email"), "role": member["role"],
            "action": action, "detail": detail}


async def _create_encounter(patient: dict, chief: str, fast: bool, member: dict) -> dict:
    enc = {
        "id": str(uuid.uuid4()), "token": f"CF-{await _next('token', 8400)}",
        "patient_id": patient["id"],
        "patient": {k: patient.get(k) for k in ["name", "age", "gender", "language", "mrn", "phone"]},
        "chief_complaint": chief, "fast_track": fast, "status": "waiting",
        "segments": [], "fields": {}, "ambiguities": [], "contradictions": [], "follow_ups": [],
        "vitals": None, "summary": None, "interruptions": [], "urgent": {"flagged": False},
        "validation": None, "doctor": None, "analysis": None,
        "created_at": now(), "updated_at": now(), "audit": [_audit(member, "encounter_created", chief)],
    }
    await db.encounters.insert_one(enc)
    enc.pop("_id", None)
    return enc


@api_router.post("/encounters")
async def create_encounter(body: EncounterIn, member: dict = Depends(RECEPTION)):
    patient = await db.patients.find_one({"id": body.patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(404, "Patient not found")
    if await db.encounters.find_one({"patient_id": patient["id"], "status": {"$in": ACTIVE}}):
        raise HTTPException(409, "This patient already has an open encounter in the nurse queue")
    return await _create_encounter(patient, body.chief_complaint, body.fast_track, member)


def _decorate(enc: dict) -> dict:
    stale = False
    if enc["status"] == "in_intake":
        stale = datetime.fromisoformat(enc["updated_at"]) < datetime.now(timezone.utc) - timedelta(minutes=20)
    return {**enc, "stale": stale}


SLIM = {"_id": 0, "id": 1, "token": 1, "patient": 1, "status": 1, "chief_complaint": 1, "fast_track": 1,
        "created_at": 1, "updated_at": 1, "urgent": 1, "interruptions": 1, "validation": 1, "doctor": 1}


@api_router.get("/encounters")
async def list_encounters(member: dict = Depends(current_member)):
    role = member["role"]
    if role == "pending":
        raise HTTPException(403, "Not allowed for your role")
    if role == "doctor":
        filt = {"$or": [{"status": {"$in": DOCTOR_STATUSES}}, {"urgent.flagged": True}]}
    else:
        filt = {}
    docs = await db.encounters.find(filt, SLIM).sort("created_at", -1).to_list(200)
    return [_decorate(d) for d in docs]


async def _get(enc_id: str, member: dict) -> dict:
    enc = await db.encounters.find_one({"id": enc_id}, {"_id": 0})
    if not enc:
        raise HTTPException(404, "Encounter not found")
    if member["role"] == "doctor" and not (enc["status"] in DOCTOR_STATUSES or enc["urgent"].get("flagged")):
        raise HTTPException(404, "Encounter not found")
    return enc


async def _save(enc_id: str, update: dict, member: dict, action: str, detail: str = "") -> dict:
    update.setdefault("$set", {})["updated_at"] = now()
    update.setdefault("$push", {})["audit"] = _audit(member, action, detail)
    enc = await db.encounters.find_one_and_update({"id": enc_id}, update, projection={"_id": 0},
                                                  return_document=ReturnDocument.AFTER)
    return _decorate(enc)


def _editable(enc: dict):
    # Locked once nurse-validated or closed; an urgent case a doctor picked up early stays editable for the nurse.
    if enc.get("validation") or enc["status"] in ("completed", "referred"):
        raise HTTPException(409, "Encounter is already handed over. Re-open it before editing.")


@api_router.get("/encounters/{enc_id}")
async def get_encounter(enc_id: str, member: dict = Depends(CLINICAL)):
    return _decorate(await _get(enc_id, member))


@api_router.post("/encounters/{enc_id}/start")
async def start_intake(enc_id: str, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    if enc["status"] == "waiting":
        return await _save(enc_id, {"$set": {"status": "in_intake", "nurse": member.get("name")}}, member, "intake_started")
    return _decorate(enc)


class SegmentIn(BaseModel):
    client_id: str = Field(min_length=4, max_length=64)
    text: str = Field(min_length=1, max_length=5000)
    source: str = Field(pattern="^(wispr_dictation|demo_simulation|typed|clarification)$")
    speaker: str = Field(default="unknown", pattern="^(patient|nurse|unknown)$")
    language: str = "Mixed"
    complete: bool = True
    captured_at: Optional[str] = None


def _segment(body: SegmentIn) -> dict:
    return {"id": str(uuid.uuid4()), "client_id": body.client_id, "text": body.text, "original_text": body.text,
            "source": body.source, "speaker": body.speaker, "language": body.language,
            "status": "saved" if body.complete else "incomplete", "acknowledged": False, "edited": False,
            "captured_at": body.captured_at or now(), "saved_at": now()}


@api_router.post("/encounters/{enc_id}/segments")
async def add_segment(enc_id: str, body: SegmentIn, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    if any(s["client_id"] == body.client_id for s in enc["segments"]):
        return _decorate(enc)  # idempotent re-sync: no duplicates
    status_set = {"status": "in_intake"} if enc["status"] == "waiting" else {}
    res = await db.encounters.update_one({"id": enc_id, "segments.client_id": {"$ne": body.client_id}},
                                         {"$push": {"segments": _segment(body)}, "$set": status_set})
    if res.modified_count == 0:
        return _decorate(await _get(enc_id, member))
    enc = await _save(enc_id, {}, member, "segment_saved", body.source)
    await _raise_urgent(enc, _rule_flags(enc), member)
    return _decorate(await _get(enc_id, member))


class SegmentPatch(BaseModel):
    text: Optional[str] = Field(default=None, min_length=1, max_length=5000)
    acknowledged: Optional[bool] = None


@api_router.patch("/encounters/{enc_id}/segments/{seg_id}")
async def edit_segment(enc_id: str, seg_id: str, body: SegmentPatch, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    if not any(s["id"] == seg_id for s in enc["segments"]):
        raise HTTPException(404, "Segment not found")
    sets = {}
    if body.text is not None:
        sets["segments.$[s].text"] = body.text
        sets["segments.$[s].edited"] = True
    if body.acknowledged is not None:
        sets["segments.$[s].acknowledged"] = body.acknowledged
    await db.encounters.update_one({"id": enc_id}, {"$set": sets}, array_filters=[{"s.id": seg_id}])
    return await _save(enc_id, {}, member, "segment_corrected" if body.text else "segment_acknowledged")


def _transcript(enc: dict) -> str:
    lines = []
    for s in enc["segments"]:
        flag = " [INCOMPLETE - capture interrupted]" if s["status"] == "incomplete" else ""
        lines.append(f"{s['speaker'].upper()} ({s['source']}): {s['text']}{flag}")
    return "\n".join(lines)


RED_RULES = [
    (lambda t: "chest" in t and any(w in t for w in ["arm", "kai", "breath", "usiru", "sweat", "bevaru"]),
     "Chest discomfort with arm pain / breathlessness / sweating reported"),
    (lambda t: ("fever" in t or "kaichal" in t or "bukhar" in t) and "neck" in t and "stiff" in t,
     "Fever with possible neck stiffness reported"),
]


def _rule_flags(enc: dict) -> list:
    text = " ".join(s["text"] for s in enc["segments"]).lower()
    text += " " + " ".join(str(f.get("value", "")) for f in enc["fields"].values()).lower()
    flags = [msg for rule, msg in RED_RULES if rule(text)]
    v = enc.get("vitals") or {}
    if v.get("spo2") is not None and v["spo2"] < 92:
        flags.append(f"SpO2 {v['spo2']}% (below 92%)")
    if v.get("bp_systolic") is not None and (v["bp_systolic"] >= 180 or v["bp_systolic"] < 90):
        flags.append(f"Systolic BP {v['bp_systolic']} mmHg")
    if v.get("pulse") is not None and (v["pulse"] >= 120 or v["pulse"] < 45):
        flags.append(f"Pulse {v['pulse']} bpm")
    if v.get("temperature") is not None and v["temperature"] >= 40:
        flags.append(f"Temperature {v['temperature']} °C")
    return flags


async def _urgent_recipients() -> list:
    configured = _real_emails("URGENT_ALERT_EMAIL")
    if configured:
        return configured
    admins = await db.users.find({"role": "admin", **IN_ENV, "email": {"$nin": [None, ""]}}, {"_id": 0, "email": 1}).to_list(20)
    return [a["email"] for a in admins]


async def _send_urgent_email(enc_id: str, reasons: list):
    enc = await db.encounters.find_one({"id": enc_id}, {"_id": 0})
    to = await _urgent_recipients()
    if not to:
        await db.encounters.update_one({"id": enc_id}, {"$set": {"urgent.email_status": "no_recipient"}})
        return
    try:
        subject = f"URGENT review: {enc['token']} {enc['patient']['name']}"
        await emailer.send_email(to=to, subject=subject, html=emailer.urgent_email_html(enc, reasons))
        await db.encounters.update_one({"id": enc_id}, {"$set": {"urgent.email_status": "sent",
                                                                  "urgent.email_to": to, "urgent.email_at": now()}})
    except Exception as exc:
        logger.error("Urgent email failed: %s", exc)
        await db.encounters.update_one({"id": enc_id}, {"$set": {"urgent.email_status": f"failed: {exc}"}})


async def _raise_urgent(enc: dict, reasons: list, member: dict, manual: bool = False) -> None:
    reasons = [r for r in reasons if r]
    if not reasons:
        return
    if enc["urgent"].get("flagged"):
        new = [r for r in reasons if r not in enc["urgent"].get("reasons", [])]
        if new:
            await db.encounters.update_one({"id": enc["id"]}, {"$push": {"urgent.reasons": {"$each": new}}})
        return
    res = await db.encounters.update_one({"id": enc["id"], "urgent.flagged": {"$ne": True}}, {"$set": {"urgent": {
        "flagged": True, "reasons": reasons, "at": now(), "raised_by": member.get("name") or member.get("email"),
        "manual": manual, "acknowledged": False, "email_status": "sending"}},
        "$push": {"audit": _audit(member, "urgent_review_triggered", "; ".join(reasons))}})
    if res.modified_count == 0:  # another request flagged it first
        await db.encounters.update_one({"id": enc["id"]}, {"$addToSet": {"urgent.reasons": {"$each": reasons}}})
        return
    asyncio.create_task(_send_urgent_email(enc["id"], reasons))


@api_router.post("/encounters/{enc_id}/analyze")
async def analyze(enc_id: str, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    if not enc["segments"]:
        raise HTTPException(400, "Capture or type some conversation first")
    nurse_fields = {k: v["value"] for k, v in enc["fields"].items() if v.get("status") in ("confirmed", "edited")}
    answered = [f for f in enc["follow_ups"] if f["status"] != "open"]
    sample = False
    try:
        result = await clinical_ai.extract(_transcript(enc), enc["patient"]["language"], nurse_fields,
                                           [{"q": f["question"], "a": f.get("answer", "")} for f in answered])
    except clinical_ai.KeyNotSet:
        # No key: demo patients get built-in, clearly-labelled sample results.
        if not demo_samples.has_sample(enc["patient"].get("name", ""), enc["segments"]):
            raise HTTPException(503, AI_KEY_MSG)
        result, sample = demo_samples.extract(_transcript(enc), enc["patient"]["name"]), True
    except Exception as exc:
        logger.error("Extraction failed: %s", exc)
        raise HTTPException(502, "Clinical extraction is unavailable right now. Your transcript is saved; "
                                 "you can retry or complete the fields manually.")
    enc = await _get(enc_id, member)  # re-read so nurse edits made while the model was working are kept
    fields = dict(enc["fields"])
    for key in FIELDS:
        cur = fields.get(key)
        if cur and cur.get("status") in ("confirmed", "edited"):
            continue
        ai = (result.get("fields") or {}).get(key) or {}
        value = str(ai.get("value") or "").strip()
        fields[key] = {"value": value, "quote": str(ai.get("quote") or ""),
                       "certainty": ai.get("certainty") if value else "missing",
                       "source": "ai", "status": "suggested", "updated_at": now()}
    kept = [f for f in enc["follow_ups"] if f["status"] != "open"]
    asked = {f["question"].strip().lower() for f in kept}
    new_fu = [{"id": str(uuid.uuid4()), "question": q.get("question", ""), "patient_phrasing": q.get("patient_phrasing", ""),
               "reason": q.get("reason", ""), "field": q.get("field", ""), "status": "open", "answer": "", "created_at": now()}
              for q in (result.get("follow_up_questions") or [])[:6]
              if q.get("question") and q["question"].strip().lower() not in asked]
    ambiguities = [a for a in (result.get("ambiguities") or [])
                   if not (fields.get(a.get("field"), {}).get("status") in ("confirmed", "edited"))]
    contradictions = [{"id": str(uuid.uuid4()), "resolved": False, **c} for c in (result.get("contradictions") or [])]
    ai_flags = [f"{r.get('flag')}" + (f' ("{r.get("quote")}")' if r.get("quote") else "") for r in (result.get("red_flags") or [])]
    enc = await _save(enc_id, {"$set": {"fields": fields, "follow_ups": kept + new_fu, "ambiguities": ambiguities,
                                        "contradictions": contradictions, "analysis": {
                                            "at": now(), "languages": result.get("languages_detected") or [],
                                            "red_flags": ai_flags, "segments_analysed": len(enc["segments"]),
                                            "sample": sample}}},
                      member, "ai_extraction", f"{len(new_fu)} follow-ups")
    await _raise_urgent(enc, ai_flags + _rule_flags(enc), member)
    return _decorate(await _get(enc_id, member))


class FieldUpdate(BaseModel):
    action: str = Field(pattern="^(confirm|edit)$")
    value: Optional[str] = Field(default=None, max_length=2000)


class FieldsIn(BaseModel):
    fields: Dict[str, FieldUpdate]


@api_router.patch("/encounters/{enc_id}/fields")
async def update_fields(enc_id: str, body: FieldsIn, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    fields = dict(enc["fields"])
    for key, upd in body.fields.items():
        if key not in FIELDS:
            raise HTTPException(400, f"Unknown field {key}")
        cur = fields.get(key) or {"value": "", "quote": "", "certainty": "missing", "source": "nurse"}
        if upd.action == "confirm":
            if not cur.get("value"):
                raise HTTPException(400, "Cannot confirm an empty field; enter a value instead")
            cur = {**cur, "status": "confirmed", "certainty": "clear"}
        else:
            cur = {**cur, "value": (upd.value or "").strip(), "source": "nurse", "status": "edited",
                   "certainty": "clear" if (upd.value or "").strip() else "missing"}
        fields[key] = {**cur, "updated_at": now(), "by": member.get("name")}
    ambiguities = [a for a in enc["ambiguities"] if fields.get(a.get("field"), {}).get("status") not in ("confirmed", "edited")]
    enc = await _save(enc_id, {"$set": {"fields": fields, "ambiguities": ambiguities}}, member,
                      "fields_updated", ", ".join(body.fields.keys()))
    await _raise_urgent(enc, _rule_flags(enc), member)
    return _decorate(await _get(enc_id, member))


class VitalsIn(BaseModel):
    bp_systolic: Optional[int] = Field(default=None, ge=40, le=300)
    bp_diastolic: Optional[int] = Field(default=None, ge=20, le=200)
    pulse: Optional[int] = Field(default=None, ge=20, le=250)
    spo2: Optional[int] = Field(default=None, ge=50, le=100)
    temperature: Optional[float] = Field(default=None, ge=30, le=45)
    resp_rate: Optional[int] = Field(default=None, ge=4, le=80)
    glucose: Optional[int] = Field(default=None, ge=20, le=900)
    pain_score: Optional[int] = Field(default=None, ge=0, le=10)


@api_router.put("/encounters/{enc_id}/vitals")
async def save_vitals(enc_id: str, body: VitalsIn, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    vitals = {**body.model_dump(), "source": "nurse_measured", "entered_by": member.get("name") or member.get("email"),
              "entered_at": now()}
    enc = await _save(enc_id, {"$set": {"vitals": vitals}}, member, "vitals_recorded")
    await _raise_urgent(enc, _rule_flags(enc), member)
    return _decorate(await _get(enc_id, member))


class FollowUpPatch(BaseModel):
    status: str = Field(pattern="^(answered|dismissed|open)$")
    answer: str = Field(default="", max_length=2000)


@api_router.patch("/encounters/{enc_id}/followups/{fid}")
async def update_followup(enc_id: str, fid: str, body: FollowUpPatch, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    fu = next((f for f in enc["follow_ups"] if f["id"] == fid), None)
    if not fu:
        raise HTTPException(404, "Follow-up not found")
    if body.status == "answered" and not body.answer.strip():
        raise HTTPException(400, "Enter the patient's answer")
    update = {"$set": {"follow_ups.$[f].status": body.status, "follow_ups.$[f].answer": body.answer.strip(),
                       "follow_ups.$[f].resolved_at": now()}}
    await db.encounters.update_one({"id": enc_id}, update, array_filters=[{"f.id": fid}])
    if body.status == "answered":
        seg = SegmentIn(client_id=f"fu-{fid}", text=f"Q: {fu['question']} — A: {body.answer.strip()}",
                        source="clarification", speaker="patient", language=enc["patient"]["language"])
        await db.encounters.update_one({"id": enc_id, "segments.client_id": {"$ne": seg.client_id}},
                                       {"$push": {"segments": _segment(seg)}})
    return await _save(enc_id, {}, member, f"follow_up_{body.status}", fu["question"])


class ContradictionPatch(BaseModel):
    resolution: str = Field(min_length=2, max_length=1000)


@api_router.patch("/encounters/{enc_id}/contradictions/{cid}")
async def resolve_contradiction(enc_id: str, cid: str, body: ContradictionPatch, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    if not any(c["id"] == cid for c in enc["contradictions"]):
        raise HTTPException(404, "Not found")
    await db.encounters.update_one({"id": enc_id}, {"$set": {"contradictions.$[c].resolved": True,
                                                             "contradictions.$[c].resolution": body.resolution}},
                                   array_filters=[{"c.id": cid}])
    return await _save(enc_id, {}, member, "contradiction_resolved", body.resolution)


class InterruptIn(BaseModel):
    reason: str = Field(pattern="^(mic_disconnected|network_failure|wispr_unavailable|app_restart|nurse_interrupted|poor_audio)$")
    partial_text: str = Field(default="", max_length=5000)
    client_id: Optional[str] = None
    language: str = "Mixed"
    source: str = Field(default="wispr_dictation", pattern="^(wispr_dictation|demo_simulation|typed)$")


@api_router.post("/encounters/{enc_id}/interrupt")
async def interrupt(enc_id: str, body: InterruptIn, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    seg_id = None
    if body.partial_text.strip():
        seg = SegmentIn(client_id=body.client_id or str(uuid.uuid4()), text=body.partial_text.strip(),
                        source=body.source, speaker="patient", language=body.language, complete=False)
        if not any(s["client_id"] == seg.client_id for s in enc["segments"]):
            doc = _segment(seg)
            seg_id = doc["id"]
            await db.encounters.update_one({"id": enc_id}, {"$push": {"segments": doc}})
    record = {"id": str(uuid.uuid4()), "reason": body.reason, "at": now(), "partial_segment_id": seg_id,
              "partial_words": len(body.partial_text.split()), "resolved": False}
    enc = await _save(enc_id, {"$set": {"status": "recovery_required"}, "$push": {"interruptions": record}},
                      member, "capture_interrupted", body.reason)
    await _raise_urgent(enc, _rule_flags(enc), member)
    return _decorate(await _get(enc_id, member))


class ResumeIn(BaseModel):
    method: str = Field(pattern="^(voice|text|manual)$")


@api_router.post("/encounters/{enc_id}/resume")
async def resume(enc_id: str, body: ResumeIn, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    await db.encounters.update_many({"id": enc_id}, {"$set": {"interruptions.$[i].resolved": True,
                                                             "interruptions.$[i].resumed_with": body.method,
                                                             "interruptions.$[i].resumed_at": now()}},
                                    array_filters=[{"i.resolved": False}])
    return await _save(enc_id, {"$set": {"status": "in_intake"}}, member, "capture_resumed", body.method)


def _summary_payload(enc: dict) -> dict:
    fields = {k: {"value": v["value"], "source": ("nurse-entered" if v["source"] == "nurse" else
                                                  "AI-extracted, nurse-confirmed" if v["status"] == "confirmed" else
                                                  "AI-extracted, unconfirmed"), "patient_words": v.get("quote", ""),
                  "certainty": v.get("certainty")} for k, v in enc["fields"].items()}
    return {"patient": enc["patient"], "chief_complaint_at_reception": enc["chief_complaint"], "fields": fields,
            "vitals_nurse_measured": enc.get("vitals"), "open_follow_ups": [f["question"] for f in enc["follow_ups"] if f["status"] == "open"],
            "answered_follow_ups": [{"q": f["question"], "a": f["answer"]} for f in enc["follow_ups"] if f["status"] == "answered"],
            "ambiguities": enc["ambiguities"], "contradictions": enc["contradictions"],
            "incomplete_segments": [s["text"] for s in enc["segments"] if s["status"] == "incomplete"],
            "red_flags": enc["urgent"].get("reasons", [])}


@api_router.post("/encounters/{enc_id}/summary")
async def generate_summary(enc_id: str, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    try:
        text = await clinical_ai.summarise(_summary_payload(enc))
    except clinical_ai.KeyNotSet:
        text = demo_samples.summarise(_summary_payload(enc))  # labelled sample, built from the encounter data
    except Exception as exc:
        logger.error("Summary failed: %s", exc)
        raise HTTPException(502, "Summary generation is unavailable right now. You can write the summary manually.")
    return await _save(enc_id, {"$set": {"summary": {"text": text, "ai_text": text, "source": "ai", "edited": False,
                                                     "generated_at": now()}}}, member, "summary_generated")


class SummaryIn(BaseModel):
    text: str = Field(min_length=10, max_length=10000)


@api_router.patch("/encounters/{enc_id}/summary")
async def edit_summary(enc_id: str, body: SummaryIn, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    prev = enc.get("summary") or {}
    summary = {**prev, "text": body.text, "edited": True, "source": "ai+nurse" if prev.get("ai_text") else "nurse",
               "edited_at": now()}
    return await _save(enc_id, {"$set": {"summary": summary}}, member, "summary_edited")


class PatientSummaryIn(BaseModel):
    text: str = Field(min_length=10, max_length=1500)


@api_router.post("/encounters/{enc_id}/patient-summary")
async def generate_patient_summary(enc_id: str, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    if not enc.get("summary"):
        raise HTTPException(409, "Write or generate the clinical summary first")
    language = enc["patient"].get("language") or "English"
    try:
        text = await clinical_ai.patient_summary(enc["summary"]["text"], language, bool(enc["urgent"].get("flagged")))
    except clinical_ai.KeyNotSet:
        text = demo_samples.patient_summary(enc["summary"]["text"], language, bool(enc["urgent"].get("flagged")))
    except Exception as exc:
        logger.error("Patient summary failed: %s", exc)
        raise HTTPException(502, "Patient summary generation is unavailable right now. You can write it manually.")
    return await _save(enc_id, {"$set": {"patient_summary": {"text": text, "ai_text": text, "language": language,
                                                             "edited": False, "generated_at": now()}}},
                       member, "patient_summary_generated")


@api_router.patch("/encounters/{enc_id}/patient-summary")
async def edit_patient_summary(enc_id: str, body: PatientSummaryIn, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    prev = enc.get("patient_summary") or {"language": enc["patient"].get("language") or "English"}
    return await _save(enc_id, {"$set": {"patient_summary": {**prev, "text": body.text, "edited": True, "generated_at": now()}}},
                       member, "patient_summary_edited")


def _checks(enc: dict) -> dict:
    blockers, warnings = [], []
    pc = enc["fields"].get("presenting_complaint")
    if not pc or not pc.get("value"):
        blockers.append("Presenting complaint is missing")
    for key in FIELDS:
        f = enc["fields"].get(key)
        if f and f.get("certainty") == "ambiguous" and f.get("status") == "suggested":
            blockers.append(f"Ambiguous {key.replace('_', ' ')}: clarify and confirm or correct")
    open_fu = [f for f in enc["follow_ups"] if f["status"] == "open"]
    if open_fu:
        blockers.append(f"{len(open_fu)} follow-up question(s) unanswered (answer or dismiss)")
    if [c for c in enc["contradictions"] if not c.get("resolved")]:
        blockers.append("Unresolved contradiction(s) in the conversation")
    if [s for s in enc["segments"] if s["status"] == "incomplete" and not s.get("acknowledged")]:
        blockers.append("Incomplete capture segment(s) not yet reviewed")
    if [i for i in enc["interruptions"] if not i.get("resolved")]:
        blockers.append("Capture interruption not yet recovered")
    v = enc.get("vitals")
    if not v or all(v.get(k) is None for k in ["bp_systolic", "pulse", "spo2", "temperature"]):
        blockers.append("Vitals not recorded")
    if not enc.get("summary"):
        blockers.append("Clinical summary not generated or written")
    ps, summ = enc.get("patient_summary"), enc.get("summary") or {}
    if not ps:
        warnings.append("No patient-language summary yet: the printed sheet will not include one")
    elif ps["generated_at"] < (summ.get("edited_at") or summ.get("generated_at") or ""):
        warnings.append("Patient-language summary is older than the clinical summary: regenerate or re-check it")
    if not enc["segments"]:
        warnings.append("No conversation transcript captured (manual entry only)")
    if enc["urgent"].get("flagged"):
        warnings.append("Urgent clinician review already triggered")
    return {"blockers": blockers, "warnings": warnings, "ready": not blockers}


@api_router.get("/encounters/{enc_id}/checks")
async def get_checks(enc_id: str, member: dict = Depends(CLINICAL)):
    return _checks(await _get(enc_id, member))


class ValidateIn(BaseModel):
    confirm: bool
    note: str = Field(default="", max_length=1000)


@api_router.post("/encounters/{enc_id}/validate")
async def validate(enc_id: str, body: ValidateIn, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    _editable(enc)
    if not body.confirm:
        raise HTTPException(400, "Explicit nurse confirmation is required")
    checks = _checks(enc)
    if not checks["ready"]:
        raise HTTPException(409, "Not ready for handover: " + "; ".join(checks["blockers"]))
    validation = {"by": member.get("name") or member.get("email"), "at": now(), "note": body.note,
                  "warnings_acknowledged": checks["warnings"]}
    status = "in_consultation" if enc["status"] == "in_consultation" else "validated"
    # The nurse's explicit validation confirms the clear AI-extracted fields she did not change.
    fields = {k: ({**f, "status": "confirmed", "by": validation["by"], "updated_at": validation["at"]}
                  if f.get("status") == "suggested" and f.get("value") else f) for k, f in enc["fields"].items()}
    return await _save(enc_id, {"$set": {"status": status, "validation": validation, "fields": fields}}, member, "nurse_validated")


@api_router.post("/encounters/{enc_id}/reopen")
async def reopen(enc_id: str, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    if enc["status"] != "validated":
        raise HTTPException(409, "Only handovers not yet picked up by a doctor can be re-opened")
    return await _save(enc_id, {"$set": {"status": "in_intake", "validation": None}}, member, "handover_reopened")


class EscalateIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


@api_router.post("/encounters/{enc_id}/escalate")
async def escalate(enc_id: str, body: EscalateIn, member: dict = Depends(NURSE)):
    enc = await _get(enc_id, member)
    await _raise_urgent(enc, [f"Nurse escalation: {body.reason}"], member, manual=True)
    return _decorate(await _get(enc_id, member))


@api_router.post("/encounters/{enc_id}/urgent/ack")
async def ack_urgent(enc_id: str, member: dict = Depends(DOCTOR)):
    enc = await _get(enc_id, member)
    if not enc["urgent"].get("flagged"):
        raise HTTPException(400, "No urgent alert on this encounter")
    return await _save(enc_id, {"$set": {"urgent.acknowledged": True, "urgent.ack_by": member.get("name"),
                                         "urgent.ack_at": now()}}, member, "urgent_acknowledged")


class DoctorIn(BaseModel):
    observations: str = Field(default="", max_length=5000)
    status: str = Field(pattern="^(in_consultation|completed|referred)$")


@api_router.post("/encounters/{enc_id}/doctor")
async def doctor_update(enc_id: str, body: DoctorIn, member: dict = Depends(DOCTOR)):
    enc = await _get(enc_id, member)
    if enc["status"] in ("completed", "referred"):
        raise HTTPException(409, "Consultation already closed")
    if not enc.get("validation") and body.status != "in_consultation":
        raise HTTPException(409, "Nurse validation is still pending; you can start the consultation now and close it once validated")
    doctor = {"observations": body.observations, "by": member.get("name") or member.get("email"), "at": now()}
    return await _save(enc_id, {"$set": {"status": body.status, "doctor": doctor}}, member,
                       f"doctor_{body.status}")


# ---------------- Demo seed ----------------
SEED = [
    ("rajesh", {"name": "Rajesh Kumar", "age": 56, "gender": "Male", "phone": "+91 98450 11223", "language": "Kannada"},
     "Chest discomfort"),
    ("lakshmi", {"name": "Lakshmi Devi", "age": 32, "gender": "Female", "phone": "+91 94440 55667", "language": "Tamil"},
     "Fever and headache"),
    ("imran", {"name": "Mohammed Imran", "age": 27, "gender": "Male", "phone": "+91 99100 88990", "language": "Hindi"},
     "Lower back pain"),
]


async def seed_demo():
    system = {"name": "Demo seed", "email": "", "role": "admin"}
    for key, body, chief in SEED:
        if await db.patients.find_one({"seed_key": key}):
            continue
        p = await _create_patient({**body, "synthetic": True}, seed_key=key)
        await _create_encounter(p, chief, False, system)


@api_router.post("/demo/reset")
async def reset_demo(member: dict = Depends(require_role("admin"))):
    seeded = await db.patients.find({"seed_key": {"$exists": True}}, {"_id": 0, "id": 1}).to_list(10)
    await db.encounters.delete_many({"patient_id": {"$in": [p["id"] for p in seeded]}})
    await db.patients.delete_many({"seed_key": {"$exists": True}})
    await seed_demo()
    return {"ok": True}


app.include_router(api_router)
app.include_router(clerk_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("startup")
async def start_index_build():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await seed_demo()


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
