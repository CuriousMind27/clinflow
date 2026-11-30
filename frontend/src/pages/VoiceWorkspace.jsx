import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Siren, MoreHorizontal, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useEncounter } from "@/hooks/useEncounter";
import { useCapture } from "@/hooks/useCapture";
import { fmtTime } from "@/lib/api";
import { INTERRUPT_REASONS } from "@/lib/constants";
import { clearLocal, setDraft } from "@/lib/outbox";
import { UrgentBanner } from "@/components/clinflow/UrgentBanner";
import { EscalateDialog } from "@/components/clinflow/EscalateDialog";
import { MicDock } from "@/components/workspace/MicDock";
import { TranscriptList, TypedInput } from "@/components/workspace/Transcript";
import { Unclear, Understood, unclearItems } from "@/components/workspace/ExtractionPanel";
import { NextQuestion } from "@/components/workspace/FollowUps";
import { VitalsForm } from "@/components/workspace/VitalsForm";
import { ManualEntryDialog } from "@/components/workspace/ManualEntryDialog";
import { Fold } from "@/components/workspace/Fold";
import { RecoveryBanner, DeviceDraftNotice, OfflineNotice } from "@/components/workspace/Recovery";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

function Header({ enc, cap, onEscalate, onManual, onType }) {
  const p = enc.patient;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link to="/app/nurse" className="text-navy hover:text-teal" data-testid="workspace-back-btn"><ArrowLeft className="h-5 w-5" /></Link>
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-2xl font-semibold text-navy" data-testid="workspace-patient-name">{p.name}</h1>
        <div className="text-xs text-muted-foreground"><span>{p.age} {p.gender} · {p.language} · <span className="font-mono">{enc.token}</span> · </span><span data-testid="server-saved-at">saved {fmtTime(enc.updated_at)}</span></div>
      </div>
      <Button variant="outline" className="border-red-300 text-red-700 hover:bg-red-50" onClick={onEscalate} data-testid="escalate-btn"><Siren className="mr-2 h-4 w-4" />Escalate now</Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="More options" data-testid="workspace-more-btn"><MoreHorizontal className="h-5 w-5" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onType} data-testid="more-type-instead">Type instead of speaking</DropdownMenuItem>
          <DropdownMenuItem onClick={onManual} data-testid="open-manual-entry-btn">Fill in details by hand</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Report a capture problem</DropdownMenuLabel>
          {Object.entries(INTERRUPT_REASONS).map(([k, l]) => <DropdownMenuItem key={k} disabled={cap.state === "interrupted"} onClick={() => cap.interrupt(k)} data-testid={`interrupt-${k}`}>{l}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export default function VoiceWorkspace() {
  const { id } = useParams();
  const { api, enc, setEnc, error, act, busy, refresh } = useEncounter(id);
  const cap = useCapture({ id, enc, setEnc, api });
  const [manual, setManual] = useState(false);
  const [escalate, setEscalate] = useState(false);
  const [openFold, setOpenFold] = useState({});
  const failedAt = useRef(-1);
  const emailSending = enc?.urgent?.email_status === "sending";
  useEffect(() => {
    if (!emailSending) return undefined;
    const t = setTimeout(refresh, 5000);
    return () => clearTimeout(t);
  }, [emailSending, refresh]);

  // ClinFlow reads the conversation on its own a few seconds after the last saved words.
  const saved = enc?.segments.length ?? 0;
  const analysed = enc?.analysis?.segments_analysed ?? 0;
  const locked = !enc || !!enc.validation || ["completed", "referred"].includes(enc.status);
  const pendingCount = cap.pending.length;
  useEffect(() => {
    if (locked || saved <= analysed || busy || pendingCount || failedAt.current === saved) return undefined;
    const t = setTimeout(async () => {
      const r = await act("analyze", (a) => a.post(`/encounters/${id}/analyze`));
      if (!r) failedAt.current = saved;
    }, 5000);
    return () => clearTimeout(t);
  }, [locked, saved, analysed, busy, pendingCount, act, id]);

  if (error) return <p className="text-red-700" data-testid="workspace-error">{error}</p>;
  if (!enc) return <p className="text-muted-foreground" data-testid="workspace-loading">Loading…</p>;
  if (locked) {
    clearLocal(id);
    return <div className="rounded-2xl border bg-white p-8" data-testid="workspace-locked">This patient has been handed over. <Link className="text-teal underline" to={`/app/nurse/validate/${id}`}>View handover</Link></div>;
  }

  const updateFields = (fields) => act("fields", (a) => a.patch(`/encounters/${id}/fields`, { fields }), "Saved");
  const toggle = (k) => setOpenFold((o) => ({ ...o, [k]: !o[k] }));
  const typeInstead = () => { setOpenFold((o) => ({ ...o, talk: true })); setTimeout(() => document.querySelector('[data-testid="typed-input-text"]')?.focus(), 100); };
  const onResume = async (method) => {
    if (!(await cap.resume(method))) return;
    if (method === "manual") setManual(true);
    if (method === "text") typeInstead();
    toast.success(method === "voice" ? "Voice ready. Tap the mic to continue" : "Continuing. Everything so far is kept");
  };
  const draft = cap.recoveredDraft;
  const toReview = enc.segments.some((s) => s.status === "incomplete" && !s.acknowledged);
  const u = unclearItems(enc);
  const openQs = enc.follow_ups.filter((f) => f.status === "open").length;
  const waiting = saved > analysed && failedAt.current !== saved;
  const reading = busy === "analyze" || waiting;
  const clear = enc.analysis && !reading && !openQs && !u.keys.length && !u.contradictions.length;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Header enc={enc} cap={cap} onEscalate={() => setEscalate(true)} onManual={() => setManual(true)} onType={typeInstead} />
      <UrgentBanner urgent={enc.urgent} />
      <RecoveryBanner enc={enc} onResume={onResume} />
      <DeviceDraftNotice draft={draft}
        onRestore={() => { cap.setLive(draft.text); cap.setRecoveredDraft(null); }}
        onSaveIncomplete={() => { cap.commit(draft.text, { complete: false, speaker: "patient" }); setDraft(id, ""); cap.setRecoveredDraft(null); }}
        onDiscard={() => { setDraft(id, ""); cap.setRecoveredDraft(null); }} />
      <OfflineNotice online={cap.online} pending={pendingCount} />
      <MicDock cap={cap} />

      {enc.analysis?.sample && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="sample-notice">
          <span className="font-semibold">Sample result:</span> no AI key is set, so ClinFlow is showing built-in demo data for this simulated conversation. Add EMERGENT_LLM_KEY to use real AI extraction.
        </p>
      )}
      {reading && <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="reading-status"><Loader2 className="h-4 w-4 animate-spin text-teal" />ClinFlow is reading the conversation…</p>}
      {failedAt.current === saved && saved > analysed && (
        <p className="text-sm text-amber-800" data-testid="reading-failed">ClinFlow could not read the latest words. They are saved. <button type="button" className="font-semibold underline" onClick={() => { failedAt.current = -1; refresh(); }} data-testid="reading-retry-btn">Try again</button> or fill in the details by hand from the menu. Without an AI key (EMERGENT_LLM_KEY), ClinFlow can only read the Demo (simulated) conversations.</p>
      )}
      {clear && <p className="flex items-center gap-2 text-sm text-emerald-700" data-testid="nothing-needed"><CheckCircle2 className="h-4 w-4" />Nothing more to ask. Add vitals, then review.</p>}
      <NextQuestion key={enc.follow_ups.find((f) => f.status === "open")?.id} items={enc.follow_ups}
        onAnswer={(fid, status, answer) => act("fu", (a) => a.patch(`/encounters/${id}/followups/${fid}`, { status, answer }))} />
      <Unclear enc={enc} onUpdate={updateFields}
        onResolve={(cid, resolution) => act("c", (a) => a.patch(`/encounters/${id}/contradictions/${cid}`, { resolution }), "Saved")} />

      <section className="rounded-2xl border border-border bg-white p-5" data-testid="vitals-card">
        <h2 className="mb-3 font-semibold text-navy">Vitals</h2>
        <VitalsForm key={enc.vitals?.entered_at} vitals={enc.vitals} busy={busy} onSave={(v) => act("vitals", (a) => a.put(`/encounters/${id}/vitals`, v), "Vitals saved")} />
      </section>

      <Fold title="What ClinFlow understood" hint={enc.analysis ? `updated ${fmtTime(enc.analysis.at)}` : "nothing yet"} open={!!openFold.info} onToggle={() => toggle("info")} testId="fold-understood">
        <Understood enc={enc} onUpdate={updateFields} />
      </Fold>
      <Fold title="Conversation" hint={toReview ? "needs a look" : `${saved} saved`} open={!!openFold.talk || toReview} onToggle={() => toggle("talk")} testId="fold-conversation">
        <div className="space-y-3">
          <TranscriptList segments={enc.segments} pending={cap.pending}
            onEdit={(sid, text) => act("seg", (a) => a.patch(`/encounters/${id}/segments/${sid}`, { text }), "Correction saved. Original kept")}
            onAck={(sid) => act("seg", (a) => a.patch(`/encounters/${id}/segments/${sid}`, { acknowledged: true }))} />
          <TypedInput onAdd={(text, speaker) => cap.commit(text, { source: "typed", speaker, keepLive: true })} />
        </div>
      </Fold>

      <Button asChild size="lg" className="h-14 w-full bg-teal text-base hover:bg-teal-600" data-testid="go-validate-btn">
        <Link to={`/app/nurse/validate/${enc.id}`}>Review and hand over<ArrowRight className="ml-2 h-5 w-5" /></Link>
      </Button>
      <p className="text-center text-xs text-muted-foreground">ClinFlow assists with documentation only. It does not diagnose, prescribe or discharge.</p>
      <ManualEntryDialog open={manual} onOpenChange={setManual} fields={enc.fields} onSave={updateFields} />
      <EscalateDialog open={escalate} onOpenChange={setEscalate} onSubmit={(reason) => act("esc", (a) => a.post(`/encounters/${id}/escalate`, { reason }), "Urgent clinician review triggered")} />
    </div>
  );
}
