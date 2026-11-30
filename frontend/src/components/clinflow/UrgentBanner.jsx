import { Siren, Mail } from "lucide-react";
import { fmtTime } from "@/lib/api";

const emailText = (s) => {
  if (!s) return null;
  if (s === "sent") return "Alert email sent";
  if (s === "sending") return "Sending alert email…";
  if (s === "no_recipient") return "No alert email recipient configured";
  return `Alert email not delivered (${s.replace("failed: ", "")})`;
};

export const UrgentBanner = ({ urgent, action }) => {
  if (!urgent?.flagged) return null;
  return (
    <div data-testid="urgent-banner" className="urgent-pulse flex flex-col gap-3 rounded-xl border border-red-300 bg-red-600 p-4 text-white md:flex-row md:items-center">
      <Siren className="h-6 w-6 shrink-0" />
      <div className="flex-1">
        <div className="text-sm font-semibold uppercase tracking-wide">Urgent clinician review triggered · {fmtTime(urgent.at)}</div>
        <ul className="mt-1 list-disc pl-5 text-sm text-white/90">
          {(urgent.reasons || []).map((r) => <li key={r}>{r}</li>)}
        </ul>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-white/80">
          <span>Pinned to doctor dashboard without waiting for validation.</span>
          {urgent.email_status && <span className="inline-flex items-center gap-1" data-testid="urgent-email-status"><Mail className="h-3 w-3" />{emailText(urgent.email_status)}</span>}
          {urgent.acknowledged && <span data-testid="urgent-acknowledged">Acknowledged by {urgent.ack_by}</span>}
        </div>
      </div>
      {action}
    </div>
  );
};
