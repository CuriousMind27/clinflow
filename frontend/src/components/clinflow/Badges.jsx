import { AlertTriangle, Sparkles, UserRound, Activity, PenLine } from "lucide-react";
import { STATUS_META } from "@/lib/constants";

export const StatusBadge = ({ status, testId }) => {
  const m = STATUS_META[status] || { label: status, cls: "" };
  return (
    <span data-testid={testId || `status-${status}`} className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${m.cls}`}>
      {m.label}
    </span>
  );
};

export const LangBadge = ({ lang }) => (
  <span className="rounded-md bg-navy-50 px-2 py-0.5 text-xs font-medium text-navy">{lang}</span>
);

// Distinguishes AI suggestions, nurse confirmations and nurse entries.
export const ProvenanceBadge = ({ field }) => {
  if (!field || (field.source === "ai" && !field.value)) return null;
  if (field.source === "nurse")
    return <Tag cls="bg-navy text-white" icon={PenLine} label="Nurse-entered" />;
  if (field.status === "confirmed")
    return <Tag cls="bg-teal-50 text-teal-600 border border-teal/40" icon={Sparkles} label="AI-extracted · nurse-confirmed" />;
  return <Tag cls="border border-dashed border-amber-400 bg-amber-50 text-amber-800" icon={Sparkles} label="AI suggestion · unconfirmed" />;
};

export const PatientSaid = ({ quote }) =>
  quote ? (
    <p className="mt-1 flex items-start gap-1 text-xs italic text-muted-foreground">
      <UserRound className="mt-0.5 h-3 w-3 shrink-0" /> Patient said: “{quote}”
    </p>
  ) : null;

export const MeasuredTag = () => <Tag cls="bg-navy-50 text-navy" icon={Activity} label="Nurse-measured" />;

export const AmbiguousTag = () => <Tag cls="bg-red-50 text-red-700 border border-red-200" icon={AlertTriangle} label="Ambiguous — clarify" />;

const Tag = ({ cls, icon: Icon, label }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>
    <Icon className="h-3 w-3" /> {label}
  </span>
);
