import type { Obligation, ObligationTrack } from "@/lib/compliance";

// NIB/OSS first: every other permit builds on it, so it leads "Berikutnya" and each group.
const TRACK_ORDER: ObligationTrack[] = ["OSS", "PIRT", "HALAL", "SPT"];
const trackRank = (t: ObligationTrack) => TRACK_ORDER.indexOf(t);

export function groupObligations(obligations: Obligation[], done: Set<string>, track?: ObligationTrack) {
  const g = { todo: [] as Obligation[], verify: [] as Obligation[], finished: [] as Obligation[] };
  for (const o of obligations) {
    if (track && o.track !== track) continue;
    if (done.has(o.obligation_id)) g.finished.push(o);
    else if (o.needs_manual_verification) g.verify.push(o);
    else g.todo.push(o);
  }
  const byTrack = (a: Obligation, b: Obligation) => trackRank(a.track) - trackRank(b.track); // stable sort
  g.todo.sort(byTrack);
  g.verify.sort(byTrack);
  return g;
}

export const TRACK_TAG: Record<ObligationTrack, string> = { OSS: "OSS-RBA", PIRT: "PIRT", HALAL: "Halal", SPT: "SPT" };

// Obligations whose requirement is fulfilled by one of the generated drafts (see backend DOCUMENT_CLAUSES).
const DOCUMENT_OBLIGATIONS = new Set([
  "OSS-002", "OSS-003", "OSS-005", "OSS-010", // surat pernyataan mandiri: K3L, lingkungan/SPPL, tata ruang
  "PIRT-001", "PIRT-004", "PIRT-005", // komitmen higienitas & sanitasi P-IRT
  "HALAL-002", "HALAL-003", // surat ikrar halal (self-declare)
]);

export function hasDocument(o: Obligation) {
  return DOCUMENT_OBLIGATIONS.has(o.obligation_id);
}
