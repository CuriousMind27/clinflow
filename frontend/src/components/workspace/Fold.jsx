import { ChevronDown } from "lucide-react";

export function Fold({ title, hint, open, onToggle, children, testId }) {
  return (
    <section className="rounded-2xl border border-border bg-white" data-testid={testId}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left" data-testid={`${testId}-toggle`}>
        <span className="font-semibold text-navy">{title}</span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">{hint}<ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} /></span>
      </button>
      {open && <div className="border-t border-border p-5">{children}</div>}
    </section>
  );
}
