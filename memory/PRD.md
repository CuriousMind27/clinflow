# ClinFlow — PRD

## Original problem statement
ClinFlow — AI App Builder Master Prompt. Tagline: "Bridging patient conversations and clinical decisions." A voice-first clinical intelligence platform for Indian hospitals, clinics and PHCs. Wispr Flow is the designated voice layer. It is not an HMS. Workflow: Capture → Understand → Clarify → Recover → Structure → Validate → Handover. Roles: Receptionist (register/search, preferred language, create encounter → nurse queue), Nurse (primary: voice intake, transcripts, extracted symptoms, AI follow-ups, vitals, correct/validate summaries, recover interrupted encounters), Doctor (validated handovers, summaries, transcripts, vitals, sources, observations, status). Support Kannada, Tamil, Hindi, English and mixed-language speech; keep the original transcript. Extract complaint, location, onset, duration, severity, associated symptoms, history, medications, allergies. Flag ambiguity (e.g. "15... maybe 50 minutes ago") and never guess. Separate patient-reported, nurse-entered and AI-suggested information. Three capture methods (Wispr voice, editable text, structured manual entry), with autosave, recovery, offline sync without duplicates, and honest flagging of lost segments. Nurse validation is required before a routine handover. Serious symptoms trigger immediate clinician review. No autonomous diagnosis or prescribing. Five screens: Reception, Nurse Dashboard, Voice Workspace, Recovery & Validation, Doctor Dashboard. Palette: Navy #12334A, Teal #159B91, Mist #EAF4F3. Synthetic patients: Rajesh Kumar 56 Kannada (chest), Lakshmi Devi 32 Tamil (fever/headache), Mohammed Imran 27 Hindi (low back pain). Be honest about integrations.

User choices: Wispr Flow dictation plus a labelled demo mode; GPT 6 Luna; real login per role (email + Google); an urgent alert on the doctor dashboard plus a real email. No admin or clinician email was given (defaults are used).

## Architecture
- Backend: FastAPI + MongoDB (server.py, clinical_ai.py on gpt-6-luna via emergentintegrations, emailer.py using Emergent-managed Resend, clerk_auth.py)
- Auth: Emergent-managed Clerk. Roles admin/doctor/nurse/receptionist/pending live in `users`. New sign-ups start as pending. If ADMIN_EMAIL is empty, the first real verified user becomes admin.
- Frontend: React (JS, not TS, because of the template), shadcn, Tailwind. localStorage outbox and draft give device persistence, and the server dedupes segments by client_id.

## Implemented (2026-11-25)
- Reception: search, register, create encounter (fast-track), duplicate guard
- Nurse dashboard: KPIs and tabs for queue, active, needs recovery and handed over
- Voice workspace: Wispr dictation box (4s autosave), clearly labelled SIMULATED demo conversations, typed input, manual entry, segment correction that keeps the original, interruption reasons, recovery banner (voice/text/manual), device-draft recovery, offline notice
- AI extraction with provenance, ambiguity and contradiction flags, contextual follow-ups (answers are added to the transcript), vitals with range flags, AI summary
- Urgent pathway: rule-based and AI red flags on segment save, vitals, extraction or manual escalation. The case is pinned on the doctor dashboard before validation and an email goes to URGENT_ALERT_EMAIL or the admins.
- Validation: blockers checklist, explicit confirmation, lock and reopen
- Doctor: urgent marquee and acknowledgement, summary, structured view, transcript, observations, in consultation / complete / refer (closing needs validation)
- Admin: staff roles page, reset of the demo patients

## Implemented (2026-11-26)
- Printable one-page A4 handover sheet at /print/handover/:id (nurse, doctor and admin; validated encounters only). It covers the patient, validation, urgent flags, vitals, source-attributed fields, the summary, clarifications, interruptions, doctor observations and signature lines. Print / Save as PDF uses the browser, and the sheet auto-shrinks to fit one page. It opens from the doctor detail view and the validation page.

## Implemented (2026-11-29)
- Patient-language summary: on the validation page the nurse generates a short plain-language note in the patient's preferred language (POST/PATCH /api/encounters/:id/patient-summary, clinical_ai.patient_summary), reads and edits it, and it prints in a box at the bottom of the handover sheet labelled "AI-translated, checked by nurse, not a diagnosis". Locked after validation. Validation shows a warning if it is missing or older than the clinical summary. Self-tested with curl and one screenshot (Tamil); not run through the testing agent; Kannada and Hindi output not checked.
- ADMIN_EMAIL / URGENT_ALERT_EMAIL hold placeholders (admin@clinflow.example, clinician@clinflow.example) at the user's request. Addresses ending in .example are ignored by server.py `_real_emails`, so behaviour is unchanged: first verified sign-up is admin, urgent emails go to admins.

