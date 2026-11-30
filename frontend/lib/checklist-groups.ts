import type { Obligation, ObligationTrack } from "@/lib/compliance";

// NIB (OSS) comes first: halal, P-IRT and tax steps depend on it.
const TRACK_ORDER: ObligationTrack[] = ["OSS", "PIRT", "HALAL", "SPT"];

export function groupObligations(obligations: Obligation[], done: Set<string>, track?: ObligationTrack) {
  const g = { todo: [] as Obligation[], verify: [] as Obligation[], finished: [] as Obligation[] };
  const ordered = [...obligations].sort((a, b) => TRACK_ORDER.indexOf(a.track) - TRACK_ORDER.indexOf(b.track));
  for (const o of ordered) {
    if (track && o.track !== track) continue;
    if (done.has(o.obligation_id)) g.finished.push(o);
    else if (o.needs_manual_verification) g.verify.push(o);
    else g.todo.push(o);
  }
  return g;
}

export const TRACK_TAG: Record<ObligationTrack, string> = { OSS: "OSS-RBA", PIRT: "PIRT", HALAL: "Halal", SPT: "SPT" };

// shortcut: no obligation-to-document mapping in the data, so this goes by track; upgrade when the API returns one.
export function hasDocument(o: Obligation) {
  // Exemption rows ("Pengecualian ...") say the step does not apply, so there is nothing to draft.
  return o.track !== "SPT" && !/^\s*pengecualian/i.test(o.requirement_text ?? "");
}
