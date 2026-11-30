"""Built-in sample results used when no LLM key is set (EMERGENT_LLM_KEY empty).

They let the clearly-labelled demo flow run end to end without any secret key:
- extract(): pre-written extractions for the three synthetic demo patients. A field
  only appears once the words it is based on are actually in the transcript.
- summarise() / patient_summary(): built from the encounter data itself (template,
  no model), and marked as samples in the text.
Everything returned here is labelled as a sample; nothing is presented as AI output.
"""

SAMPLE_NOTE = "Sample result: no AI key is set, so ClinFlow used its built-in demo data."

# field -> (words that must be in the transcript, value, patient's words, certainty)
_RAJESH = {
    "fields": {
        "presenting_complaint": ("chest", "Chest discomfort, heaviness", "ede alli tumba bhaara ide... chest discomfort", "clear"),
        "location": ("ede alli", "Central chest", "ede alli tumba bhaara ide", "clear"),
        "onset": ("minutes ago", "15 or 50 minutes ago - unclear; started while climbing stairs",
                  "Pain started 15... maybe 50 minutes ago", "ambiguous"),
        "associated_symptoms": ("usiru", "Breathlessness; intermittent left arm pain; sweating",
                                "Swalpa usiru kattuthide... Left kai alli kooda kelavu sala novu barutte", "clear"),
        "history": ("sugar", "Diabetes; high blood pressure (medicine name not known)",
                    "Nanage sugar ide... BP maatre kooda ide, hesaru gottilla", "clear"),
        "medications": ("metformin", "Metformin; BP tablet (name not known)", "metformin tagothini. BP maatre kooda ide", "ambiguous"),
        "allergies": ("penicillin", "Possible penicillin allergy (rash after injection)",
                      "ondu sala penicillin injection kottaga rash aagittu", "ambiguous"),
    },
    "ambiguities": [
        {"field": "onset", "needs": "minutes ago", "quote": "Pain started 15... maybe 50 minutes ago", "issue": "Onset 15 or 50 minutes ago is unclear"},
        {"field": "medications", "needs": "hesaru gottilla", "quote": "BP maatre kooda ide, hesaru gottilla", "issue": "BP medicine name not known"},
    ],
    "contradictions": [
        {"needs": "penicillin", "description": "Patient first said no allergies, then reported a rash after a penicillin injection",
         "quotes": ["Allergy enu illa", "penicillin injection kottaga rash aagittu"]},
    ],
    "follow_up_questions": [
        {"needs": "minutes ago", "question": "Did the pain start 15 or 50 minutes ago?", "patient_phrasing": "Novu 15 nimisha mundhe shuru aaytha, illa 50 nimisha?",
         "reason": "Onset was self-corrected", "field": "onset"},
        {"needs": "chest", "question": "How bad is the pain from 0 to 10?", "patient_phrasing": "Novu 0 inda 10 ralli eshtu ide?",
         "reason": "Severity not mentioned", "field": "severity"},
        {"needs": "hesaru gottilla", "question": "What is the name of the BP medicine?", "patient_phrasing": "BP maatre hesaru enu? Strip idre torisi.",
         "reason": "Medicine name unknown", "field": "medications"},
    ],
    "red_flags": [
        {"needs": "usiru", "flag": "Chest discomfort with breathlessness and left arm pain", "quote": "Swalpa usiru kattuthide... Left kai alli kooda kelavu sala novu barutte"},
    ],
    "languages_detected": ["Kannada", "English"],
}

