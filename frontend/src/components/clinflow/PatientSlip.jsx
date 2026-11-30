import { Scissors } from "lucide-react";

export function PatientSlip({ enc }) {
  const ps = enc.patient_summary;
  if (!ps?.text) return <p className="mx-auto w-[210mm] p-8 text-amber-700" data-testid="slip-none">No patient-language note was added to this handover, so there is nothing to print.</p>;
  return (
    <article className="mx-auto w-[210mm] bg-white p-[14mm] text-navy shadow print:shadow-none" data-testid="patient-slip">
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-display text-lg font-semibold">ClinFlow · Note for the patient</span>
        <span className="font-mono">{enc.token}</span>
      </div>
      <div className="mt-2 text-[20px] font-semibold" data-testid="slip-patient">{enc.patient.name} <span className="text-[14px] font-normal text-slate-600">· {enc.patient.age} / {enc.patient.gender} · {new Date(enc.validation.at).toLocaleDateString("en-IN", { dateStyle: "medium" })}</span></div>
      <p lang={ps.language} className="mt-4 whitespace-pre-wrap text-[24px] leading-[1.55]" style={{ fontFamily: "'Noto Sans Kannada','Noto Sans Tamil','Noto Sans Devanagari',sans-serif" }} data-testid="slip-text">{ps.text}</p>
      <p className="mt-5 text-[12px] text-slate-600">{ps.language} · AI-translated, checked by nurse {enc.validation.by}. This note is not a diagnosis, prescription or medical advice. Please ask the nurse or doctor if anything is unclear.</p>
      <div className="mt-6 flex items-center gap-2 border-t-2 border-dashed border-slate-400 pt-1 text-[10px] text-slate-500"><Scissors className="h-3 w-3" />Tear here · give the top part to the patient</div>
    </article>
  );
}
