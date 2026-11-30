import { useState } from "react";
import { Navigate } from "react-router-dom";
import { AudioLines, ClipboardList, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMe, ROLE_LABELS } from "@/lib/me";
import AuthPage from "@/pages/AuthPage";

const ICONS = { receptionist: ClipboardList, nurse: AudioLines, doctor: Stethoscope };
const HINTS = { receptionist: "Register patients and issue tokens", nurse: "Capture, clarify and validate intake", doctor: "Review validated handovers" };

export default function SignIn() {
  const { me, signIn } = useMe();
  const [role, setRole] = useState("nurse");
  const [name, setName] = useState("");
  if (me) return <Navigate to="/app" replace />;
  return (
    <AuthPage>
      <form className="w-full max-w-md rounded-2xl border border-border bg-white p-8 shadow-sm fade-up" onSubmit={(e) => { e.preventDefault(); signIn(role, name); }} data-testid="demo-sign-in-form">
        <h1 className="font-display text-2xl font-semibold text-navy">Sign in to ClinFlow</h1>
        <p className="mt-1 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800" data-testid="demo-sign-in-notice">Demo sign-in: no password and no identity check. Synthetic patients only.</p>
        <label className="mt-6 block text-xs font-semibold uppercase tracking-wide text-muted-foreground" htmlFor="demo-name">Your name</label>
        <Input id="demo-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Sister Meena" className="mt-1" data-testid="demo-name-input" />
        <div className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sign in as</div>
        <div className="mt-2 flex flex-col gap-2">
          {Object.entries(ROLE_LABELS).map(([k, label]) => {
            const Icon = ICONS[k];
            return (
              <button type="button" key={k} onClick={() => setRole(k)} data-testid={`demo-role-${k}`} aria-pressed={role === k}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${role === k ? "border-teal bg-teal-50" : "border-border hover:bg-mist"}`}>
                <Icon className={`h-5 w-5 ${role === k ? "text-teal-600" : "text-navy/60"}`} />
                <span><span className="block text-sm font-semibold text-navy">{label}</span><span className="block text-xs text-muted-foreground">{HINTS[k]}</span></span>
              </button>
            );
          })}
        </div>
        <Button type="submit" className="mt-6 w-full bg-navy hover:bg-navy-700" data-testid="demo-sign-in-submit-btn">Sign in</Button>
      </form>
    </AuthPage>
  );
}
