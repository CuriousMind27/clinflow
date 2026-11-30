import { Link } from "react-router-dom";
import { AudioLines, ShieldCheck, Languages, LifeBuoy, ArrowRight } from "lucide-react";
import { Brand } from "@/components/clinflow/Brand";

const STEPS = ["Capture", "Understand", "Clarify", "Recover", "Structure", "Validate", "Handover"];

const Feature = ({ icon: Icon, title, text }) => (
  <div className="rounded-2xl border border-border bg-white p-5 fade-up">
    <Icon className="h-5 w-5 text-teal" />
    <div className="mt-3 font-semibold text-navy">{title}</div>
    <p className="mt-1 text-sm text-muted-foreground">{text}</p>
  </div>
);

const Wave = () => (
  <div className="flex h-10 items-center gap-1">
    {Array.from({ length: 28 }).map((_, i) => (
      <span key={i} className="wave-bar" style={{ animationDelay: `${(i % 7) * 0.11}s` }} />
    ))}
  </div>
);

export default function Landing() {
  return (
    <div className="min-h-screen bg-mist grain">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Brand />
        <Link to="/app" data-testid="landing-open-btn" className="rounded-full bg-navy px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-700">Sign in</Link>
      </header>
      <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-16 pt-10 lg:grid-cols-[1.2fr_1fr]">
        <div className="fade-up">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-600">For Indian hospitals, clinics & PHCs</p>
          <h1 className="mt-4 font-display text-4xl font-semibold leading-tight text-navy sm:text-5xl lg:text-6xl">Bridging patient conversations and clinical decisions.</h1>
          <p className="mt-6 max-w-xl text-base text-muted-foreground">Nurses talk with patients in Kannada, Tamil, Hindi, English — or all of them at once. ClinFlow turns that conversation into a structured, nurse-validated handover the doctor can trust.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/app" data-testid="landing-get-started-btn" className="inline-flex items-center gap-2 rounded-full bg-teal px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-600">Open ClinFlow <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
        <div className="rounded-3xl bg-navy p-6 text-white shadow-xl fade-up" style={{ animationDelay: "0.15s" }}>
          <div className="flex items-center justify-between text-xs text-white/60"><span>CF-8401 · Rajesh Kumar, 56 · Kannada</span><span className="rounded-full bg-white/10 px-2 py-0.5">Demo preview</span></div>
          <div className="mt-6 flex items-center gap-4">
            <div className="relative grid h-16 w-16 place-items-center rounded-full bg-teal"><span className="mic-ring" /><span className="mic-ring delay" /><AudioLines className="h-7 w-7" /></div>
            <Wave />
          </div>
          <p className="mt-6 text-sm italic text-white/80">“Madam, ede alli tumba bhaara ide… pain started 15… maybe 50 minutes ago.”</p>
          <div className="mt-4 rounded-xl bg-white/10 p-3 text-sm"><span className="font-semibold text-amber-300">Ambiguous onset</span> — ask: “Was it fifteen or fifty minutes ago?”</div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="flex flex-wrap gap-2">{STEPS.map((s, i) => <span key={s} className="rounded-full border border-teal/30 bg-white px-3 py-1 text-xs font-medium text-navy">{i + 1}. {s}</span>)}</div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Feature icon={Languages} title="Multilingual by default" text="Code-switched speech is kept verbatim next to the structured clinical English." />
          <Feature icon={LifeBuoy} title="Voice-first, never voice-dependent" text="Mic drops, crashes or network loss never erase what was captured. Continue by voice, text or manual entry." />
          <Feature icon={ShieldCheck} title="Nurse-validated handovers" text="Nothing reaches the doctor as complete without explicit nurse sign-off. Red flags skip the queue." />
        </div>
      </section>
    </div>
  );
}
