import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Siren, Zap, ChevronRight } from "lucide-react";
import { useApi, errMsg, fmtAgo } from "@/lib/api";
import { INTERRUPT_REASONS } from "@/lib/constants";
import { Fold } from "@/components/workspace/Fold";

const needsRecovery = (e) => e.status === "recovery_required" || e.stale;
const rank = (e) => (e.urgent?.flagged ? 0 : needsRecovery(e) ? 1 : e.status === "in_intake" ? 2 : e.fast_track ? 3 : 4);

function Row({ e }) {
  const nav = useNavigate();
  const done = !!e.validation || ["validated", "in_consultation", "completed", "referred"].includes(e.status);
  const last = (e.interruptions || []).filter((i) => !i.resolved).slice(-1)[0];
  const action = done ? "View handover" : needsRecovery(e) ? "Recover" : e.status === "waiting" ? "Start" : "Continue";
  const note = last ? `Interrupted ${fmtAgo(last.at)} · ${INTERRUPT_REASONS[last.reason]}` : e.stale ? "No activity for 20+ min" : null;
  return (
    <button type="button" onClick={() => nav(done ? `/app/nurse/validate/${e.id}` : `/app/nurse/encounter/${e.id}`)} data-testid={`queue-row-${e.id}`}
      className={`flex w-full items-center gap-4 rounded-2xl border bg-white p-4 text-left transition-colors hover:border-teal ${e.urgent?.flagged && !done ? "border-red-300" : "border-border"}`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 font-medium text-navy">
          {e.patient.name}<span className="text-sm font-normal text-muted-foreground">{e.patient.age} {e.patient.gender?.[0]} · {e.patient.language}</span>
          {e.urgent?.flagged && <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white"><Siren className="h-3 w-3" />Urgent</span>}
          {e.fast_track && !done && <span className="inline-flex items-center gap-1 text-xs text-amber-700"><Zap className="h-3 w-3" />Fast-track</span>}
        </div>
        <div className="mt-0.5 text-sm text-muted-foreground">{e.chief_complaint || "No reason noted"} · {fmtAgo(e.created_at)}</div>
        {note && !done && <div className="mt-0.5 text-xs font-medium text-amber-700" data-testid={`queue-interruption-${e.id}`}>{note}</div>}
      </div>
      <span className={`flex items-center gap-1 text-sm font-semibold ${done ? "text-muted-foreground" : needsRecovery(e) ? "text-amber-700" : "text-teal-600"}`} data-testid={`queue-action-${e.id}`}>{action}<ChevronRight className="h-4 w-4" /></span>
    </button>
  );
}

export default function NurseDashboard() {
  const api = useApi();
  const [list, setList] = useState([]);
  const [showDone, setShowDone] = useState(false);
  const load = useCallback(() => api.get("/encounters").then((r) => setList(r.data)).catch((e) => toast.error(errMsg(e))), [api]);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  const open = list.filter((e) => ["waiting", "in_intake", "recovery_required"].includes(e.status)).sort((a, b) => rank(a) - rank(b));
  const done = list.filter((e) => !open.includes(e));

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-navy">Patients</h1>
      <p className="mt-1 text-sm text-muted-foreground" data-testid="queue-count">{open.length ? `${open.length} waiting for you. Most pressing first.` : "No one is waiting."}</p>
      <div className="mt-6 space-y-3" data-testid="queue-list">{open.map((e) => <Row key={e.id} e={e} />)}</div>
      {done.length > 0 && (
        <div className="mt-8">
          <Fold title="Handed over" hint={`${done.length}`} open={showDone} onToggle={() => setShowDone(!showDone)} testId="fold-done">
            <div className="space-y-3">{done.map((e) => <Row key={e.id} e={e} />)}</div>
          </Fold>
        </div>
      )}
    </div>
  );
}
