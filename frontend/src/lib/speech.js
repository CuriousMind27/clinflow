// Reads SIMULATED demo lines aloud with the browser's built-in speech (no key, no network).
// The nurse and female patients get a female voice, male patients a male voice, Indian voices first.
export const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

// Chrome drops utterances that get garbage-collected (and then never fires onend), so keep them referenced.
const live = new Set();

// Voice names differ per OS/browser (macOS, Windows "Microsoft …", Chrome "Google …"); first match wins.
const FEMALE_BY_LANGUAGE = { Kannada: ["Soumya"], Tamil: ["Vani"], Hindi: ["Lekha", "Google हिन्दी"] };
const FEMALE = ["Veena", "Isha", "Microsoft Neerja", "Microsoft Heera", "Microsoft Swara", "Microsoft Kalpana", "Lekha",
  "Google हिन्दी", "Soumya", "Vani", "Samantha", "Karen", "Moira", "Tessa", "Google UK English Female", "Microsoft Zira",
  "Microsoft Hazel", "Microsoft Susan", "Kathy", "Flo", "Sandy", "Shelley"];
const MALE = ["Rishi", "Microsoft Ravi", "Microsoft Prabhat", "Microsoft Hemant", "Daniel", "Google UK English Male",
  "Microsoft David", "Microsoft George", "Alex", "Fred", "Reed", "Rocko", "Eddy"];

const findVoice = (names, voices) => {
  for (const n of names) {
    const v = voices.find((x) => x.name === n || x.name.startsWith(`${n} `) || x.name.startsWith(`${n}-`));
    if (v) return v;
  }
  return null;
};

// Returns { voice, pitch }. Without a matching voice, pitch alone tells the speakers apart.
// `avoid` is a voice already taken by the other woman in the conversation, so the two sound different.
export function voiceFor(gender, language, avoid = null) {
  const voices = synth?.getVoices() || [];
  if (gender === "female") {
    const pool = voices.filter((x) => !avoid || x.name !== avoid.name);
    const v = findVoice([...(FEMALE_BY_LANGUAGE[language] || []), ...FEMALE], pool)
      || pool.find((x) => /female/i.test(x.name));
    if (v) return { voice: v, pitch: 1 };
    // Only one female voice available: reuse it, and raise the pitch for the second speaker.
    return avoid ? { voice: avoid, pitch: 1.25 } : { voice: voices.find((x) => x.lang === "en-IN") || null, pitch: 1.35 };
  }
  const v = findVoice(MALE, voices) || voices.find((x) => /\bmale\b/i.test(x.name));
  return v ? { voice: v, pitch: 1 } : { voice: voices.find((x) => x.lang === "en-IN") || null, pitch: 0.85 };
}

// Who is speaking: the nurse is a woman in every demo script; the patient's gender comes from registration.
export const speakerGender = (line, patient) =>
  line.speaker === "nurse" ? "female" : String(patient?.gender || "").toLowerCase() === "female" ? "female" : "male";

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

export function speakLine(line, onEnd, patient) {
  if (!synth) { onEnd?.(); return; }
  let done = false;
  const finish = () => { if (done) return; done = true; clearTimeout(guard); live.delete(u); onEnd?.(); };
  const u = new SpeechSynthesisUtterance(line.text.replace(/\.\.\./g, ", "));
  // Female patient keeps the voice for her language; the nurse then takes a different female voice.
  const patientFemale = String(patient?.gender || "").toLowerCase() === "female";
  const avoid = line.speaker === "nurse" && patientFemale ? voiceFor("female", patient?.language).voice : null;
  const { voice, pitch } = voiceFor(speakerGender(line, patient), patient?.language, avoid);
  if (voice) { u.voice = voice; u.lang = voice.lang; }
  u.rate = 0.95;
  u.pitch = pitch;
  u.onend = finish;
  u.onerror = finish;
  live.add(u);
  // Never let the demo stall if the browser fails to report the end of speech.
  const guard = setTimeout(finish, 2500 + line.text.split(" ").length * 650);
  synth.resume();
  synth.speak(u);
}

export const stopSpeech = () => { synth?.cancel(); live.clear(); };
