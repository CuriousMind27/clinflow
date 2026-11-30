import { NavLink, Outlet, Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/lib/me";
import { ClipboardList, Stethoscope, AudioLines, ShieldCheck, LogOut } from "lucide-react";
import { useMe } from "@/lib/me";
import { Brand } from "./Brand";

const NAV = [
  { to: "/app/reception", label: "Reception", icon: ClipboardList, roles: ["receptionist", "nurse"] },
  { to: "/app/nurse", label: "Nurse intake", icon: AudioLines, roles: ["nurse"] },
  { to: "/app/doctor", label: "Doctor handover", icon: Stethoscope, roles: ["doctor"] },
];

const NavItems = ({ role }) =>
  NAV.filter((n) => n.roles.includes(role)).map((n) => (
    <NavLink
      key={n.to}
      to={n.to}
      data-testid={`nav-${n.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          isActive ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5 hover:text-white"
        }`
      }
    >
      <n.icon className="h-4 w-4" />
      <span className="hidden md:inline">{n.label}</span>
    </NavLink>
  ));

export default function AppShell() {
  const { me, signOut } = useMe();
  if (!me) return <Navigate to="/sign-in" replace />;
  return (
    <div className="flex min-h-screen bg-mist">
      <aside className="hidden w-60 shrink-0 flex-col bg-navy px-4 py-6 md:flex">
        <Brand dark />
        <nav className="mt-10 flex flex-col gap-1"><NavItems role={me.role} /></nav>
        <div className="mt-auto rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/70">
          <ShieldCheck className="mb-1 h-4 w-4 text-teal" />
          AI assistive documentation only. Clinicians retain responsibility for every decision.
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border bg-white/80 px-4 py-3 backdrop-blur md:px-8">
          <div className="md:hidden"><Brand /></div>
          <nav className="flex gap-1 overflow-x-auto md:hidden [&_a]:text-navy [&_a]:whitespace-nowrap"><NavItems role={me.role} /></nav>
          <div className="hidden text-sm text-muted-foreground md:block">PHC demo site · synthetic patients only</div>
          <div className="flex items-center gap-3">
            <span data-testid="current-role" className="rounded-full border border-teal/30 bg-teal-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-teal-600">{ROLE_LABELS[me.role]}</span>
            <span className="hidden text-sm text-navy sm:block" data-testid="current-user-name">{me.name}</span>
            <Button size="sm" variant="outline" onClick={signOut} data-testid="sign-out-btn"><LogOut className="mr-1 h-4 w-4" />Sign out</Button>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8"><Outlet /></main>
      </div>
    </div>
  );
}
