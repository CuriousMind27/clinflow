// Reads SIMULATED demo lines aloud with the browser's built-in speech (no key, no network).
// Indian English voice when available; nurse and patient get different pitches.
export const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

// Chrome drops utterances that get garbage-collected (and then never fires onend), so keep them referenced.
const live = new Set();

const pickVoice = () => {
  const voices = synth?.getVoices() || [];
  return voices.find((v) => v.lang === "en-IN") || voices.find((v) => v.lang?.startsWith("en")) || null;
};
if (synth && synth.getVoices().length === 0) synth.addEventListener?.("voiceschanged", () => {}, { once: true });

// Browsers (Safari strictly) only allow speech that starts inside a user's click.
// Call this synchronously from the click handler, before any timer starts.
export function unlockSpeech() {
  if (!synth) return;
  synth.cancel();
  synth.resume();
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  live.add(u);
  u.onend = u.onerror = () => live.delete(u);
  synth.speak(u);
}

export function speakLine(line, onEnd) {
  if (!synth) { onEnd?.(); return; }
  let done = false;
  const finish = () => { if (done) return; done = true; clearTimeout(guard); live.delete(u); onEnd?.(); };
  const u = new SpeechSynthesisUtterance(line.text.replace(/\.\.\./g, ", "));
  const voice = pickVoice();
  if (voice) { u.voice = voice; u.lang = voice.lang; }
  u.rate = 0.95;
  u.pitch = line.speaker === "nurse" ? 1.25 : 0.85;
  u.onend = finish;
  u.onerror = finish;
  live.add(u);
  // Never let the demo stall if the browser fails to report the end of speech.
  const guard = setTimeout(finish, 2500 + line.text.split(" ").length * 650);
  synth.resume();
  synth.speak(u);
}

export const stopSpeech = () => { synth?.cancel(); live.clear(); };
