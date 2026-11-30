import type { Obligation, ObligationTrack } from "@/lib/compliance";

export function groupObligations(obligations: Obligation[], done: Set<string>, track?: ObligationTrack) {
  const g = { todo: [] as Obligation[], verify: [] as Obligation[], finished: [] as Obligation[] };
  for (const o of obligations) {
    if (track && o.track !== track) continue;
    if (done.has(o.obligation_id)) g.finished.push(o);
    else if (o.needs_manual_verification) g.verify.push(o);
    else g.todo.push(o);
  }
  return g;
}
