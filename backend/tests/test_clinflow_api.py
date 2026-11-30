"""ClinFlow backend regression tests: RBAC, patients, encounters, capture, AI extraction, urgent, validation, doctor."""
import json
import os
import uuid

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")
if not BASE_URL:
    for line in open("/app/frontend/.env"):
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip()
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"
TOK = json.load(open("/tmp/clinflow_tokens.json"))
PENDING = json.load(open("/tmp/clinflow_pending.json")) if os.path.exists("/tmp/clinflow_pending.json") else None
CREATED = "/tmp/clinflow_created.json"

RAJESH = [
    ("nurse", "Namaskara Rajesh avare, enu thondare aagthide ivattu?"),
    ("patient", "Madam, ede alli tumba bhaara ide... chest discomfort, like something heavy is sitting here."),
    ("patient", "Pain started 15... maybe 50 minutes ago, I was climbing the stairs at the bus stand."),
    ("patient", "Swalpa usiru kattuthide, breathless feeling. Left kai alli kooda kelavu sala novu barutte."),
    ("nurse", "Bevaru barthaa ide? Any sweating?"),
    ("patient", "Haudu, swalpa bevaru. Nanage sugar ide, metformin tagothini. BP maatre kooda ide, hesaru gottilla."),
    ("patient", "Allergy enu illa... actually ondu sala penicillin injection kottaga rash aagittu."),
]


def S(role):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {TOK[role]['token']}"})
    return s


def track(kind, _id):
    d = json.load(open(CREATED)) if os.path.exists(CREATED) else {"patients": [], "encounters": []}
    d[kind].append(_id)
    json.dump(d, open(CREATED, "w"))


def new_patient(name, lang="Kannada"):
    r = S("receptionist").post(f"{API}/patients", json={"name": name, "age": 56, "gender": "Male",
                                                         "phone": "+91 90000 00000", "language": lang})
    assert r.status_code == 200, r.text
    track("patients", r.json()["id"])
    return r.json()


def new_encounter(pid, chief="TEST complaint"):
    r = S("receptionist").post(f"{API}/encounters", json={"patient_id": pid, "chief_complaint": chief})
    assert r.status_code == 200, r.text
    track("encounters", r.json()["id"])
    return r.json()


# ---- RBAC ----
class TestRBAC:
    def test_no_token_401(self):
        assert requests.get(f"{API}/encounters").status_code == 401
        assert requests.get(f"{API}/me").status_code == 401

    def test_bad_token_401(self):
        r = requests.get(f"{API}/encounters", headers={"Authorization": "Bearer abc.def.ghi"})
        assert r.status_code == 401

    def test_me_roles(self):
        for role in ["admin", "nurse", "doctor", "receptionist"]:
            r = S(role).get(f"{API}/me")
            assert r.status_code == 200 and r.json()["role"] == role

    def test_pending_forbidden(self):
        if not PENDING:
            pytest.skip("no pending user")
        h = {"Authorization": f"Bearer {PENDING['token']}"}
        assert requests.get(f"{API}/me", headers=h).json()["role"] == "pending"
        assert requests.get(f"{API}/encounters", headers=h).status_code == 403
        assert requests.get(f"{API}/patients", headers=h).status_code == 403

    def test_receptionist_cannot_get_encounter(self):
        encs = S("nurse").get(f"{API}/encounters").json()
        assert encs
        assert S("receptionist").get(f"{API}/encounters/{encs[0]['id']}").status_code == 403

    def test_doctor_filtered(self):
        docs = S("doctor").get(f"{API}/encounters").json()
        for e in docs:
            assert e["status"] in ["validated", "in_consultation", "completed", "referred"] or e["urgent"]["flagged"]
        waiting = [e for e in S("nurse").get(f"{API}/encounters").json()
                   if e["status"] == "waiting" and not e["urgent"]["flagged"]]
        if waiting:
            assert S("doctor").get(f"{API}/encounters/{waiting[0]['id']}").status_code == 404

    def test_nurse_routes_reject_others(self):
        encs = S("nurse").get(f"{API}/encounters").json()
        eid = encs[0]["id"]
        for role in ["doctor", "receptionist"]:
            s = S(role)
            assert s.post(f"{API}/encounters/{eid}/start").status_code == 403
            assert s.post(f"{API}/encounters/{eid}/segments", json={"client_id": "x1234", "text": "hi",
                                                                   "source": "typed"}).status_code == 403
            assert s.put(f"{API}/encounters/{eid}/vitals", json={"pulse": 80}).status_code == 403
            assert s.post(f"{API}/encounters/{eid}/validate", json={"confirm": True}).status_code == 403
        assert S("nurse").post(f"{API}/encounters/{eid}/doctor", json={"status": "completed"}).status_code == 403
        assert S("nurse").post(f"{API}/encounters/{eid}/urgent/ack").status_code == 403

    def test_admin_users_and_only_admin_409(self):
        assert S("nurse").get(f"{API}/users").status_code == 403
        r = S("admin").get(f"{API}/users")
        assert r.status_code == 200
        data = r.json()
        assert "admin" in data["roles"] and len(data["users"]) >= 4
        admins = [u for u in data["users"] if u["role"] == "admin"]
        if len(admins) == 1:
            r = S("admin").patch(f"{API}/users/{admins[0]['user_id']}/role", json={"role": "nurse"})
            assert r.status_code == 409

    def test_admin_patch_role_on_test_pending(self):
        if not PENDING:
            pytest.skip("no pending user")
        uid = PENDING["user_id"]
        r = S("admin").patch(f"{API}/users/{uid}/role", json={"role": "receptionist"})
        assert r.status_code == 200 and r.json()["role"] == "receptionist"
        h = {"Authorization": f"Bearer {PENDING['token']}"}
        assert requests.get(f"{API}/patients", headers=h).status_code == 200
        assert S("admin").patch(f"{API}/users/{uid}/role", json={"role": "pending"}).status_code == 200
        assert S("admin").patch(f"{API}/users/{uid}/role", json={"role": "superuser"}).status_code == 403


