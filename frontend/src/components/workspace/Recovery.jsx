import { LifeBuoy, Mic, Keyboard, ClipboardEdit, CloudOff, HardDriveDownload } from "lucide-react";
import { fmtTime } from "@/lib/api";
import { INTERRUPT_REASONS } from "@/lib/constants";
import { Button } from "@/components/ui/button";

export function RecoveryBanner({ enc, onResume }) {
  if (enc.status !== "recovery_required") return null;
  const open = enc.interruptions.filter((i) => !i.resolved);
  const last = open[open.length - 1];
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4" data-testid="recovery-banner">
      <div className="flex items-start gap-3">
        <LifeBuoy className="mt-0.5 h-5 w-5 text-amber-700" />
        <div className="flex-1 text-sm text-amber-900">
          <div className="font-semibold">Capture interrupted{last ? ` · ${INTERRUPT_REASONS[last.reason]} at ${fmtTime(last.at)}` : ""}</div>
          <p className="mt-1">Everything saved before the interruption is intact ({enc.segments.filter((s) => s.status === "saved").length} segments).
            {last?.partial_words ? ` ${last.partial_words} words from the interrupted utterance were kept and flagged incomplete.` : " No partial words were captured."}
            {" "}Anything said after that point was <strong>not captured</strong> and cannot be recovered — please re-ask.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onResume("voice")} className="bg-teal hover:bg-teal-600" data-testid="recover-voice-btn"><Mic className="mr-1 h-4 w-4" />Reconnect voice</Button>
            <Button size="sm" variant="outline" onClick={() => onResume("text")} data-testid="recover-text-btn"><Keyboard className="mr-1 h-4 w-4" />Continue with text</Button>
            <Button size="sm" variant="outline" onClick={() => onResume("manual")} data-testid="recover-manual-btn"><ClipboardEdit className="mr-1 h-4 w-4" />Complete manually</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DeviceDraftNotice({ draft, onRestore, onSaveIncomplete, onDiscard }) {
  if (!draft?.text) return null;
  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900" data-testid="device-draft-notice">
      <div className="flex items-center gap-2 font-semibold"><HardDriveDownload className="h-4 w-4" />Unsaved capture found on this device ({draft.text.split(" ").length} words, last written {fmtTime(draft.at)})</div>
      <p className="mt-1 italic">“{draft.text}”</p>
      <p className="mt-1 text-xs">This is exactly what was stored locally before the app closed. Nothing beyond it could be recovered.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={onRestore} data-testid="draft-restore-btn">Restore into capture box</Button>
        <Button size="sm" variant="outline" onClick={onSaveIncomplete} data-testid="draft-save-incomplete-btn">Save as incomplete segment</Button>
        <Button size="sm" variant="ghost" onClick={onDiscard} data-testid="draft-discard-btn">Discard</Button>
      </div>
    </div>
  );
}

export const OfflineNotice = ({ online, pending }) =>
  !online || pending > 0 ? (
    <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2 text-sm text-slate-700" data-testid="offline-notice">
      <CloudOff className="h-4 w-4" />
      {!online ? "Network unavailable — keep capturing. " : ""}{pending} segment(s) stored on this device, will sync automatically without duplicates.
    </div>
  ) : null;
