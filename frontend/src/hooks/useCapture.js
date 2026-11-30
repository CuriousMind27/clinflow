import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { errMsg } from "@/lib/api";
import { scriptFor } from "@/lib/demoScripts";
import { speakLine, stopSpeech, synth, unlockSpeech } from "@/lib/speech";
import { getOutbox, pushOutbox, flushOutbox, getDraft, setDraft, newClientId } from "@/lib/outbox";

const demoKey = (id) => `clinflow_demo_${id}`;

// Owns capture state: dictation/demo streaming, device persistence, sync and interruption.
export function useCapture({ id, enc, setEnc, api }) {
  // Demo (simulated) first: it works with no extra apps or keys; Wispr Flow is one click away.
  const [mode, setMode] = useState("demo");
  const [language, setLanguage] = useState("Mixed");
  const [speaker, setSpeaker] = useState("patient");
  const [state, setState] = useState("idle");
  const [live, setLiveState] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(getOutbox(id));
  const [deviceSavedAt, setDeviceSavedAt] = useState(null);
  const [recoveredDraft, setRecoveredDraft] = useState(() => getDraft(id));
  const liveRef = useRef("");
  const timer = useRef(null);
  const demo = useRef({ line: Number(localStorage.getItem(demoKey(id)) || 0), word: 0 });
  const commitRef = useRef(null);
  // Voice for the SIMULATED conversation (browser speech; on by default, can be muted).
  const [sound, setSoundState] = useState(!!synth);
  const soundRef = useRef(!!synth);
  const speaking = useRef(false);
  const spokenLine = useRef(-1);
  const setSound = useCallback((on) => {
    soundRef.current = on;
    setSoundState(on);
    if (on) unlockSpeech();   // called from the click, so the browser allows the voice
    else { stopSpeech(); speaking.current = false; spokenLine.current = -1; }
  }, []);

  useEffect(() => { if (enc?.patient?.language) setLanguage(enc.patient.language); }, [enc?.patient?.language]);

  // Server is the source of truth for demo progress, so recovery on another device never replays lines.
  const demoDone = enc ? enc.segments.filter((s) => s.source === "demo_simulation").length : 0;
  useEffect(() => {
    if (demoDone > demo.current.line) { demo.current = { line: demoDone, word: 0 }; localStorage.setItem(demoKey(id), String(demoDone)); }
  }, [demoDone, id]);

  const setLive = useCallback((t) => {
    liveRef.current = t;
    setLiveState(t);
    setDraft(id, t);
    setDeviceSavedAt(new Date().toISOString());
  }, [id]);

  const sync = useCallback(async () => {
    try {
      const r = await flushOutbox(api, id);
      if (r) setEnc(r);
      setOnline(true);
    } catch (e) {
      if (!e.response) setOnline(false);
      else toast.error(errMsg(e));
    }
    setPending(getOutbox(id));
  }, [api, id, setEnc]);

  const commit = useCallback(async (text, opts = {}) => {
    const t = (text ?? liveRef.current).trim();
    if (!t) return;
    pushOutbox(id, {
      client_id: newClientId(), text: t, language, complete: opts.complete ?? true,
      source: opts.source || (mode === "demo" ? "demo_simulation" : "wispr_dictation"),
      speaker: opts.speaker || speaker, captured_at: new Date().toISOString(),
    });
    if (!opts.keepLive) setLive("");
    setPending(getOutbox(id));
    await sync();
  }, [id, language, mode, speaker, setLive, sync]);
  commitRef.current = commit;

  const stopDemo = () => {
    clearInterval(timer.current); timer.current = null;
    stopSpeech(); speaking.current = false; spokenLine.current = -1;
  };

  const startDemo = useCallback(() => {
    const script = scriptFor(enc.patient);
    // Already fully played and saved: replay it (voice + text) without saving anything again.
    if (demo.current.line >= script.length) {
      const r = { line: 0, word: 0 };
      const show = (t) => { liveRef.current = t; setLiveState(t); };
      toast.info("Replaying the simulated conversation. It is already saved, nothing new is added.");
      timer.current = setInterval(() => {
        const line = script[r.line];
        if (!line) { stopDemo(); show(""); setState("idle"); toast.info("Replay finished"); return; }
        if (soundRef.current && spokenLine.current !== r.line) {
          spokenLine.current = r.line;
          speaking.current = true;
          speakLine(line, () => { speaking.current = false; }, enc.patient);
        }
        const words = line.text.split(" ");
        if (r.word < words.length) { r.word += 1; show(words.slice(0, r.word).join(" ")); return; }
        if (soundRef.current && speaking.current) return;
        r.line += 1; r.word = 0;
      }, 110);
      return;
    }
    timer.current = setInterval(() => {
      const d = demo.current;
      const line = script[d.line];
      if (!line) { stopDemo(); setState("idle"); toast.info("Simulated conversation finished"); return; }
      if (soundRef.current && spokenLine.current !== d.line) {
        spokenLine.current = d.line;
        speaking.current = true;
        speakLine(line, () => { speaking.current = false; }, enc.patient);
      }
      const words = line.text.split(" ");
      if (d.word < words.length) { d.word += 1; setLive(words.slice(0, d.word).join(" ")); return; }
      if (soundRef.current && speaking.current) return;   // let the voice finish the line first
      commitRef.current(line.text, { speaker: line.speaker, source: "demo_simulation" });
      d.line += 1; d.word = 0;
      localStorage.setItem(demoKey(id), String(d.line));
    }, 110);
  }, [enc, id, setLive]);

  const toggleMic = useCallback(async (focusDictation) => {
    if (state === "listening") {
      stopDemo();
      setState("idle");
      if (mode === "wispr") await commit();
      return;
    }
    if (mode === "demo" && soundRef.current) unlockSpeech();   // must run inside the click, before any await
    if (enc.status === "waiting") await api.post(`/encounters/${id}/start`).then((r) => setEnc(r.data)).catch(() => {});
    setState("listening");
    if (mode === "demo") startDemo();
    else focusDictation?.();
  }, [state, mode, enc, api, id, setEnc, commit, startDemo]);

  const interrupt = useCallback(async (reason) => {
    stopDemo();
    const partial = liveRef.current.trim();
    const source = mode === "demo" ? "demo_simulation" : "wispr_dictation";
    const client_id = newClientId();
    if (mode === "demo" && demo.current.word > 0) { demo.current.line += 1; demo.current.word = 0; localStorage.setItem(demoKey(id), String(demo.current.line)); }
    try {
      const r = await api.post(`/encounters/${id}/interrupt`, { reason, partial_text: partial, client_id, language, source });
      setEnc(r.data);
      toast.warning(partial ? `Capture interrupted — ${partial.split(" ").length} words kept and flagged incomplete` : "Capture interrupted");
    } catch (e) {
      if (partial) pushOutbox(id, { client_id, text: partial, source, speaker: "patient", language, complete: false, captured_at: new Date().toISOString() });
      setPending(getOutbox(id));
      toast.error("Offline: the partial words are saved on this device and flagged incomplete");
    }
    setLive("");
    setState("interrupted");
  }, [api, id, language, mode, setEnc, setLive]);

  const resume = useCallback(async (method) => {
    try {
      const r = await api.post(`/encounters/${id}/resume`, { method });
      setEnc(r.data);
      setState("idle");
      return true;
    } catch (e) {
      toast.error(errMsg(e));
      return false;
    }
  }, [api, id, setEnc]);

  useEffect(() => {
    if (mode !== "wispr" || !live.trim()) return undefined;
    const t = setTimeout(() => commitRef.current(), 4000);
    return () => clearTimeout(t);
  }, [live, mode]);

  useEffect(() => {
    const on = () => { setOnline(true); sync(); };
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    if (getOutbox(id).length) sync().then(() => toast.success("Unsynced segments from this device were saved"));
    const retry = setInterval(() => { if (getOutbox(id).length) sync(); }, 10000);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearInterval(retry); stopDemo(); };
  }, [id, sync]);

  const switchMode = (m) => { stopDemo(); setState("idle"); setMode(m); };

  return {
    mode, switchMode, sound, setSound, canSpeak: !!synth, language, setLanguage, speaker, setSpeaker, state, live, setLive, online, pending,
    deviceSavedAt, recoveredDraft, setRecoveredDraft, commit, toggleMic, interrupt, resume, sync,
  };
}
