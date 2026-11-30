import { useEffect } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { PatientSlip } from "@/components/clinflow/PatientSlip";
import { Printer, ArrowLeft } from "lucide-react";
import { useEncounter } from "@/hooks/useEncounter";
import { FIELD_KEYS, FIELD_LABELS, VITALS, INTERRUPT_REASONS } from "@/lib/constants";
import { Brand } from "@/components/clinflow/Brand";
import { Button } from "@/components/ui/button";

const dt = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");
const src = (f) => (f.source === "nurse" ? "Nurse-entered" : f.status === "confirmed" ? "AI-extracted, nurse-confirmed" : "AI-extracted, unconfirmed");

const H = ({ children }) => <h2 className="mb-1 mt-3 border-b border-navy/20 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-600">{children}</h2>;

const Vitals = ({ v }) => (
  <div className="grid grid-cols-8 gap-1">
    {VITALS.map((x) => (
      <div key={x.key} className="rounded border border-navy/15 px-1.5 py-1">
        <div className="text-[8px] uppercase text-slate-500">{x.label}</div>
        <div className="text-[11px] font-semibold">{v?.[x.key] ?? "—"} <span className="text-[8px] font-normal">{v?.[x.key] != null ? x.unit : ""}</span></div>
      </div>
    ))}
  </div>
);

