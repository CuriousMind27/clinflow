import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Siren, Stethoscope, CheckCircle2, Printer } from "lucide-react";
import { Link } from "react-router-dom";
import { useApi, errMsg, fmtAgo, fmtTime } from "@/lib/api";
import { StatusBadge, LangBadge } from "@/components/clinflow/Badges";
import { UrgentBanner } from "@/components/clinflow/UrgentBanner";
import { Section, FieldsView, VitalsView, InterruptionsView } from "@/components/clinflow/RecordViews";
import { TranscriptList } from "@/components/workspace/Transcript";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const QueueItem = ({ e, active, onClick }) => {
  const unvalidated = e.urgent?.flagged && !["validated", "in_consultation", "completed", "referred"].includes(e.status);
  return (
    <button onClick={onClick} data-testid={`doctor-queue-item-${e.id}`}
      className={`w-full rounded-xl border-l-4 bg-white p-3 text-left transition-colors ${active ? "ring-2 ring-teal" : "hover:bg-mist-100"} ${e.urgent?.flagged && !e.urgent?.acknowledged ? "urgent-pulse border-l-red-600" : e.urgent?.flagged ? "border-l-red-400" : "border-l-teal"}`}>
      <div className="flex items-center justify-between gap-2"><span className="font-medium text-navy">{e.patient.name}</span><StatusBadge status={e.status} testId={`doctor-queue-status-${e.id}`} /></div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="font-mono">{e.token}</span>{e.patient.age} {e.patient.gender?.[0]}<LangBadge lang={e.patient.language} />{fmtAgo(e.updated_at)}</div>
      {e.urgent?.flagged && <div className="mt-1 flex items-center gap-1 text-xs font-semibold text-red-700"><Siren className="h-3 w-3" />{unvalidated ? "URGENT · not yet nurse-validated" : "Urgent review"}</div>}
    </button>
  );
};

function Detail({ id, onChanged }) {
  const api = useApi();
  const [enc, setEnc] = useState(null);
  const [obs, setObs] = useState("");
  const load = useCallback(() => api.get(`/encounters/${id}`).then((r) => { setEnc(r.data); setObs(r.data.doctor?.observations || ""); }).catch((e) => toast.error(errMsg(e))), [api, id]);
  useEffect(() => { load(); }, [load]);
  if (!enc) return <p className="text-muted-foreground">Loading…</p>;
  const call = async (fn, msg) => { try { const r = await fn(); setEnc(r.data); toast.success(msg); onChanged(); } catch (e) { toast.error(errMsg(e)); } };
  const closed = ["completed", "referred"].includes(enc.status);
  const validated = !!enc.validation;
  return (
    <div className="space-y-4" data-testid="doctor-detail">
      <div className="flex flex-wrap items-center gap-2"><h2 className="font-display text-2xl font-semibold text-navy">{enc.patient.name}</h2><span className="text-sm text-muted-foreground">{enc.patient.age} {enc.patient.gender} · {enc.token}</span><StatusBadge status={enc.status} testId="doctor-detail-status" /></div>
      <UrgentBanner urgent={enc.urgent} action={enc.urgent?.flagged && !enc.urgent.acknowledged && <Button className="bg-white text-red-700 hover:bg-red-50" onClick={() => call(() => api.post(`/encounters/${id}/urgent/ack`), "Alert acknowledged")} data-testid="urgent-ack-btn">Acknowledge</Button>} />
      <div className={`rounded-xl px-4 py-2 text-sm ${validated ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`} data-testid="doctor-validation-state">
        {validated ? <span className="flex flex-wrap items-center gap-2"><CheckCircle2 className="h-4 w-4" />Nurse-validated by {enc.validation.by} at {fmtTime(enc.validation.at)}<Link to={`/print/handover/${id}`} className="ml-auto inline-flex items-center gap-1 font-medium text-navy underline-offset-2 hover:underline" data-testid="doctor-print-handover-btn"><Printer className="h-4 w-4" />Print handover sheet</Link></span> : "Not yet validated by nurse — information below is in progress and may be incomplete or unconfirmed."}
      </div>
      <Tabs defaultValue="summary">
        <TabsList className="bg-white"><TabsTrigger value="summary" data-testid="doctor-tab-summary">Summary</TabsTrigger><TabsTrigger value="structured" data-testid="doctor-tab-structured">Structured & vitals</TabsTrigger><TabsTrigger value="transcript" data-testid="doctor-tab-transcript">Original transcript</TabsTrigger></TabsList>
        <TabsContent value="summary" className="mt-3"><Section title="Handover summary">{enc.summary ? <><p className="mb-2 text-[11px] text-muted-foreground">{enc.summary.edited ? "AI draft corrected by nurse" : "AI draft"}{validated ? " · validated" : " · unvalidated"}</p><pre className="whitespace-pre-wrap font-sans text-sm text-navy" data-testid="doctor-summary-text">{enc.summary.text}</pre></> : <p className="text-sm italic text-muted-foreground">No summary yet.</p>}</Section></TabsContent>
        <TabsContent value="structured" className="mt-3 space-y-4"><Section title="Vitals"><VitalsView vitals={enc.vitals} /></Section><Section title="Clinical information · source attributed"><FieldsView fields={enc.fields} /></Section><Section title="Capture interruptions"><InterruptionsView items={enc.interruptions} /></Section></TabsContent>
        <TabsContent value="transcript" className="mt-3"><Section title="Transcript (original wording kept beside corrections)"><TranscriptList segments={enc.segments} readOnly /></Section></TabsContent>
      </Tabs>
      <Section title="Doctor observations" testId="doctor-observations">
        <Textarea rows={4} value={obs} onChange={(e) => setObs(e.target.value)} disabled={closed} placeholder="Clinical observations, examination findings, plan…" data-testid="doctor-observations-input" />
        {!closed ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => call(() => api.post(`/encounters/${id}/doctor`, { observations: obs, status: "in_consultation" }), "Saved · in consultation")} data-testid="doctor-start-btn"><Stethoscope className="mr-1 h-4 w-4" />Save · in consultation</Button>
            <Button className="bg-navy" disabled={!validated} onClick={() => call(() => api.post(`/encounters/${id}/doctor`, { observations: obs, status: "completed" }), "Consultation completed")} data-testid="doctor-complete-btn">Mark consultation complete</Button>
            <Button variant="outline" disabled={!validated} onClick={() => call(() => api.post(`/encounters/${id}/doctor`, { observations: obs, status: "referred" }), "Marked as referred")} data-testid="doctor-refer-btn">Refer</Button>
            {!validated && <p className="w-full text-xs text-amber-700">You can start the consultation now; complete or refer once the nurse has validated documentation.</p>}
          </div>
        ) : <p className="mt-2 text-xs text-muted-foreground">Closed by {enc.doctor?.by} at {fmtTime(enc.doctor?.at)}</p>}
      </Section>
    </div>
  );
}

