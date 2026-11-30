const N = "(\\d{1,3}(?:\\.\\d)?)";
const GAP = "[^\\d]{0,20}?";
const RULES = [
  ["pulse", "(?:pulse|heart rate|hr)"],
  ["spo2", "(?:spo ?2|sp o2|oxygen saturation|oxygen|saturation|sats?)"],
  ["temperature", "(?:temperature|temp|fever)"],
  ["resp_rate", "(?:respiratory rate|respiration rate|resp rate|respiration|resp|rr|breathing rate)"],
  ["glucose", "(?:blood sugar|glucose|sugar|grbs|rbs)"],
  ["pain_score", "(?:pain score|pain)"],
];

// Reads only numbers that follow a recognised vital name; anything else is left for the nurse.
export function parseVitals(text) {
  const t = text.toLowerCase().replace(/,/g, " ");
  const out = {};
  const notes = [];
  const bp = t.match(new RegExp(`\\b(?:bp|blood pressure|pressure)${GAP}(\\d{2,3})\\s*(?:/|over|by|on|upon)?\\s*(\\d{2,3})`));
  if (bp) { out.bp_systolic = Number(bp[1]); out.bp_diastolic = Number(bp[2]); }
  RULES.forEach(([key, words]) => {
    const m = t.match(new RegExp(`\\b${words}\\b${GAP}${N}`));
    if (m) out[key] = Number(m[1]);
  });
  if (out.temperature > 45) {
    notes.push(`Temperature ${out.temperature} °F converted to °C`);
    out.temperature = Math.round(((out.temperature - 32) * 5) / 9 * 10) / 10;
  }
  return { values: out, notes };
}