const Fields = ({ fields }) => (
  <table className="w-full text-[10px]">
    <tbody>
      {FIELD_KEYS.filter((k) => fields?.[k]?.value).map((k) => (
        <tr key={k} className="border-b border-slate-100 align-top">
          <td className="w-32 py-0.5 pr-2 font-semibold">{FIELD_LABELS[k]}</td>
          <td className="py-0.5">{fields[k].value}{fields[k].quote && <span className="italic text-slate-500"> — “{fields[k].quote}”</span>}</td>
          <td className="w-36 py-0.5 pl-2 text-right text-[9px] text-slate-500">{src(fields[k])}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

export default function PrintHandover() {
  const { id } = useParams();
  const { enc, error } = useEncounter(id);
  const slip = useSearchParams()[0].has("slip");
  useEffect(() => { document.title = enc ? `Handover ${enc.token} ${enc.patient.name}` : "ClinFlow handover"; }, [enc]);
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari&family=Noto+Sans+Kannada&family=Noto+Sans+Tamil&display=swap";
    document.head.appendChild(link);
    return () => link.remove();
  }, []);
  // Shrinks the sheet just enough to stay on one A4 page when printing.
  useEffect(() => {
    const fit = () => {
      const el = document.querySelector(".handover-sheet");
      if (!el) return;
      el.style.zoom = 1;
      const a4 = (297 * 96) / 25.4 - 4;
      if (el.scrollHeight > a4) el.style.zoom = a4 / el.scrollHeight;
    };
    const reset = () => { const el = document.querySelector(".handover-sheet"); if (el) el.style.zoom = 1; };
    window.addEventListener("beforeprint", fit);
    window.addEventListener("afterprint", reset);
    return () => { window.removeEventListener("beforeprint", fit); window.removeEventListener("afterprint", reset); };
  }, []);

  if (error) return <p className="p-8 text-red-700" data-testid="print-error">{error}</p>;
  if (!enc) return <p className="p-8 text-muted-foreground">Loading…</p>;
  if (!enc.validation) return <p className="p-8 text-amber-700" data-testid="print-not-validated">This encounter has not been validated by a nurse yet, so a handover sheet cannot be printed.</p>;
  const p = enc.patient;
  const answered = enc.follow_ups.filter((f) => f.status === "answered");

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex w-[210mm] justify-between print:hidden">
        <Button variant="outline" onClick={() => window.history.back()} data-testid="print-back-btn"><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>
        <div className="flex gap-2">
          {enc.patient_summary?.text && <Button variant="outline" asChild data-testid="print-toggle-slip-btn"><Link replace to={slip ? `/print/handover/${id}` : `/print/handover/${id}?slip=1`}>{slip ? "Full handover sheet" : "Patient note only (large type)"}</Link></Button>}
          <Button className="bg-navy" onClick={() => window.print()} data-testid="print-btn"><Printer className="mr-2 h-4 w-4" />Print / Save as PDF</Button>
        </div>
      </div>
      {slip ? <PatientSlip enc={enc} /> : <article className="handover-sheet mx-auto w-[210mm] bg-white p-[12mm] text-navy shadow print:shadow-none" data-testid="handover-sheet">
        <header className="flex items-start justify-between border-b-2 border-navy pb-2">
          <Brand />
          <div className="text-right text-[10px]">
            <div className="text-sm font-bold">Nurse-to-doctor handover</div>
            <div className="font-mono">{enc.token} · {p.mrn}</div>
            <div>Printed {dt(new Date().toISOString())}</div>
          </div>
        </header>
        <section className="mt-2 grid grid-cols-4 gap-2 text-[10px]" data-testid="sheet-patient">
          <div><span className="text-slate-500">Patient</span><div className="text-sm font-semibold">{p.name}</div></div>
          <div><span className="text-slate-500">Age / sex</span><div className="font-semibold">{p.age} / {p.gender}</div></div>
          <div><span className="text-slate-500">Language</span><div className="font-semibold">{p.language}</div></div>
          <div><span className="text-slate-500">Validated by</span><div className="font-semibold">{enc.validation.by} · {dt(enc.validation.at)}</div></div>
        </section>
        {enc.urgent?.flagged && (
          <div className="mt-2 rounded border-2 border-red-600 px-2 py-1 text-[10px] text-red-700" data-testid="sheet-urgent">
            <b>URGENT CLINICIAN REVIEW raised {dt(enc.urgent.at)}:</b> {(enc.urgent.reasons || []).join("; ")}
          </div>
        )}
        <H>Vitals · nurse-measured by {enc.vitals?.entered_by || "—"} at {dt(enc.vitals?.entered_at)}</H>
        <Vitals v={enc.vitals} />
        <H>Clinical information · source attributed</H>
        <Fields fields={enc.fields} />
        <H>Summary {enc.summary?.edited ? "(AI draft, corrected by nurse)" : "(AI draft, nurse-validated)"}</H>
        <p className="columns-2 gap-5 whitespace-pre-wrap text-[9.5px] leading-snug" data-testid="sheet-summary">{enc.summary?.text?.replace(/\n{2,}/g, "\n")}</p>
        {answered.length > 0 && (<><H>Clarifications</H>{answered.map((f) => <p key={f.id} className="text-[10px]">• {f.question} — “{f.answer}”</p>)}</>)}
        {enc.interruptions.length > 0 && (<><H>Capture interruptions</H>{enc.interruptions.map((i) => <p key={i.id} className="text-[10px]">• {INTERRUPT_REASONS[i.reason]} at {dt(i.at)}, {i.partial_words} partial words flagged incomplete, resumed via {i.resumed_with || "—"}</p>)}</>)}
        <H>Doctor observations</H>
        <div className="min-h-[18mm] whitespace-pre-wrap rounded border border-dashed border-navy/30 p-1.5 text-[10px]" data-testid="sheet-observations">{enc.doctor?.observations || ""}</div>
        <div className="mt-3 flex justify-between text-[10px]"><span>Doctor: ____________________</span><span>Signature: ____________________</span><span>Date/time: ______________</span></div>
        {enc.patient_summary?.text && (
          <section className="mt-3 rounded border border-teal/50 bg-mist/60 px-2 py-1.5" data-testid="sheet-patient-summary">
            <div className="text-[9px] font-bold uppercase tracking-wider text-teal-600">For the patient · {enc.patient_summary.language} · AI-translated, checked by nurse · not a diagnosis</div>
            <p lang={enc.patient_summary.language} className="mt-0.5 whitespace-pre-wrap text-[11px] leading-snug" style={{ fontFamily: "'Noto Sans Kannada','Noto Sans Tamil','Noto Sans Devanagari',sans-serif" }}>{enc.patient_summary.text}</p>
          </section>
        )}
        <footer className="mt-3 border-t border-slate-200 pt-1 text-[8px] text-slate-500">ClinFlow AI-assisted documentation, validated by nurse. Not a diagnosis or prescription; clinicians retain responsibility. Full original transcript ({enc.segments.length} segments) is available in ClinFlow. Synthetic demo data.</footer>
      </article>}
    </div>
  );
}
