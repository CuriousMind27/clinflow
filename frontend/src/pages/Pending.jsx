import { Hourglass } from "lucide-react";
import { useMe } from "@/lib/me";

export default function Pending() {
  const { me } = useMe();
  return (
    <div className="mx-auto mt-16 max-w-lg rounded-2xl border border-border bg-white p-8 text-center" data-testid="pending-page">
      <Hourglass className="mx-auto h-8 w-8 text-teal" />
      <h1 className="mt-4 font-display text-2xl font-semibold text-navy">Waiting for role assignment</h1>
      <p className="mt-2 text-sm text-muted-foreground">You're signed in as {me.email}. An administrator needs to assign you a Receptionist, Nurse or Doctor role before you can see patient information.</p>
    </div>
  );
}
