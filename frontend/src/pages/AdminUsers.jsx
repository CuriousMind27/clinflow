import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { useApi, errMsg } from "@/lib/api";
import { useMe } from "@/lib/me";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export default function AdminUsers() {
  const api = useApi();
  const { me } = useMe();
  const [data, setData] = useState({ roles: [], users: [] });
  const load = useCallback(() => api.get("/users").then((r) => setData(r.data)).catch((e) => toast.error(errMsg(e))), [api]);
  useEffect(() => { load(); }, [load]);

  const change = async (uid, role) => {
    try {
      await api.patch(`/users/${uid}/role`, { role });
      toast.success("Role updated");
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const reset = async () => {
    if (!window.confirm("Reset the three synthetic demo patients and their encounters? Other records are untouched.")) return;
    try {
      await api.post("/demo/reset");
      toast.success("Demo patients reset");
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-navy">Staff & roles</h1>
          <p className="mt-1 text-sm text-muted-foreground">New sign-ups start as “pending” with no patient access until you assign a role.</p>
        </div>
        <Button variant="outline" onClick={reset} data-testid="demo-reset-btn"><RotateCcw className="mr-2 h-4 w-4" />Reset demo patients</Button>
      </div>
      <div className="mt-6 divide-y rounded-2xl border border-border bg-white">
        {data.users.map((u) => (
          <div key={u.user_id} className="flex flex-wrap items-center justify-between gap-3 p-4" data-testid={`user-row-${u.user_id}`}>
            <div>
              <div className="font-medium text-navy">{u.name || u.email || u.user_id}{u.user_id === me.user_id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</div>
              <div className="text-xs text-muted-foreground">{u.email}</div>
            </div>
            <Select value={u.role} onValueChange={(v) => change(u.user_id, v)}>
              <SelectTrigger className="w-44" data-testid={`role-select-${u.user_id}`}><SelectValue /></SelectTrigger>
              <SelectContent>{data.roles.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </div>
  );
}
