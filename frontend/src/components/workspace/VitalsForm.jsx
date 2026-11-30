import { useState } from "react";
import { Mic } from "lucide-react";
import { VITALS } from "@/lib/constants";
import { fmtTime } from "@/lib/api";
import { parseVitals } from "@/lib/vitalsSpeech";
import { MeasuredTag } from "@/components/clinflow/Badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const init = (v) => Object.fromEntries(VITALS.map((x) => [x.key, v?.[x.key] ?? ""]));
const outOfRange = (x, val) => val !== "" && (Number(val) < x.lo || Number(val) > x.hi);

export function VitalsForm({ vitals, onSave, busy }) {
  const [f, setF] = useState(init(vitals));
  const [spoken, setSpoken] = useState("");
  const [heard, setHeard] = useState(null);
  const save = () => onSave(Object.fromEntries(VITALS.map((x) => [x.key, f[x.key] === "" ? null : Number(f[x.key])])));
  const onSpoken = (text) => {
    setSpoken(text);
    const r = parseVitals(text);
    setHeard(text.trim() ? r : null);
    setF((cur) => ({ ...cur, ...r.values }));
  };
  const filled = heard ? Object.keys(heard.values) : [];
  return (
    <div className="space-y-3" data-testid="vitals-form">
      <div className="flex items-center gap-2 rounded-xl border border-teal/40 bg-teal-50/60 px-3">
        <Mic className="h-4 w-4 shrink-0 text-teal-600" />
        <Input value={spoken} onChange={(e) => onSpoken(e.target.value)} placeholder="Click here and say the vitals, e.g. BP 120 over 80, pulse 78, oxygen 98, temperature 37.2" className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" data-testid="vitals-spoken-input" />
      </div>
      {heard && (
        <p className={`text-xs ${filled.length ? "text-teal-600" : "text-amber-700"}`} data-testid="vitals-spoken-status">
          {filled.length ? `Filled ${filled.length} box${filled.length > 1 ? "es" : ""} from what you said. Check them against your readings, then save.` : "No vitals recognised yet. Say the name before each number, like “pulse 78”."}
          {heard.notes.map((n) => <span key={n}> {n}.</span>)}
        </p>
      )}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <MeasuredTag />
        {vitals?.entered_at && <span data-testid="vitals-saved-info">Recorded by {vitals.entered_by} · {fmtTime(vitals.entered_at)}</span>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {VITALS.map((x) => (
          <label key={x.key} className={`rounded-xl border p-3 ${outOfRange(x, f[x.key]) ? "border-red-300 bg-red-50" : filled.includes(x.key) ? "border-teal bg-teal-50/60" : "border-border bg-white"}`}>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{x.label}</span>
            <div className="mt-1 flex items-baseline gap-1">
              <Input type="number" step={x.step || "1"} value={f[x.key]} onChange={(e) => setF({ ...f, [x.key]: e.target.value })} className="h-8 border-0 bg-transparent p-0 text-lg font-semibold text-navy shadow-none focus-visible:ring-0" data-testid={`vital-${x.key}`} />
              <span className="text-xs text-muted-foreground">{x.unit}</span>
            </div>
          </label>
        ))}
      </div>
      <Button onClick={save} disabled={busy === "vitals"} className="bg-navy" data-testid="vitals-save-btn">{busy === "vitals" ? "Saving…" : "Save vitals"}</Button>
    </div>
  );
}
