import { useState } from "react";
import { Check, Pencil, AlertTriangle } from "lucide-react";
import { FIELD_KEYS, FIELD_LABELS } from "@/lib/constants";
import { ProvenanceBadge, PatientSaid } from "@/components/clinflow/Badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const isUnclear = (f) => f?.certainty === "ambiguous" && f?.status === "suggested";

function FieldRow({ k, f, issue, onUpdate }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(f?.value || "");
  const unclear = isUnclear(f) || !!issue;
  return (
    <div className={unclear ? "rounded-xl border border-amber-300 bg-amber-50/60 p-3" : "border-b border-border py-2.5 last:border-0"} data-testid={`field-${k}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{FIELD_LABELS[k]}</span>
            {!unclear && <ProvenanceBadge field={f} />}
          </div>
          {editing ? (
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); onUpdate({ [k]: { action: "edit", value: val } }); setEditing(false); }}>
              <Input autoFocus value={val} onChange={(e) => setVal(e.target.value)} data-testid={`field-input-${k}`} />
              <Button size="sm" type="submit" data-testid={`field-save-${k}`}>Save</Button>
            </form>
          ) : (
            <p className={`mt-0.5 text-sm ${f?.value ? "text-navy" : "italic text-muted-foreground"}`} data-testid={`field-value-${k}`}>{f?.value || "Not mentioned"}</p>
          )}
          {issue && <p className="mt-1 text-xs text-amber-900">{issue}</p>}
          {unclear && <PatientSaid quote={f?.quote} />}
        </div>
        {!editing && (
          <div className="flex shrink-0 gap-1">
            {unclear && f?.value && <Button size="sm" variant="outline" className="h-8 bg-white" onClick={() => onUpdate({ [k]: { action: "confirm" } })} data-testid={`field-confirm-${k}`}><Check className="mr-1 h-3.5 w-3.5" />Correct as is</Button>}
            <Button size="sm" variant="ghost" className="h-8 px-2" aria-label={`Change ${FIELD_LABELS[k]}`} onClick={() => { setVal(f?.value || ""); setEditing(true); }} data-testid={`field-edit-${k}`}><Pencil className="h-3.5 w-3.5" />{unclear && <span className="ml-1">Change</span>}</Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Contradiction({ c, onResolve }) {
  const [res, setRes] = useState("");
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-3 text-sm" data-testid={`contradiction-${c.id}`}>
      <div className="flex items-start gap-1 font-medium text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{c.description}</div>
      {(c.quotes || []).map((q) => <p key={q} className="mt-1 text-xs italic text-amber-800">“{q}”</p>)}
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (res.trim().length > 1) onResolve(c.id, res); }}>
        <Input value={res} onChange={(e) => setRes(e.target.value)} placeholder="What did the patient clarify?" className="h-9 bg-white" data-testid={`contradiction-input-${c.id}`} />
        <Button size="sm" type="submit" className="h-9" disabled={res.trim().length < 2} data-testid={`contradiction-resolve-${c.id}`}>Save</Button>
      </form>
    </div>
  );
}

// Only the items ClinFlow could not settle on its own.
export const unclearItems = (enc) => {
  const issues = Object.fromEntries((enc.ambiguities || []).map((a) => [a.field, a.issue]));
  const keys = FIELD_KEYS.filter((k) => isUnclear(enc.fields?.[k]) || (issues[k] && enc.fields?.[k]?.status === "suggested"));
  return { keys, issues, contradictions: (enc.contradictions || []).filter((c) => !c.resolved) };
};

export function Unclear({ enc, onUpdate, onResolve }) {
  const { keys, issues, contradictions } = unclearItems(enc);
  if (!keys.length && !contradictions.length) return null;
  return (
    <div className="space-y-2" data-testid="ambiguity-list">
      <div className="text-xs font-semibold uppercase tracking-wide text-amber-800">Unclear · please check with the patient</div>
      {keys.map((k) => <FieldRow key={`${k}-${enc.fields?.[k]?.updated_at}`} k={k} f={enc.fields?.[k]} issue={issues[k]} onUpdate={onUpdate} />)}
      {contradictions.map((c) => <Contradiction key={c.id} c={c} onResolve={onResolve} />)}
    </div>
  );
}

export function Understood({ enc, onUpdate }) {
  const { keys } = unclearItems(enc);
  return (
    <div data-testid="extraction-panel">
      {FIELD_KEYS.filter((k) => !keys.includes(k)).map((k) => <FieldRow key={`${k}-${enc.fields?.[k]?.updated_at}`} k={k} f={enc.fields?.[k]} onUpdate={onUpdate} />)}
    </div>
  );
}
