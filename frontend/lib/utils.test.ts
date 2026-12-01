import { expect, test } from "vitest";
import { cn } from "@/lib/utils";

test("cn joins truthy classes", () => {
  expect(cn("a", false && "b", "c")).toBe("a c");
});

test("cn knows the design-system typography and pill radius classes", () => {
  // text-label is a typography utility, not a colour: a colour class must not remove it
  expect(cn("text-label", "text-text-secondary")).toBe("text-label text-text-secondary");
  // a later typography class replaces an earlier one
  expect(cn("text-label", "text-body-2")).toBe("text-body-2");
  // a later radius replaces rounded-pill
  expect(cn("rounded-pill px-md", "rounded-xl")).toBe("px-md rounded-xl");
});