_LAKSHMI = {
    "fields": {
        "presenting_complaint": ("kaichal", "Fever, worse at night", "Rendu naala kaichal irukku... night la romba adhigama irukku", "clear"),
        "duration": ("two days", "2 days", "fever since two days", "clear"),
        "associated_symptoms": ("thalai vali", "Frontal headache; light hurts the eyes; body ache; possible neck stiffness",
                                "Thalai vali... light paatha kannu koosudhu... Neck konjam stiff maadhiri irukku", "ambiguous"),
        "medications": ("paracetamol", "Paracetamol 650 mg, one tablet last night (some relief)", "Paracetamol 650 oru tablet pottaen", "clear"),
        "allergies": ("allergy edhuvum", "No known allergies", "Allergy edhuvum illa madam", "clear"),
    },
    "ambiguities": [
        {"field": "associated_symptoms", "needs": "neck", "quote": "Neck konjam stiff maadhiri irukku... theriyala",
         "issue": "Unsure if neck stiffness is real or from sleeping position"},
    ],
    "contradictions": [],
    "follow_up_questions": [
        {"needs": "neck", "question": "Can you bend your chin down to touch your chest?", "patient_phrasing": "Thalaiya kunichu, chin-a chest-la thoda mudiyudha?",
         "reason": "Neck stiffness unclear", "field": "associated_symptoms"},
        {"needs": "kaichal", "question": "What was the highest temperature you measured?", "patient_phrasing": "Veetla temperature paatheengala? Evvalavu irundhuchu?",
         "reason": "Fever not measured", "field": "presenting_complaint"},
        {"needs": "kaichal", "question": "Do you have any rash on the body?", "patient_phrasing": "Udambula edhavadhu rash irukka?",
         "reason": "Not asked", "field": "associated_symptoms"},
    ],
    "red_flags": [
        {"needs": "neck", "flag": "Fever with possible neck stiffness and light sensitivity", "quote": "Neck konjam stiff maadhiri irukku"},
    ],
    "languages_detected": ["Tamil", "English"],
}

_IMRAN = {
    "fields": {
        "presenting_complaint": ("kamar", "Lower back pain", "kamar ke neeche dard hai", "clear"),
        "location": ("lower back", "Lower back, sometimes going down the right leg", "lower back mein... dard right leg mein bhi jaata hai", "clear"),
        "onset": ("deadlift", "Started during a deadlift at the gym", "Gym mein deadlift kar raha tha tab start hua", "clear"),
        "duration": ("teen-chaar", "3-4 days", "teen-chaar din se", "clear"),
        "severity": ("6 out of 10", "6/10", "Dard around 6 out of 10 hai", "clear"),
        "associated_symptoms": ("peshab", "Pain goes to right leg; urine normal", "dard right leg mein bhi jaata hai... Peshab normal hai", "clear"),
        "medications": ("combiflam", "Combiflam, 2 doses", "Do baar Combiflam li thi", "clear"),
        "allergies": ("allergy koi nahi", "No known allergies", "Allergy koi nahi", "clear"),
    },
    "ambiguities": [],
    "contradictions": [
        {"needs": "shaam", "description": "Patient said pain is worse in the morning, then said evening, then was not sure",
         "quotes": ["subah zyada hota hai", "nahi, shaam ko zyada. Pata nahi exactly"]},
    ],
    "follow_up_questions": [
        {"needs": "shaam", "question": "Is the pain worse in the morning or in the evening?", "patient_phrasing": "Dard subah zyada hota hai ya shaam ko?",
         "reason": "Patient changed answer", "field": "severity"},
        {"needs": "right leg", "question": "Any numbness or weakness in the right leg?", "patient_phrasing": "Right leg mein sunnapan ya kamzori hai?",
         "reason": "Pain goes down the leg", "field": "associated_symptoms"},
    ],
    "red_flags": [],
    "languages_detected": ["Hindi", "English"],
}


# Matches the generic simulated conversation every other (newly registered) patient gets.
_GENERIC = {
    "fields": {
        "presenting_complaint": ("cough", "Cough", "I have had a cough for about a week", "clear"),
        "duration": ("about a week", "About 1 week; fever since yesterday", "a cough for about a week, and since yesterday a little fever", "clear"),
        "associated_symptoms": ("fever", "Mild fever since yesterday", "since yesterday a little fever", "clear"),
        "medications": ("no other medicines", "None", "No other medicines", "clear"),
        "allergies": ("no allergies", "No known allergies", "no allergies that I know of", "clear"),
    },
    "ambiguities": [],
    "contradictions": [],
    "follow_up_questions": [
        {"needs": "cough", "question": "Is the cough dry, or do you bring up phlegm?", "patient_phrasing": "Is the cough dry, or does phlegm come out?",
         "reason": "Type of cough not mentioned", "field": "presenting_complaint"},
        {"needs": "cough", "question": "Any breathlessness or chest pain?", "patient_phrasing": "Do you feel short of breath or any chest pain?",
         "reason": "Not asked", "field": "associated_symptoms"},
    ],
    "red_flags": [],
    "languages_detected": ["English"],
}


def _sample_for(name: str):
    n = (name or "").lower()
    if "rajesh" in n:
        return _RAJESH
    if "lakshmi" in n:
        return _LAKSHMI
    if "imran" in n:
        return _IMRAN
    return None


