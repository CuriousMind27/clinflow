import { FIELD_KEYS, FIELD_LABELS, VITALS, INTERRUPT_REASONS } from "@/lib/constants";
import { fmtTime } from "@/lib/api";
import { ProvenanceBadge, PatientSaid, MeasuredTag, AmbiguousTag } from "./Badges";

export const Section = ({ title, children, right, testId }) => (
  <section className="rounded-2xl border border-border bg-white p-4" data-testid={testId}>
    <div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-semibold text-navy">{title}</h3>{right}</div>
    {children}
  </section>
);

export const FieldsView = ({ fields }) => (
  <div className="space-y-2" data-testid="fields-view">
    {FIELD_KEYS.map((k) => {
      const f = fields?.[k];
      return (
        <div key={k} className="border-b border-border pb-2 last:border-0">
          <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{FIELD_LABELS[k]}</span><ProvenanceBadge field={f} />{f?.certainty === "ambiguous" && f?.status === "suggested" && <AmbiguousTag />}</div>
          <p className={`text-sm ${f?.value ? "text-navy" : "italic text-muted-foreground"}`}>{f?.value || "Not recorded"}</p>
          <PatientSaid quote={f?.quote} />
        </div>
      );
    })}
  </div>
);

export const VitalsView = ({ vitals }) =>
  !vitals ? <p className="text-sm italic text-muted-foreground">No vitals recorded.</p> : (
    <div data-testid="vitals-view">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><MeasuredTag />by {vitals.entered_by} · {fmtTime(vitals.entered_at)}</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {VITALS.map((x) => {
          const v = vitals[x.key];
          const bad = v != null && (v < x.lo || v > x.hi);
          return (
            <div key={x.key} className={`rounded-lg p-2 ${bad ? "bg-red-50 text-red-700" : "bg-mist text-navy"}`}>
              <div className="text-[10px] uppercase tracking-wide opacity-70">{x.label}</div>
              <div className="text-lg font-semibold">{v ?? "—"}<span className="ml-1 text-xs font-normal">{v != null ? x.unit : ""}</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );

export const InterruptionsView = ({ items }) =>
  items?.length ? (
    <ul className="space-y-1 text-sm" data-testid="interruptions-view">
      {items.map((i) => (
        <li key={i.id} className="text-navy">• {INTERRUPT_REASONS[i.reason]} at {fmtTime(i.at)} — {i.partial_words} partial words kept · {i.resolved ? `resumed via ${i.resumed_with}` : <span className="font-semibold text-amber-700">not yet recovered</span>}</li>
      ))}
    </ul>
  ) : <p className="text-sm text-muted-foreground">No interruptions during capture.</p>;
