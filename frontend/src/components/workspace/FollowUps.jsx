import { useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Shows one question at a time so the nurse always knows what to ask next.
export function NextQuestion({ items, onAnswer }) {
  const open = items.filter((f) => f.status === "open");
  const f = open[0];
  const [ans, setAns] = useState("");
  if (!f) return null;
  const send = (status) => { onAnswer(f.id, status, status === "answered" ? ans : ""); setAns(""); };
  return (
    <div className="rounded-xl border border-teal/40 bg-teal-50/60 p-4" data-testid={`followup-${f.id}`}>
      <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-teal-600">
        <span className="flex items-center gap-1"><MessageCircleQuestion className="h-4 w-4" />Ask next</span>
        {open.length > 1 && <span className="font-normal normal-case text-muted-foreground" data-testid="followups-remaining">{open.length - 1} more after this</span>}
      </div>
      <p className="mt-2 text-base font-medium text-navy">{f.patient_phrasing || f.question}</p>
      {f.patient_phrasing && <p className="mt-0.5 text-xs text-muted-foreground">{f.question}</p>}
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (ans.trim()) send("answered"); }}>
        <Input value={ans} onChange={(e) => setAns(e.target.value)} placeholder="Patient's answer" className="h-9 flex-1 bg-white" data-testid={`followup-answer-input-${f.id}`} />
        <Button size="sm" type="submit" className="h-9 bg-teal hover:bg-teal-600" disabled={!ans.trim()} data-testid={`followup-answer-btn-${f.id}`}>Save</Button>
        <Button size="sm" type="button" variant="ghost" className="h-9" onClick={() => send("dismissed")} data-testid={`followup-dismiss-btn-${f.id}`}>Skip</Button>
      </form>
    </div>
  );
}