# ---- Reception ----
class TestReception:
    def test_search(self):
        s = S("receptionist")
        r = s.get(f"{API}/patients", params={"q": "rajesh"})
        assert r.status_code == 200 and any("Rajesh" in p["name"] for p in r.json())
        r = s.get(f"{API}/patients", params={"q": "98450"})
        assert any(p["name"] == "Rajesh Kumar" for p in r.json())
        mrn = r.json()[0]["mrn"]
        assert any(p["mrn"] == mrn for p in s.get(f"{API}/patients", params={"q": mrn}).json())

    def test_register_validation(self):
        s = S("receptionist")
        assert s.post(f"{API}/patients", json={"name": "TEST_X", "age": 30, "gender": "Male",
                                               "language": "Klingon"}).status_code == 400
        assert s.post(f"{API}/patients", json={"name": "T", "age": 30, "gender": "Male",
                                               "language": "Hindi"}).status_code == 422

    def test_register_encounter_duplicate(self):
        p = new_patient(f"TEST_Recep {uuid.uuid4().hex[:5]}", "Tamil")
        assert p["mrn"].startswith("MRN-") and p["language"] == "Tamil"
        e = new_encounter(p["id"], "TEST cough")
        assert e["status"] == "waiting"
        r = S("receptionist").post(f"{API}/encounters", json={"patient_id": p["id"]})
        assert r.status_code == 409
        assert any(x["id"] == e["id"] for x in S("nurse").get(f"{API}/encounters").json())


