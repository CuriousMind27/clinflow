import { useState } from "react";
import { FIELD_KEYS, FIELD_LABELS } from "@/lib/constants";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Structured manual clinical entry: writes into the same encounter as voice and text.
export function ManualEntryDialog({ open, onOpenChange, fields, onSave }) {
  const [f, setF] = useState({});
  const val = (k) => (k in f ? f[k] : fields?.[k]?.value || "");
  const save = async () => {
    const changes = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== (fields?.[k]?.value || "")).map(([k, v]) => [k, { action: "edit", value: v }]));
    if (Object.keys(changes).length) await onSave(changes);
    setF({});
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" data-testid="manual-entry-dialog">
        <DialogHeader>
          <DialogTitle>Structured manual entry</DialogTitle>
          <DialogDescription>Values you enter are marked “Nurse-entered”. Existing transcript and other fields are kept.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELD_KEYS.map((k) => (
            <label key={k} className="text-xs font-medium text-muted-foreground">{FIELD_LABELS[k]}
              <Input className="mt-1" value={val(k)} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`manual-${k}`} />
            </label>
          ))}
        </div>
        <DialogFooter><Button onClick={save} className="bg-navy" data-testid="manual-save-btn">Save entries</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
