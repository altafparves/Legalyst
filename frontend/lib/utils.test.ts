import { expect, test } from "vitest";
import { cn } from "@/lib/utils";

test("cn joins truthy classes", () => {
  expect(cn("a", false && "b", "c")).toBe("a c");
});
