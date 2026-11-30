import { useRef } from "react";
import { Mic, Pause, AlertTriangle, Volume2, VolumeX } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

const STATUS = {
  wispr: { idle: "Tap the mic and speak with Wispr Flow", listening: "Listening · each pause is saved for you", interrupted: "Capture interrupted · choose how to continue above" },
  demo: { idle: "Tap the mic to play a SIMULATED conversation", listening: "SIMULATED conversation playing (not real voice)", interrupted: "Simulated capture interrupted · choose how to continue above" },
};

const ModeToggle = ({ mode, onChange }) => (
  <div className="inline-flex rounded-full border border-white/15 bg-white/5 p-0.5 text-[11px]">
    {[["wispr", "Wispr Flow"], ["demo", "Demo (simulated)"]].map(([k, label]) => (
      <button key={k} type="button" onClick={() => onChange(k)} data-testid={`mode-${k}`}
        className={`rounded-full px-3 py-1 transition-colors ${mode === k ? "bg-white text-navy" : "text-white/60 hover:text-white"}`}>{label}</button>
    ))}
  </div>
);

export function MicDock({ cap }) {
  const dictRef = useRef(null);
  const { mode, state } = cap;
  return (
    <div className="rounded-3xl bg-navy p-6 text-white shadow-xl" data-testid="mic-dock">
      <div className="flex items-center justify-end gap-2">
        {mode === "demo" && cap.canSpeak && (
          <button type="button" onClick={() => cap.setSound(!cap.sound)} aria-pressed={cap.sound} data-testid="demo-sound-toggle"
            aria-label={cap.sound ? "Turn simulated voice off" : "Turn simulated voice on"}
            className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] transition-colors ${cap.sound ? "bg-teal text-white" : "border border-white/15 bg-white/5 text-white/70 hover:text-white"}`}>
            {cap.sound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}{cap.sound ? "Sound on" : "Sound off"}
          </button>
        )}
        <ModeToggle mode={mode} onChange={cap.switchMode} />
      </div>
      <div className="flex flex-col items-center gap-4 pb-2 text-center">
        <button type="button" onClick={() => cap.toggleMic(() => dictRef.current?.focus())} data-testid="mic-toggle-btn" aria-label="Start or pause capture"
          className={`relative grid h-28 w-28 place-items-center rounded-full text-white shadow-lg transition-transform hover:scale-105 ${state === "listening" ? "bg-teal" : state === "interrupted" ? "bg-red-600" : "bg-white/10 ring-2 ring-teal"}`}>
          {state === "listening" && (<><span className="mic-ring" /><span className="mic-ring delay" /></>)}
          {state === "listening" ? <Pause className="h-10 w-10" /> : state === "interrupted" ? <AlertTriangle className="h-10 w-10" /> : <Mic className="h-10 w-10" />}
        </button>
        <div className="text-sm font-medium" data-testid="capture-status">{STATUS[mode][state]}</div>
      </div>
      {mode === "wispr" ? (
        <>
          <Textarea ref={dictRef} value={cap.live} onChange={(e) => cap.setLive(e.target.value)} rows={2} data-testid="dictation-box"
            placeholder="Your words appear here as Wispr Flow types them"
            className="mt-2 border-white/15 bg-white/5 text-white placeholder:text-white/40" />
          <p className="mt-2 text-[11px] text-white/50">ClinFlow receives what the Wispr Flow desktop app types here. It cannot tell whether Wispr Flow is running.</p>
        </>
      ) : (
        <div className="mt-2 min-h-[60px] rounded-xl border border-white/10 bg-white/5 p-3 text-sm italic text-white/90" data-testid="demo-live-line">
          <span className={state === "listening" ? "caret-live" : ""}>{cap.live || "Simulated speech appears here."}</span>
        </div>
      )}
    </div>
  );
}
