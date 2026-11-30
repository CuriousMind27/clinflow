import json
import os
import re
import uuid


class KeyNotSet(RuntimeError):
    """Raised when no LLM key is configured, so the API can say so clearly."""

MODEL = ("openai", "gpt-6-luna")

FIELDS = ["presenting_complaint", "location", "onset", "duration", "severity",
          "associated_symptoms", "history", "medications", "allergies"]

EXTRACT_SYSTEM = """You are ClinFlow's clinical documentation assistant for Indian hospitals.
You read nurse-patient conversation transcripts that may mix Kannada, Tamil, Hindi and English,
in native script or romanised, with colloquial speech and code-switching.
You DO NOT diagnose, prescribe or give treatment advice. You only structure what was said.
Rules:
- Write extracted values in clear clinical English, but keep the patient's original words in "quote".
- Never guess. If information is uncertain, self-corrected, hesitant or conflicting, set certainty to
  "ambiguous", describe exactly what was said in value (e.g. "15 or 50 minutes ago - unclear"), and add an ambiguity entry.
- If information was not mentioned, value "" and certainty "missing".
- Report contradictions between statements.
- Follow-up questions must be specific to this conversation, short, and include a natural phrasing
  in the patient's language (romanised is fine) in "patient_phrasing".
- red_flags: only potentially serious symptoms needing urgent clinician review (e.g. chest pain with
  arm pain or breathlessness, neck stiffness with fever, neurological deficit, bladder/bowel loss with back pain).
Return ONLY JSON with this shape:
{"fields": {"<field>": {"value": "", "quote": "", "certainty": "clear|ambiguous|missing"}},
 "ambiguities": [{"field": "", "quote": "", "issue": ""}],
 "contradictions": [{"description": "", "quotes": [""]}],
 "follow_up_questions": [{"question": "", "patient_phrasing": "", "reason": "", "field": ""}],
 "red_flags": [{"flag": "", "quote": ""}],
 "languages_detected": [""]}
Fields: """ + ", ".join(FIELDS)

SUMMARY_SYSTEM = """You write concise nurse-to-doctor handover summaries for Indian OPD/PHC settings.
Use only the information provided. Do not diagnose, prescribe or speculate.
Mark each statement's source in brackets: [patient-reported], [nurse-measured], [nurse-entered], [AI-extracted, unconfirmed].
Explicitly list unresolved or uncertain items under "Open issues". Plain text, short labelled sections:
Patient, Presenting complaint, History of presenting complaint, Associated symptoms, Relevant history,
Medications / Allergies, Vitals, Red flags, Open issues."""


async def _ask(system: str, prompt: str) -> str:
    key = os.environ.get("EMERGENT_LLM_KEY", "").strip()
    if not key:
        raise KeyNotSet("EMERGENT_LLM_KEY is not set")
    from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone
    chat = LlmChat(api_key=key, session_id=str(uuid.uuid4()),
                   system_message=system).with_model(*MODEL)
    out = []
    async for ev in chat.stream_message(UserMessage(text=prompt)):
        if isinstance(ev, TextDelta):
            out.append(ev.content)
        elif isinstance(ev, StreamDone):
            break
    return "".join(out)


def _parse_json(text: str) -> dict:
    match = re.search(r"\{.*\}", text, re.S)
    if not match:
        raise ValueError("No JSON in model response")
    return json.loads(match.group(0))


async def extract(transcript: str, language: str, nurse_fields: dict, answered: list) -> dict:
    prompt = (f"Preferred language: {language}\n\nTranscript (speaker-labelled where known):\n{transcript}\n\n"
              f"Nurse-confirmed facts (do not contradict, do not re-ask): {json.dumps(nurse_fields, ensure_ascii=False)}\n"
              f"Already answered follow-ups: {json.dumps(answered, ensure_ascii=False)}")
    return _parse_json(await _ask(EXTRACT_SYSTEM, prompt))


PATIENT_SYSTEM = """You rewrite a nurse's clinical handover summary as a short note for the patient to take home.
Write it in the requested language using that language's own script (Kannada script, Tamil script, Devanagari for Hindi).
Use everyday words a person with primary schooling understands; avoid medical jargon. 4 to 6 short sentences, plain text, no headings or bullets.
Cover only: what the patient told us, what the nurse measured (numbers as written), and that the doctor will now review this.
If urgent review is flagged, say that a doctor has been asked to see them quickly.
Do NOT name or suggest a diagnosis, do NOT mention medicines or treatment advice, do NOT say whether it is serious or not serious,
and do NOT add anything that is not in the summary. Leave out items marked uncertain or unconfirmed."""


async def patient_summary(clinical_summary: str, language: str, urgent: bool) -> str:
    prompt = f"Language: {language}\nUrgent review flagged: {'yes' if urgent else 'no'}\n\nClinical summary:\n{clinical_summary}"
    return (await _ask(PATIENT_SYSTEM, prompt)).strip()


async def summarise(payload: dict) -> str:
    return (await _ask(SUMMARY_SYSTEM, json.dumps(payload, ensure_ascii=False, indent=1))).strip()
