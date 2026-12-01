import { expect, test } from "vitest";
import { groupObligations, hasDocument } from "@/lib/checklist-groups";
import type { Obligation } from "@/lib/compliance";

const ob = (id: string, track: Obligation["track"], verify = false) =>
  ({ obligation_id: id, track, needs_manual_verification: verify }) as Obligation;

test("done wins over verify", () => {
  const g = groupObligations([ob("a", "OSS", true), ob("b", "OSS"), ob("c", "OSS", true)], new Set(["a"]));
  expect(g.finished.map((o) => o.obligation_id)).toEqual(["a"]);
  expect(g.todo.map((o) => o.obligation_id)).toEqual(["b"]);
  expect(g.verify.map((o) => o.obligation_id)).toEqual(["c"]);
});

test("track filter and empty input", () => {
  const g = groupObligations([ob("a", "OSS"), ob("b", "PIRT")], new Set(), "PIRT");
  expect(g.todo.map((o) => o.obligation_id)).toEqual(["b"]);
  expect(groupObligations([], new Set())).toEqual({ todo: [], verify: [], finished: [] });
});

test("hasDocument only for obligations that have a matching draft", () => {
  const has = (id: string) => hasDocument(ob(id, id.split("-")[0] as Obligation["track"]));
  expect(["OSS-003", "OSS-005", "PIRT-005", "HALAL-002", "HALAL-003"].map(has)).toEqual([true, true, true, true, true]);
  expect(["OSS-011", "OSS-012", "HALAL-001", "SPT-001"].map(has)).toEqual([false, false, false, false]);
});

test("todo is ordered NIB/OSS first, then PIRT, Halal, SPT, keeping input order inside a track", () => {
  const g = groupObligations(
    [ob("h1", "HALAL"), ob("s1", "SPT"), ob("p1", "PIRT"), ob("o2", "OSS"), ob("o1", "OSS"), ob("p2", "PIRT")],
    new Set(),
  );
  expect(g.todo.map((o) => o.obligation_id)).toEqual(["o2", "o1", "p1", "p2", "h1", "s1"]);
});
