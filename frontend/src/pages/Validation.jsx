import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, XCircle, AlertTriangle, Undo2, Printer, Loader2 } from "lucide-react";
import { useEncounter } from "@/hooks/useEncounter";
import { errMsg, fmtTime } from "@/lib/api";
import { clearLocal } from "@/lib/outbox";
import { UrgentBanner } from "@/components/clinflow/UrgentBanner";
import { FieldsView, VitalsView, InterruptionsView } from "@/components/clinflow/RecordViews";
import { TranscriptList } from "@/components/workspace/Transcript";
import { Fold } from "@/components/workspace/Fold";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

const lastChange = (e) => [e.analysis?.at, e.vitals?.entered_at, ...Object.values(e.fields || {}).map((f) => f.updated_at)].filter(Boolean).sort().pop() || "";

function Checks({ checks }) {
  if (!checks) return null;
  return (
    <div className="space-y-2" data-testid="validation-checks">
      {checks.blockers.map((b) => <p key={b} className="flex items-start gap-2 text-sm text-red-700" data-testid="validation-blocker"><XCircle className="mt-0.5 h-4 w-4 shrink-0" />{b}</p>)}
      {checks.warnings.map((w) => <p key={w} className="flex items-start gap-2 text-sm text-amber-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{w}</p>)}
      {checks.ready && <p className="flex items-center gap-2 text-sm font-medium text-emerald-700" data-testid="validation-ready"><CheckCircle2 className="h-4 w-4" />Everything needed is here</p>}
    </div>
  );
}

export default function Validation() {
  const { id } = useParams();
  const nav = useNavigate();
  const { api, enc, error, act, busy } = useEncounter(id);
  const [checks, setChecks] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [sum, setSum] = useState("");
  const [note, setNote] = useState("");
  const [showRecord, setShowRecord] = useState(false);
  const drafted = useRef(false);
  const locked = !!enc && (!!enc.validation || ["completed", "referred"].includes(enc.status));
  const loadChecks = useCallback(() => api.get(`/encounters/${id}/checks`).then((r) => setChecks(r.data)).catch((e) => toast.error(errMsg(e))), [api, id]);
  useEffect(() => { if (enc) loadChecks(); }, [enc, loadChecks]);
  useEffect(() => { setSum(enc?.summary?.text || ""); }, [enc?.summary?.text]);
  useEffect(() => { setNote(enc?.patient_summary?.text || ""); }, [enc?.patient_summary?.text]);

  // Drafts the doctor summary and the patient note once, unless the nurse already rewrote them.
  useEffect(() => {
    if (!enc || locked || drafted.current) return;
    drafted.current = true;
    (async () => {
      let e = enc;
      const changed = lastChange(e);
      if (changed && (!e.summary || (!e.summary.edited && e.summary.generated_at < changed))) e = (await act("draft", (a) => a.post(`/encounters/${id}/summary`))) || e;
      const s = e.summary, ps = e.patient_summary;
      if (s && (!ps || (!ps.edited && ps.generated_at < (s.edited_at || s.generated_at)))) await act("draft", (a) => a.post(`/encounters/${id}/patient-summary`));
    })();
  }, [enc, locked, act, id]);

  if (error) return <p className="text-red-700">{error}</p>;
  if (!enc) return <p className="text-muted-foreground">Loading…</p>;

  const saveTexts = async () => {
    if (sum.trim().length >= 10 && sum !== (enc.summary?.text || "") && !(await act("save", (a) => a.patch(`/encounters/${id}/summary`, { text: sum })))) return false;
    if (note.trim().length >= 10 && note !== (enc.patient_summary?.text || "") && !(await act("save", (a) => a.patch(`/encounters/${id}/patient-summary`, { text: note })))) return false;
    return true;
  };
  const validate = async () => {
    if (!(await saveTexts())) return;
    const r = await act("validate", (a) => a.post(`/encounters/${id}/validate`, { confirm }), "Handed over to the doctor");
    if (r) { clearLocal(id); nav("/app/nurse"); }
  };
  const drafting = busy === "draft";

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center gap-3">
        <Link to={locked ? "/app/nurse" : `/app/nurse/encounter/${id}`} className="text-navy hover:text-teal" data-testid="validation-back-btn"><ArrowLeft className="h-5 w-5" /></Link>
        <div>
          <h1 className="font-display text-2xl font-semibold text-navy">{locked ? "Handover" : "Review and hand over"}</h1>
          <div className="text-xs text-muted-foreground" data-testid="validation-status">{enc.patient.name} · {enc.patient.age} {enc.patient.gender} · <span className="font-mono">{enc.token}</span></div>
        </div>
      </div>
      <UrgentBanner urgent={enc.urgent} />
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-border bg-white p-5" data-testid="validation-summary">
            <h2 className="font-semibold text-navy">Summary for the doctor</h2>
            <p className="mb-2 mt-0.5 text-xs text-muted-foreground">{drafting && !enc.summary ? "ClinFlow is writing this…" : enc.summary ? (enc.summary.edited ? "Written by ClinFlow, corrected by nurse" : "Written by ClinFlow. Change anything that is not right.") : "Write the summary here."}</p>
            <Textarea value={sum} onChange={(e) => setSum(e.target.value)} onBlur={saveTexts} rows={12} disabled={locked} className="font-sans text-sm" data-testid="summary-editor" />
          </section>
          <section className="rounded-2xl border border-border bg-white p-5" data-testid="validation-patient-summary">
            <h2 className="font-semibold text-navy">Note for the patient · {enc.patient.language}</h2>
            <p className="mb-2 mt-0.5 text-xs text-muted-foreground">{locked && !enc.patient_summary ? "None was added." : drafting && enc.summary && !enc.patient_summary ? "ClinFlow is writing this…" : "AI-translated. Read it and correct anything wrong. Not a diagnosis or advice."}</p>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} onBlur={saveTexts} rows={5} disabled={locked} lang={enc.patient.language} className="font-sans text-sm" data-testid="patient-summary-text" />
          </section>
        </div>
        <section className="h-fit rounded-2xl border border-border bg-white p-5" data-testid="validation-panel">
          {locked ? (
            <div className="space-y-3 text-sm text-navy" data-testid="validation-done">
              <p className="flex items-center gap-2 font-medium text-emerald-700"><CheckCircle2 className="h-4 w-4" />Checked by {enc.validation?.by} at {fmtTime(enc.validation?.at)}</p>
              <Button className="w-full bg-navy" asChild data-testid="validation-print-handover-btn"><Link to={`/print/handover/${id}`}><Printer className="mr-2 h-4 w-4" />Print</Link></Button>
              {enc.status === "validated" && <Button variant="ghost" className="w-full" onClick={async () => { const r = await act("reopen", (a) => a.post(`/encounters/${id}/reopen`), "Re-opened"); if (r) nav(`/app/nurse/encounter/${id}`); }} data-testid="reopen-btn"><Undo2 className="mr-2 h-4 w-4" />Re-open to correct</Button>}
            </div>
          ) : (
            <>
              {drafting ? <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="drafting-status"><Loader2 className="h-4 w-4 animate-spin text-teal" />ClinFlow is preparing the handover…</p> : <Checks checks={checks} />}
              {checks && !checks.ready && !drafting && <Button variant="outline" className="mt-4 w-full" asChild data-testid="reopen-voice-btn"><Link to={`/app/nurse/encounter/${id}`}>Go back and finish these</Link></Button>}
              <label className="mt-5 flex items-start gap-2 text-sm text-navy"><Checkbox checked={confirm} onCheckedChange={(v) => setConfirm(!!v)} className="mt-0.5" data-testid="validation-confirm-checkbox" />I have checked the details, vitals, summary and patient note with the patient, and they are accurate.</label>
              <Button onClick={validate} disabled={!confirm || !checks?.ready || !!busy} className="mt-4 h-12 w-full bg-teal text-base hover:bg-teal-600" data-testid="validate-handover-btn">{busy === "validate" ? "Handing over…" : "Hand over to doctor"}</Button>
              <p className="mt-3 text-xs text-muted-foreground">Your check confirms everything ClinFlow understood. Nothing reaches the doctor as complete without it.</p>
            </>
          )}
        </section>
      </div>
      <Fold title="Full record" hint="conversation, details, vitals" open={showRecord} onToggle={() => setShowRecord(!showRecord)} testId="fold-record">
        <div className="grid gap-6 lg:grid-cols-2">
          <div data-testid="validation-transcript"><h3 className="mb-2 text-sm font-semibold text-navy">Conversation</h3><TranscriptList segments={enc.segments} readOnly /></div>
          <div className="space-y-5">
            <div data-testid="validation-fields"><h3 className="mb-2 text-sm font-semibold text-navy">Details</h3><FieldsView fields={enc.fields} /></div>
            <div><h3 className="mb-2 text-sm font-semibold text-navy">Vitals</h3><VitalsView vitals={enc.vitals} /></div>
            {enc.follow_ups.length > 0 && <div><h3 className="mb-2 text-sm font-semibold text-navy">Questions asked</h3>{enc.follow_ups.map((f) => <p key={f.id} className="text-sm text-navy">• {f.question}: <span className={f.status === "open" ? "font-semibold text-red-700" : "text-muted-foreground"}>{f.status === "open" ? "not answered" : f.status === "answered" ? `“${f.answer}”` : "skipped"}</span></p>)}</div>}
            {enc.interruptions?.length > 0 && <div><h3 className="mb-2 text-sm font-semibold text-navy">Capture problems</h3><InterruptionsView items={enc.interruptions} /></div>}
          </div>
        </div>
      </Fold>
    </div>
  );
}
