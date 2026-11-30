# ClinFlow

Voice-first clinical intake for Indian OPD/PHC settings. Reception registers a patient, the nurse
captures the multilingual (Kannada / Tamil / Hindi / English) conversation and vitals, AI structures
it into clinical fields with ambiguities and follow-up questions, and the doctor receives a validated
handover summary. Urgent red flags are escalated.

**Stack:** React (CRA + Tailwind + shadcn/ui) · FastAPI · MongoDB

## Run with Docker (one command)

```bash
docker compose up --build
```

Then open **http://localhost:3000**.

- No `.env` file and no API keys are needed to start the app.
- Sign-in is a demo sign-in: pick a role (Reception, Nurse, Doctor) and a name.
- AI extraction / summaries need `EMERGENT_LLM_KEY`. Without it, those actions show
  "AI key not set" and you can complete the fields manually.

### Optional keys

```bash
cp backend/.env.example backend/.env   # then edit the values
docker compose up --build
```

## Project layout

| Path | What it is |
| --- | --- |
| `backend/server.py` | FastAPI API: patients, encounters, vitals, validation, handover, urgent flags |
| `backend/clinical_ai.py` | LLM prompts for extraction, clinician summary and patient take-home note |
| `backend/emailer.py` | Urgent-review email alerts (optional) |
| `frontend/src/pages` | Reception, Nurse dashboard, Voice workspace, Validation, Doctor dashboard, Print handover |
| `frontend/src/components/workspace` | Mic capture, transcript, extraction panel, follow-ups, vitals form |
| `docker-compose.yml` | MongoDB + backend + frontend (nginx on port 3000, proxies `/api` to the backend) |

## Run without Docker

```bash
cd backend && pip install -r requirements.txt && uvicorn server:app --port 8001
cd frontend && cp .env.example .env && yarn install && yarn start
```
(Requires a local MongoDB on `mongodb://localhost:27017`.)
