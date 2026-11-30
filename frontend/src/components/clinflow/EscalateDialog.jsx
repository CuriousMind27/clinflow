import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function EscalateDialog({ open, onOpenChange, onSubmit }) {
  const [reason, setReason] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="escalate-dialog">
        <DialogHeader>
          <DialogTitle>Request urgent clinician review</DialogTitle>
          <DialogDescription>The doctor dashboard is alerted immediately and an email is sent — documentation and validation can continue afterwards.</DialogDescription>
        </DialogHeader>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What concerns you? e.g. patient looks pale and sweaty" data-testid="escalate-reason-input" />
        <DialogFooter>
          <Button className="bg-red-600 hover:bg-red-700" disabled={reason.trim().length < 3} onClick={async () => { await onSubmit(reason); setReason(""); onOpenChange(false); }} data-testid="escalate-submit-btn">Alert clinician now</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