def has_sample(patient_name: str, segments: list) -> bool:
    """Seeded demo patient, or a conversation that is entirely the simulated demo."""
    return is_demo_patient(patient_name) or (bool(segments) and all(s.get("source") == "demo_simulation" for s in segments))


def extract(transcript: str, patient_name: str) -> dict:
    """Sample extraction for a demo conversation, limited to what the transcript already contains."""
    t = transcript.lower()
    sample = _sample_for(patient_name) or _GENERIC
    if not sample:
        return {"fields": {}, "ambiguities": [], "contradictions": [], "follow_up_questions": [],
                "red_flags": [], "languages_detected": []}
    has = lambda item: item.get("needs", "").lower() in t
    strip = lambda item: {k: v for k, v in item.items() if k != "needs"}
    return {
        "fields": {k: {"value": v, "quote": q, "certainty": c}
                   for k, (needs, v, q, c) in sample["fields"].items() if needs.lower() in t},
        "ambiguities": [strip(a) for a in sample["ambiguities"] if has(a)],
        "contradictions": [strip(c) for c in sample["contradictions"] if has(c)],
        "follow_up_questions": [strip(q) for q in sample["follow_up_questions"] if has(q)],
        "red_flags": [strip(r) for r in sample["red_flags"] if has(r)],
        "languages_detected": sample["languages_detected"],
    }


def is_demo_patient(patient_name: str) -> bool:
    return _sample_for(patient_name) is not None


_LABELS = [("presenting_complaint", "Presenting complaint"), ("location", "Location"), ("onset", "Onset"),
           ("duration", "Duration"), ("severity", "Severity"), ("associated_symptoms", "Associated symptoms"),
           ("history", "Relevant history"), ("medications", "Medications"), ("allergies", "Allergies")]

_VITALS = [("bp_systolic", "BP systolic", "mmHg"), ("bp_diastolic", "BP diastolic", "mmHg"), ("pulse", "Pulse", "bpm"),
           ("spo2", "SpO2", "%"), ("temperature", "Temp", "C"), ("resp_rate", "Resp rate", "/min"),
           ("glucose", "Glucose", "mg/dL"), ("pain_score", "Pain", "/10")]


def summarise(payload: dict) -> str:
    """Handover summary built directly from the encounter data (no model)."""
    p = payload.get("patient") or {}
    fields = payload.get("fields") or {}
    lines = [f"[{SAMPLE_NOTE}]", "",
             f"Patient: {p.get('name', '')}, {p.get('age', '')} {p.get('gender', '')}, prefers {p.get('language', '')}".strip(),
             f"Reason at reception: {payload.get('chief_complaint_at_reception') or '-'}", ""]
    for key, label in _LABELS:
        f = fields.get(key) or {}
        if f.get("value"):
            lines.append(f"{label}: {f['value']} [{f.get('source', 'AI-extracted, unconfirmed')}]")
    vitals = payload.get("vitals_nurse_measured") or {}
    shown = [f"{label} {vitals[k]}{unit}" for k, label, unit in _VITALS if vitals.get(k) not in (None, "")]
    lines += ["", "Vitals [nurse-measured]: " + (", ".join(shown) if shown else "not recorded")]
    flags = payload.get("red_flags") or []
    lines += ["", "Red flags: " + ("; ".join(flags) if flags else "none recorded")]
    issues = list(payload.get("open_follow_ups") or [])
    issues += [a.get("issue", "") for a in payload.get("ambiguities") or [] if a.get("issue")]
    issues += [c.get("description", "") for c in payload.get("contradictions") or [] if not c.get("resolved")]
    issues += [f"Incomplete capture: {s}" for s in payload.get("incomplete_segments") or []]
    lines += ["", "Open issues:"] + ([f"- {i}" for i in issues] if issues else ["- none"])
    return "\n".join(lines)


def patient_summary(clinical_summary: str, language: str, urgent: bool) -> str:
    """Plain take-home note (English only without a model)."""
    note = ("Thank you for talking with us today. The nurse has written down what you told us and measured your vitals. "
            "A doctor will now look at this information.")
    if urgent:
        note += " A doctor has been asked to see you quickly."
    return f"[{SAMPLE_NOTE} Shown in English; with an AI key it is written in {language}.]\n\n{note}"
