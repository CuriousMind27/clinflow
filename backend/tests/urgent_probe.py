"""Probe: does a red-flag segment raise urgent immediately on save (without running extraction)?"""
import json
import requests

BASE = open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0].rstrip("/") + "/api"
T = json.load(open("/tmp/clinflow_tokens.json"))
H = lambda r: {"Authorization": f"Bearer {T[r]['token']}"}
p = requests.post(f"{BASE}/patients", json={"name": "TEST_Urgent Probe", "age": 60, "gender": "Male", "phone": "+91 90000 00002",
                                            "language": "English"}, headers=H("receptionist")).json()
e = requests.post(f"{BASE}/encounters", json={"patient_id": p["id"]}, headers=H("receptionist")).json()
r = requests.post(f"{BASE}/encounters/{e['id']}/segments", json={"client_id": "probe-1", "text": "I have chest pain going to my left arm and I am breathless",
                                                               "source": "typed", "speaker": "patient"}, headers=H("nurse")).json()
print("urgent flagged right after segment save:", r["urgent"]["flagged"])
print("doctor can see:", requests.get(f"{BASE}/encounters/{e['id']}", headers=H("doctor")).status_code)
json.dump({"patient": p["id"], "encounter": e["id"]}, open("/tmp/clinflow_probe.json", "w"))
