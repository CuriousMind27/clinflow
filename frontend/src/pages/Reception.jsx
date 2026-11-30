import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Search, UserPlus, Send, Zap } from "lucide-react";
import { useApi, errMsg, fmtAgo } from "@/lib/api";
import { LANGUAGES } from "@/lib/constants";
import { StatusBadge, LangBadge } from "@/components/clinflow/Badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

const EMPTY = { name: "", age: "", gender: "Male", phone: "", language: "Kannada" };

const Pill = ({ active, onClick, children, testId }) => (
  <button type="button" onClick={onClick} data-testid={testId}
    className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${active ? "border-teal bg-teal text-white" : "border-border bg-white text-navy hover:border-teal"}`}>
    {children}
  </button>
);

function RegisterForm({ onCreated }) {
  const api = useApi();
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target ? e.target.value : e });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post("/patients", { ...f, age: Number(f.age) });
      toast.success(`${r.data.name} registered · ${r.data.mrn}`);
      setF(EMPTY);
      onCreated(r.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-white p-6" data-testid="register-form">
      <h2 className="flex items-center gap-2 font-semibold text-navy"><UserPlus className="h-4 w-4 text-teal" />Register new patient</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Input placeholder="Full name" value={f.name} onChange={set("name")} required data-testid="register-name-input" />
        <Input placeholder="Mobile number" value={f.phone} onChange={set("phone")} data-testid="register-phone-input" />
        <Input placeholder="Age" type="number" min="0" max="120" value={f.age} onChange={set("age")} required data-testid="register-age-input" />
        <div className="flex gap-2">{["Male", "Female", "Other"].map((g) => <Pill key={g} active={f.gender === g} onClick={() => set("gender")(g)} testId={`register-gender-${g.toLowerCase()}`}>{g}</Pill>)}</div>
      </div>
      <div className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Preferred language</div>
      <div className="mt-2 flex flex-wrap gap-2">{LANGUAGES.map((l) => <Pill key={l} active={f.language === l} onClick={() => set("language")(l)} testId={`register-lang-${l.toLowerCase()}`}>{l}</Pill>)}</div>
      <Button type="submit" disabled={busy} className="mt-5 bg-navy" data-testid="register-submit-btn">{busy ? "Registering…" : "Register patient"}</Button>
    </form>
  );
}

function EncounterDialog({ patient, onClose, onDone }) {
  const api = useApi();
  const [chief, setChief] = useState("");
  const [fast, setFast] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await api.post("/encounters", { patient_id: patient.id, chief_complaint: chief, fast_track: fast });
      toast.success(`Encounter ${r.data.token} created · sent to nurse queue`);
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!patient} onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="encounter-dialog">
        <DialogHeader><DialogTitle>New encounter · {patient?.name}</DialogTitle></DialogHeader>
        <Input placeholder="Reason for visit (in the patient's words is fine)" value={chief} onChange={(e) => setChief(e.target.value)} data-testid="encounter-chief-input" />
        <label className="flex items-center gap-2 text-sm text-navy"><Checkbox checked={fast} onCheckedChange={(v) => setFast(!!v)} data-testid="encounter-fasttrack-checkbox" />Fast-track: patient looks unwell at the counter</label>
        <DialogFooter><Button onClick={submit} disabled={busy} className="bg-teal hover:bg-teal-600" data-testid="encounter-create-btn"><Send className="mr-2 h-4 w-4" />{busy ? "Sending…" : "Create & send to nurse"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Reception() {
  const api = useApi();
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [recent, setRecent] = useState([]);
  const [pick, setPick] = useState(null);
  const search = useCallback(() => api.get("/patients", { params: { q } }).then((r) => setResults(r.data)).catch((e) => toast.error(errMsg(e))), [api, q]);
  const loadRecent = useCallback(() => api.get("/encounters").then((r) => setRecent(r.data.slice(0, 8))).catch(() => {}), [api]);
  useEffect(() => { const t = setTimeout(search, 250); return () => clearTimeout(t); }, [search]);
  useEffect(() => { loadRecent(); }, [loadRecent]);

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-display text-3xl font-semibold text-navy">Reception</h1>
      <p className="mt-1 text-sm text-muted-foreground">Find or register the patient, note their language, and send them to the nurse.</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="rounded-2xl border border-border bg-white p-6">
          <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search name, mobile or MRN" value={q} onChange={(e) => setQ(e.target.value)} data-testid="patient-search-input" /></div>
          <div className="mt-4 divide-y" data-testid="patient-search-results">
            {results.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No patients found. Register them on the right.</p>}
            {results.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 py-3" data-testid={`patient-row-${p.id}`}>
                <div>
                  <div className="font-medium text-navy">{p.name} <span className="text-sm font-normal text-muted-foreground">· {p.age} {p.gender?.[0]}</span></div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground"><span className="font-mono">{p.mrn}</span><LangBadge lang={p.language} />{p.synthetic && <span>synthetic</span>}</div>
                </div>
                <Button size="sm" variant="outline" onClick={() => setPick(p)} data-testid={`patient-new-encounter-${p.id}`}>New encounter</Button>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-6">
          <RegisterForm onCreated={(p) => { setQ(p.name); setPick(p); }} />
          <div className="rounded-2xl border border-border bg-white p-6">
            <h2 className="font-semibold text-navy">Recent encounters</h2>
            <div className="mt-3 divide-y" data-testid="recent-encounters">
              {recent.map((e) => (
                <div key={e.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="flex items-center gap-2"><span className="font-mono text-xs text-muted-foreground">{e.token}</span>{e.patient.name}{e.fast_track && <Zap className="h-3 w-3 text-amber-600" />}</span>
                  <span className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{fmtAgo(e.created_at)}</span><StatusBadge status={e.status} testId={`recent-status-${e.id}`} /></span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <EncounterDialog key={pick?.id || "none"} patient={pick} onClose={() => setPick(null)} onDone={() => { setPick(null); loadRecent(); }} />
    </div>
  );
}
