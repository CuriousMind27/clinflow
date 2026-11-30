export const LANGUAGES = ["Kannada", "Tamil", "Hindi", "English", "Mixed"];

export const STATUS_META = {
  waiting: { label: "Waiting", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  in_intake: { label: "In voice intake", cls: "bg-teal-50 text-teal-800 border-teal-200" },
  recovery_required: { label: "Recovery required", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  validated: { label: "Handed over", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  in_consultation: { label: "With doctor", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  completed: { label: "Completed", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  referred: { label: "Referred", cls: "bg-violet-50 text-violet-800 border-violet-200" },
};

export const FIELD_LABELS = {
  presenting_complaint: "Presenting complaint",
  location: "Location",
  onset: "Onset",
  duration: "Duration",
  severity: "Severity",
  associated_symptoms: "Associated symptoms",
  history: "Relevant medical history",
  medications: "Medications",
  allergies: "Allergies",
};

export const FIELD_KEYS = Object.keys(FIELD_LABELS);

export const INTERRUPT_REASONS = {
  mic_disconnected: "Microphone disconnected",
  network_failure: "Network failure",
  wispr_unavailable: "Wispr Flow unavailable",
  app_restart: "Device / app restarted",
  nurse_interrupted: "Nurse interrupted",
  poor_audio: "Poor audio / overlapping speakers",
};

export const SOURCE_LABEL = {
  wispr_dictation: "Wispr Flow dictation",
  demo_simulation: "Demo simulation",
  typed: "Typed",
  clarification: "Follow-up answer",
};

export const VITALS = [
  { key: "bp_systolic", label: "BP systolic", unit: "mmHg", lo: 90, hi: 179 },
  { key: "bp_diastolic", label: "BP diastolic", unit: "mmHg", lo: 50, hi: 109 },
  { key: "pulse", label: "Pulse", unit: "bpm", lo: 50, hi: 119 },
  { key: "spo2", label: "SpO₂", unit: "%", lo: 92, hi: 100 },
  { key: "temperature", label: "Temp", unit: "°C", lo: 35, hi: 38.4, step: "0.1" },
  { key: "resp_rate", label: "Resp. rate", unit: "/min", lo: 10, hi: 24 },
  { key: "glucose", label: "Glucose", unit: "mg/dL", lo: 70, hi: 199 },
  { key: "pain_score", label: "Pain", unit: "/10", lo: 0, hi: 6 },
];
