"""Helper used during UI testing: revalidate TEST encounters, probe doctor-on-unvalidated behaviour."""
import json
import requests

BASE = open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0].rstrip("/") + "/api"
T = json.load(open("/tmp/clinflow_tokens.json"))
H = lambda r: {"Authorization": f"Bearer {T[r]['token']}"}
N = H("nurse")
EID = "20e37f44-8b22-43cb-8046-f08ab3669e5e"
print("revalidate rajesh UI:", requests.post(f"{BASE}/encounters/{EID}/validate", json={"confirm": True}, headers=N).status_code)

cap = [e for e in requests.get(f"{BASE}/encounters", headers=N).json() if e["patient"]["name"].startswith("TEST_Capture")][0]
enc = requests.get(f"{BASE}/encounters/{cap['id']}", headers=N).json()
for s in enc["segments"]:
    if s["status"] == "incomplete":
        requests.patch(f"{BASE}/encounters/{cap['id']}/segments/{s['id']}", json={"acknowledged": True}, headers=N)
requests.put(f"{BASE}/encounters/{cap['id']}/vitals", json={"bp_systolic": 120, "pulse": 80, "spo2": 98, "temperature": 37}, headers=N)
requests.patch(f"{BASE}/encounters/{cap['id']}/summary", json={"text": "TEST manual summary: dry cough, vitals normal."}, headers=N)
r = requests.post(f"{BASE}/encounters/{cap['id']}/validate", json={"confirm": True}, headers=N)
print("validate capture:", r.status_code, r.text[:200], cap["id"])

esc = [e for e in requests.get(f"{BASE}/encounters", headers=N).json() if e["patient"]["name"].startswith("TEST_Esc")][0]
r = requests.post(f"{BASE}/encounters/{esc['id']}/doctor", json={"observations": "TEST", "status": "completed"}, headers=H("doctor"))
print("doctor completes UNVALIDATED urgent encounter:", r.status_code, r.json().get("status"), r.json().get("validation"))
r = requests.put(f"{BASE}/encounters/{esc['id']}/vitals", json={"pulse": 80}, headers=N)
print("nurse edit afterwards:", r.status_code, r.text[:120])