## Implemented (2026-11-29, later)
- Large-print patient slip: /print/handover/:id?slip=1 (PatientSlip.jsx) prints only the patient-language note in 24px type with a tear line. Opens from the validation page and from a toggle on the print page. Screenshot-checked in Hindi only.
- LOGIN REMOVED at the user's request ("for now"). server.py `current_member` no longer checks a Clerk session: it trusts the `X-ClinFlow-Role` header (receptionist | nurse | doctor), sent by lib/api.js from a role picker in the header (lib/me.js, localStorage). Anyone with the URL can read and change patient data. Role restrictions still apply per chosen role but are not a security control. Admin is not selectable, so Staff & roles and "Reset demo patients" are unreachable. Clerk code is kept but unused (clerk_auth.py, `clerk_member` in server.py, ClerkAuthProvider.jsx, AuthPage.jsx, Pending.jsx, AdminUsers.jsx) so login can be restored.
- Rebrand to the uploaded logo: Brand.jsx uses the logo image (cropped), navy #0A2342, teal #07A38C, blue #4583E2, Poppins headings, Montserrat body. This replaces the original brief's palette (#12334A / #159B91).
- Urgent emails still go to the admin users stored in the `users` collection, since URGENT_ALERT_EMAIL is a placeholder.

## Implemented (2026-11-29, demo sign-in)
- Sign-in screen restored WITHOUT authentication, at the user's request for demo use: /sign-in (pages/SignIn.jsx) asks for a name and role, stored in localStorage (lib/me.js); /app and /print routes redirect there when not signed in; header shows name, role and Sign out. The role picker in the header was removed. Backend `current_member` trusts X-ClinFlow-Role and X-ClinFlow-Name headers (401 without a role). Not a security control: anyone with the URL can sign in as any role.

## Implemented (2026-11-29, lighter nurse UI)
- Nurse home (NurseDashboard.jsx): one list sorted urgent > recovery > in intake > fast-track > waiting; handed-over collapsed. KPI cards and tabs removed.
- Intake (VoiceWorkspace.jsx): single column. Extraction runs automatically 5s after the last saved segment (no Run extraction / Save segment / Generate summary buttons; dictation auto-saves after a 4s pause). Shows one "Ask next" question, an "Unclear" list (only place with Confirm, labelled "Correct as is"), vitals, then collapsed "What ClinFlow understood" and "Conversation". Type instead / manual entry / report capture problem are in the "..." menu; Escalate stays visible; Wispr/Demo toggle stays on the mic panel. Language picker removed (uses patient language); speaker picker removed for dictation (saved as patient).
- Review (Validation.jsx): doctor summary and patient note are drafted automatically on opening (skipped if the nurse edited them), saved on blur and on hand-over; checklist + one "Hand over to doctor" button; full record collapsed; one Print button after hand-over.
- Backend: clear AI-suggested fields no longer block or warn; nurse validation marks them confirmed. Ambiguous fields, open questions, contradictions, vitals and summary still block. analyze re-reads the encounter before merging so nurse edits made meanwhile are kept.
- Doctor and reception screens unchanged (user's choice).

## Implemented (2026-11-29, spoken vitals)
- VitalsForm.jsx has a dictation line above the boxes; lib/vitalsSpeech.js (keyword + number rules, no AI, English vital names only) fills the boxes as text arrives (Wispr Flow types into it, or the nurse types). Filled boxes are highlighted; nothing is saved until the nurse presses Save vitals. Temperatures above 45 are treated as °F and converted, with a visible note. Parser checked on 5 phrases and one browser run; not tested with real Wispr Flow dictation.

## Backlog
- P0 before any real use: restore real login (re-wrap App.js in ClerkAuthProvider, point `current_member` back to `clerk_member`)
- P1: replace the placeholder ADMIN_EMAIL / URGENT_ALERT_EMAIL with real addresses (urgent alerts do NOT reach a named clinician until then)
- P1: an official Wispr Flow API/SDK if one becomes available
- P2: encrypted local storage, audit trail viewer, printable handover, TypeScript migration
