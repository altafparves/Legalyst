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

test("hasDocument by track", () => {
  expect(["OSS", "PIRT", "HALAL", "SPT"].map((t) => hasDocument(ob("x", t as Obligation["track"])))).toEqual([true, true, true, false]);
});

test("OSS first, original order kept within a track", () => {
  const g = groupObligations([ob("h1", "HALAL"), ob("s1", "SPT"), ob("o2", "OSS"), ob("o1", "OSS")], new Set());
  expect(g.todo.map((o) => o.obligation_id)).toEqual(["o2", "o1", "h1", "s1"]);
});

test("no document for exemption rows", () => {
  const exempt = { ...ob("p8", "PIRT"), requirement_text: "Pengecualian SPP-IRT: pangan siap saji" } as Obligation;
  expect(hasDocument(exempt)).toBe(false);
});
