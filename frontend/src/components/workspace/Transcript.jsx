import { useState } from "react";
import { Pencil, Check, AlertTriangle, CloudOff } from "lucide-react";
import { fmtTime } from "@/lib/api";
import { SOURCE_LABEL } from "@/lib/constants";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

function Segment({ s, onEdit, onAck, readOnly }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(s.text);
  const incomplete = s.status === "incomplete";
  return (
    <div className={`rounded-xl border p-3 ${incomplete ? "border-amber-300 bg-amber-50" : "border-border bg-white"}`} data-testid={`segment-${s.id}`}>
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <span className={`font-semibold uppercase ${s.speaker === "nurse" ? "text-navy" : "text-teal-600"}`}>{s.speaker}</span>
        <span>{SOURCE_LABEL[s.source]}</span><span>{s.language}</span><span>{fmtTime(s.captured_at)}</span>
        {s.edited && <span className="rounded bg-navy-50 px-1.5 text-navy">corrected</span>}
        {incomplete && <span className="inline-flex items-center gap-1 font-semibold text-amber-800"><AlertTriangle className="h-3 w-3" />Incomplete — capture interrupted{s.acknowledged ? " · reviewed" : ""}</span>}
        {!readOnly && !editing && <button onClick={() => setEditing(true)} className="ml-auto text-navy hover:text-teal" data-testid={`segment-edit-${s.id}`}><Pencil className="h-3.5 w-3.5" /></button>}
      </div>
      {editing ? (
        <div className="mt-2 space-y-2">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} data-testid={`segment-edit-input-${s.id}`} />
          <div className="flex gap-2"><Button size="sm" onClick={() => { onEdit(s.id, text); setEditing(false); }} data-testid={`segment-save-${s.id}`}>Save correction</Button><Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
        </div>
      ) : (
        <p className="mt-1 text-sm text-navy">{s.text}</p>
      )}
      {s.edited && <p className="mt-1 text-xs text-muted-foreground">Original: “{s.original_text}”</p>}
      {incomplete && !s.acknowledged && !readOnly && (
        <div className="mt-2 flex items-center gap-2 text-xs text-amber-900">
          The rest of this utterance was not captured. Re-ask the patient, then
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onAck(s.id)} data-testid={`segment-ack-${s.id}`}><Check className="mr-1 h-3 w-3" />Mark reviewed</Button>
        </div>
      )}
    </div>
  );
}

export function TranscriptList({ segments, pending = [], onEdit, onAck, readOnly }) {
  return (
    <div className="space-y-2" data-testid="transcript-list">
      {segments.length === 0 && pending.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No conversation captured yet.</p>}
      {segments.map((s) => <Segment key={s.id} s={s} onEdit={onEdit} onAck={onAck} readOnly={readOnly} />)}
      {pending.map((p) => (
        <div key={p.client_id} className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-sm text-slate-600" data-testid="pending-segment">
          <div className="flex items-center gap-1 text-[11px] font-medium"><CloudOff className="h-3 w-3" />Saved on this device · waiting to sync</div>
          <p className="mt-1">{p.text}</p>
        </div>
      ))}
    </div>
  );
}

export function TypedInput({ onAdd }) {
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("patient");
  return (
    <div className="rounded-xl border border-border bg-white p-3" data-testid="typed-input">
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="Type what the patient said (any language) if voice isn't possible…" data-testid="typed-input-text" />
      <div className="mt-2 flex items-center justify-between">
        <div className="flex gap-1 text-xs">{["patient", "nurse"].map((s) => <button key={s} onClick={() => setSpeaker(s)} className={`rounded-full px-2.5 py-1 ${speaker === s ? "bg-navy text-white" : "bg-mist text-navy"}`} data-testid={`typed-speaker-${s}`}>{s}</button>)}</div>
        <Button size="sm" disabled={!text.trim()} onClick={() => { onAdd(text, speaker); setText(""); }} data-testid="typed-add-btn">Add to transcript</Button>
      </div>
    </div>
  );
}
