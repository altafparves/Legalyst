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
