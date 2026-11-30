// Reads SIMULATED demo lines aloud with the browser's built-in speech (no key, no network).
// Indian English voice when available; nurse and patient get different pitches.
export const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

const pickVoice = () => {
  const voices = synth?.getVoices() || [];
  return voices.find((v) => v.lang === "en-IN") || voices.find((v) => v.lang?.startsWith("en")) || null;
};

export function speakLine(line, onEnd) {
  if (!synth) { onEnd?.(); return; }
  const u = new SpeechSynthesisUtterance(line.text.replace(/\.\.\./g, ", "));
  const voice = pickVoice();
  if (voice) { u.voice = voice; u.lang = voice.lang; }
  u.rate = 0.95;
  u.pitch = line.speaker === "nurse" ? 1.25 : 0.85;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  synth.speak(u);
}

export const stopSpeech = () => synth?.cancel();