# ---- Capture / interruption ----
class TestCapture:
    def test_segments_interrupt_resume(self):
        p = new_patient(f"TEST_Capture {uuid.uuid4().hex[:5]}")
        e = new_encounter(p["id"])
        n = S("nurse")
        eid = e["id"]
        seg = {"client_id": "seg-test-1", "text": "I have a cough", "source": "wispr_dictation", "speaker": "patient"}
        r = n.post(f"{API}/encounters/{eid}/segments", json=seg)
        assert r.status_code == 200 and r.json()["status"] == "in_intake" and len(r.json()["segments"]) == 1
        r = n.post(f"{API}/encounters/{eid}/segments", json=seg)
        assert len(r.json()["segments"]) == 1, "duplicate client_id must be idempotent"
        sid = r.json()["segments"][0]["id"]
        r = n.patch(f"{API}/encounters/{eid}/segments/{sid}", json={"text": "I have a dry cough"})
        s0 = r.json()["segments"][0]
        assert s0["text"] == "I have a dry cough" and s0["original_text"] == "I have a cough" and s0["edited"]
        r = n.post(f"{API}/encounters/{eid}/interrupt", json={"reason": "mic_disconnected",
                                                             "partial_text": "and since yesterday a", "source": "demo_simulation"})
        d = r.json()
        assert d["status"] == "recovery_required"
        inc = [s for s in d["segments"] if s["status"] == "incomplete"]
        assert inc and inc[0]["text"] == "and since yesterday a"
        blockers = n.get(f"{API}/encounters/{eid}/checks").json()["blockers"]
        assert any("interruption" in b for b in blockers) and any("Incomplete" in b for b in blockers)
        r = n.post(f"{API}/encounters/{eid}/resume", json={"method": "manual"})
        assert r.json()["status"] == "in_intake" and all(i["resolved"] for i in r.json()["interruptions"])
        assert len(r.json()["segments"]) == 2
        r = n.patch(f"{API}/encounters/{eid}/fields", json={"fields": {"presenting_complaint": {"action": "edit", "value": "Cough"}}})
        assert r.json()["fields"]["presenting_complaint"]["source"] == "nurse"
        assert n.patch(f"{API}/encounters/{eid}/fields", json={"fields": {"bogus": {"action": "edit", "value": "x"}}}).status_code == 400

    def test_spo2_triggers_urgent_and_escalate(self):
        p = new_patient(f"TEST_Vitals {uuid.uuid4().hex[:5]}")
        e = new_encounter(p["id"])
        n = S("nurse")
        r = n.put(f"{API}/encounters/{e['id']}/vitals", json={"spo2": 89, "pulse": 90})
        d = r.json()
        assert d["vitals"]["source"] == "nurse_measured" and d["vitals"]["entered_by"]
        assert d["urgent"]["flagged"] and any("SpO2" in x for x in d["urgent"]["reasons"])
        assert S("doctor").get(f"{API}/encounters/{e['id']}").status_code == 200
        p2 = new_patient(f"TEST_Esc {uuid.uuid4().hex[:5]}")
        e2 = new_encounter(p2["id"])
        r = n.post(f"{API}/encounters/{e2['id']}/escalate", json={"reason": "TEST looks unwell"})
        assert r.json()["urgent"]["flagged"] and r.json()["urgent"]["manual"]
        assert any(x["id"] == e2["id"] for x in S("doctor").get(f"{API}/encounters").json())