export default function DoctorDashboard() {
  const api = useApi();
  const [list, setList] = useState([]);
  const [sel, setSel] = useState(null);
  const load = useCallback(() => api.get("/encounters").then((r) => setList(r.data)).catch((e) => toast.error(errMsg(e))), [api]);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  const visible = list.filter((e) => ["validated", "in_consultation", "completed", "referred"].includes(e.status) || e.urgent?.flagged);
  const urgent = visible.filter((e) => e.urgent?.flagged && !["completed", "referred"].includes(e.status));
  const routine = visible.filter((e) => !urgent.includes(e) && !["completed", "referred"].includes(e.status));
  const closed = visible.filter((e) => ["completed", "referred"].includes(e.status));
  const unacked = urgent.filter((e) => !e.urgent.acknowledged);

  return (
    <div className="mx-auto max-w-7xl">
      <h1 className="font-display text-3xl font-semibold text-navy">Doctor handover</h1>
      {unacked.length > 0 && <div className="urgent-pulse mt-4 flex items-center gap-3 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white" data-testid="doctor-urgent-marquee"><Siren className="h-5 w-5" />{unacked.length} patient(s) need urgent clinician review: {unacked.map((e) => e.patient.name).join(", ")}</div>}
      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          {urgent.length > 0 && <div className="space-y-2"><div className="text-xs font-semibold uppercase tracking-wide text-red-700">Urgent ({urgent.length})</div>{urgent.map((e) => <QueueItem key={e.id} e={e} active={sel === e.id} onClick={() => setSel(e.id)} />)}</div>}
          <div className="space-y-2"><div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Validated handovers ({routine.length})</div>{routine.length ? routine.map((e) => <QueueItem key={e.id} e={e} active={sel === e.id} onClick={() => setSel(e.id)} />) : <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">No validated handovers waiting.</p>}</div>
          {closed.length > 0 && <div className="space-y-2"><div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Closed today ({closed.length})</div>{closed.map((e) => <QueueItem key={e.id} e={e} active={sel === e.id} onClick={() => setSel(e.id)} />)}</div>}
        </div>
        <div>{sel ? <Detail key={sel} id={sel} onChanged={load} /> : <div className="grid h-64 place-items-center rounded-2xl border border-dashed bg-white text-sm text-muted-foreground" data-testid="doctor-empty">Select a patient to review the handover.</div>}</div>
      </div>
    </div>
  );
}
