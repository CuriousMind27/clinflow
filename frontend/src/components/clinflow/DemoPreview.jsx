import { useEffect, useRef, useState } from "react";
import { AudioLines, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { scriptFor } from "@/lib/demoScripts";

// Landing-page preview: plays the SIMULATED Rajesh conversation word by word and shows
// what ClinFlow picks up as each line arrives. Runs entirely in the browser (no API, no key).
const SCRIPT = scriptFor({ name: "Rajesh" });
const WORD_MS = 120;
const LINE_PAUSE_MS = 700;
const END_HOLD_MS = 5000;

// Shown once the line at index `after` has finished.
const INSIGHTS = [
  { after: 2, tone: "amber", label: "Ambiguous onset", text: "Ask: “Was it 15 or 50 minutes ago?”" },
  { after: 3, tone: "red", label: "Red flag", text: "Chest heaviness + breathlessness + left arm pain → urgent review" },
  { after: 5, tone: "teal", label: "History", text: "Diabetes on metformin · BP tablet, name unknown" },
  { after: 6, tone: "amber", label: "Contradiction", text: "Said no allergies, then a rash after penicillin" },
];
const TONE = { amber: "text-amber-300", red: "text-red-300", teal: "text-teal-200" };

const Wave = ({ on }) => (
  <div className="flex h-10 items-center gap-1" aria-hidden="true">
    {Array.from({ length: 28 }).map((_, i) => (
      <span key={i} className="wave-bar"
        style={{ animationDelay: `${(i % 7) * 0.11}s`, animationPlayState: on ? "running" : "paused", opacity: on ? 1 : 0.35 }} />
    ))}
  </div>
);

// Read a line aloud with the browser's built-in speech (no key, no network).
// Indian English voice when available; nurse and patient get different pitches.
const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
const pickVoice = () => {
  const voices = synth?.getVoices() || [];
  return voices.find((v) => v.lang === "en-IN") || voices.find((v) => v.lang?.startsWith("en")) || null;
};
const speak = (line, onEnd) => {
  if (!synth) { onEnd(); return; }
  const u = new SpeechSynthesisUtterance(line.text.replace(/\.\.\./g, ", "));
  const voice = pickVoice();
  if (voice) { u.voice = voice; u.lang = voice.lang; }
  u.rate = 0.95;
  u.pitch = line.speaker === "nurse" ? 1.25 : 0.85;
  u.onend = onEnd;
  u.onerror = onEnd;
  synth.speak(u);
};

export default function DemoPreview() {
  const [pos, setPos] = useState({ line: 0, word: 0 });
  const [playing, setPlaying] = useState(true);
  const [sound, setSound] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const timer = useRef(null);
  const spokenLine = useRef(-1);

  // Start speaking each line as it begins (only when sound is on).
  useEffect(() => {
    if (!sound || !playing || !SCRIPT[pos.line] || spokenLine.current === pos.line) return;
    spokenLine.current = pos.line;
    setSpeaking(true);
    speak(SCRIPT[pos.line], () => setSpeaking(false));
  }, [sound, playing, pos.line]);

  // Stop any speech when sound is turned off, the demo pauses, or the page is left.
  useEffect(() => {
    if (sound && playing) return undefined;
    synth?.cancel();
    setSpeaking(false);
    spokenLine.current = -1;
    return undefined;
  }, [sound, playing]);
  useEffect(() => () => synth?.cancel(), []);

  useEffect(() => {
    if (!playing) return undefined;
    const line = SCRIPT[pos.line];
    let next;
    let wait = WORD_MS;
    if (!line) { next = { line: 0, word: 0 }; wait = END_HOLD_MS; spokenLine.current = -1; }   // loop
    else if (pos.word < line.text.split(" ").length) next = { ...pos, word: pos.word + 1 };
    else if (sound && speaking) return undefined;                       // wait for the voice to finish the line
    else { next = { line: pos.line + 1, word: 0 }; wait = LINE_PAUSE_MS; }
    timer.current = setTimeout(() => setPos(next), wait);
    return () => clearTimeout(timer.current);
  }, [pos, playing, sound, speaking]);

  const done = pos.line >= SCRIPT.length;
  const current = SCRIPT[Math.min(pos.line, SCRIPT.length - 1)];
  const shownText = done ? current.text : current.text.split(" ").slice(0, pos.word).join(" ");
  const finished = done ? SCRIPT.length - 1 : (pos.word >= current.text.split(" ").length ? pos.line : pos.line - 1);
  const insights = INSIGHTS.filter((i) => i.after <= finished).slice(-2);
  const live = playing && !done;

  return (
    <div className="rounded-3xl bg-navy p-6 text-white shadow-xl fade-up" style={{ animationDelay: "0.15s" }} data-testid="demo-preview">
      <div className="flex items-center justify-between text-xs text-white/60">
        <span>CF-8401 · Rajesh Kumar, 56 · Kannada</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5">Demo preview · simulated</span>
      </div>
      <div className="mt-6 flex items-center gap-4">
        <button type="button" onClick={() => (done ? (setPos({ line: 0, word: 0 }), setPlaying(true)) : setPlaying((p) => !p))}
          className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full bg-teal transition-transform hover:scale-105"
          aria-label={done ? "Replay demo" : playing ? "Pause demo" : "Play demo"} data-testid="demo-preview-toggle">
          {live && <><span className="mic-ring" /><span className="mic-ring delay" /></>}
          {done ? <RotateCcw className="h-7 w-7" /> : playing ? <AudioLines className="h-7 w-7" /> : <Play className="h-7 w-7" />}
        </button>
        <Wave on={live} />
        {synth && (
          <button type="button" onClick={() => { setSound((s) => !s); setPlaying(true); }}
            className={`ml-auto flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${sound ? "bg-teal text-white" : "bg-white/10 text-white/80 hover:bg-white/20"}`}
            aria-label={sound ? "Turn sound off" : "Turn sound on"} aria-pressed={sound} data-testid="demo-preview-sound">
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {sound ? "Sound on" : "Sound off"}
          </button>
        )}
      </div>
      <div className="mt-6 min-h-[72px]" aria-live="polite">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
          {current.speaker === "nurse" ? "Nurse" : "Patient"} · line {Math.min(pos.line + 1, SCRIPT.length)} of {SCRIPT.length}
        </div>
        <p className={`mt-1 text-sm italic text-white/85 ${live ? "caret-live" : ""}`} data-testid="demo-preview-line">“{shownText}”</p>
      </div>
      <div className="mt-4 space-y-2 min-h-[96px]">
        {insights.length === 0 && <div className="rounded-xl bg-white/5 p-3 text-sm text-white/50">ClinFlow is listening…</div>}
        {insights.map((i) => (
          <div key={i.label} className="rounded-xl bg-white/10 p-3 text-sm fade-up" data-testid="demo-preview-insight">
            <span className={`font-semibold ${TONE[i.tone]}`}>{i.label}</span> — {i.text}
          </div>
        ))}
      </div>
    </div>
  );
}