# ---- Full AI flow on a TEST copy of Rajesh ----
class TestFullFlow:
    st = {}

    def test_1_capture_and_analyze(self):
        p = new_patient(f"TEST_Rajesh Copy {uuid.uuid4().hex[:5]}")
        e = new_encounter(p["id"], "Chest discomfort")
        self.st["id"] = e["id"]
        n = S("nurse")
        assert n.post(f"{API}/encounters/{e['id']}/start").json()["status"] == "in_intake"
        for i, (spk, txt) in enumerate(RAJESH):
            r = n.post(f"{API}/encounters/{e['id']}/segments", json={"client_id": f"seg-r-{i}", "text": txt,
                                                                    "source": "demo_simulation", "speaker": spk, "language": "Kannada"})
            assert r.status_code == 200
        r = n.post(f"{API}/encounters/{e['id']}/analyze", timeout=180)
        assert r.status_code == 200, r.text
        d = r.json()
        self.st["enc"] = d
        assert d["fields"]["presenting_complaint"]["value"]
        assert d["fields"]["presenting_complaint"]["status"] == "suggested"
        assert d["fields"]["onset"]["certainty"] == "ambiguous", d["fields"]["onset"]
        assert d["contradictions"], "allergy contradiction expected"
        assert [f for f in d["follow_ups"] if f["status"] == "open"]
        assert d["urgent"]["flagged"]

    def test_2_doctor_sees_urgent_unvalidated(self):
        eid = self.st["id"]
        lst = S("doctor").get(f"{API}/encounters").json()
        me = [x for x in lst if x["id"] == eid]
        assert me and me[0]["status"] == "in_intake" and me[0]["urgent"]["flagged"]
        r = S("doctor").post(f"{API}/encounters/{eid}/urgent/ack")
        assert r.status_code == 200 and r.json()["urgent"]["acknowledged"]

    def test_3_resolve_and_validate(self):
        eid = self.st["id"]
        n = S("nurse")
        enc = n.get(f"{API}/encounters/{eid}").json()
        assert enc["urgent"].get("email_status") in ("sent", "sending") or enc["urgent"]["email_status"].startswith("failed")
        self.st["email_status"] = enc["urgent"]["email_status"]
        r = n.post(f"{API}/encounters/{eid}/validate", json={"confirm": True})
        assert r.status_code == 409
        fus = [f for f in enc["follow_ups"] if f["status"] == "open"]
        r = n.patch(f"{API}/encounters/{eid}/followups/{fus[0]['id']}", json={"status": "answered", "answer": "TEST 50 minutes ago"})
        assert any(s["source"] == "clarification" for s in r.json()["segments"])
        for f in fus[1:]:
            assert n.patch(f"{API}/encounters/{eid}/followups/{f['id']}", json={"status": "dismissed"}).status_code == 200
        for c in enc["contradictions"]:
            assert n.patch(f"{API}/encounters/{eid}/contradictions/{c['id']}", json={"resolution": "TEST rash with penicillin"}).status_code == 200
        upd = {"presenting_complaint": {"action": "confirm"}, "onset": {"action": "edit", "value": "50 minutes ago"}}
        for k, f in enc["fields"].items():
            if f.get("certainty") == "ambiguous" and k not in upd:
                upd[k] = {"action": "edit", "value": f["value"] or "unclear"}
        r = n.patch(f"{API}/encounters/{eid}/fields", json={"fields": upd})
        assert r.status_code == 200 and r.json()["fields"]["onset"]["status"] == "edited"
        assert n.put(f"{API}/encounters/{eid}/vitals", json={"bp_systolic": 150, "bp_diastolic": 95, "pulse": 100,
                                                            "spo2": 96, "temperature": 37.0}).status_code == 200
        r = n.post(f"{API}/encounters/{eid}/summary", timeout=180)
        assert r.status_code == 200, r.text
        assert len(r.json()["summary"]["text"]) > 50
        r = n.patch(f"{API}/encounters/{eid}/summary", json={"text": r.json()["summary"]["text"] + "\nTEST nurse note"})
        assert r.json()["summary"]["edited"] and r.json()["summary"]["source"] == "ai+nurse"
        chk = n.get(f"{API}/encounters/{eid}/checks").json()
        assert chk["ready"], chk
        assert n.post(f"{API}/encounters/{eid}/validate", json={"confirm": False}).status_code == 400
        r = n.post(f"{API}/encounters/{eid}/validate", json={"confirm": True})
        assert r.status_code == 200 and r.json()["status"] == "validated"

    def test_4_locked_reopen_doctor(self):
        eid = self.st["id"]
        n = S("nurse")
        assert n.put(f"{API}/encounters/{eid}/vitals", json={"pulse": 80}).status_code == 409
        r = n.post(f"{API}/encounters/{eid}/reopen")
        assert r.status_code == 200 and r.json()["status"] == "in_intake" and r.json()["validation"] is None
        assert n.post(f"{API}/encounters/{eid}/validate", json={"confirm": True}).status_code == 200
        d = S("doctor")
        r = d.post(f"{API}/encounters/{eid}/doctor", json={"observations": "TEST ECG ordered", "status": "in_consultation"})
        assert r.status_code == 200 and r.json()["status"] == "in_consultation"
        assert n.post(f"{API}/encounters/{eid}/reopen").status_code == 409
        r = d.post(f"{API}/encounters/{eid}/doctor", json={"observations": "TEST referred cardio", "status": "referred"})
        assert r.json()["status"] == "referred" and r.json()["doctor"]["observations"] == "TEST referred cardio"
        assert d.post(f"{API}/encounters/{eid}/doctor", json={"status": "completed"}).status_code == 409
