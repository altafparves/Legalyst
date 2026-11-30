import { describe, expect, it } from "vitest";

import { cn } from "@/lib/utils";

describe("cn", () => {
  it("drops falsy values and joins class names", () => {
    expect(cn("a", false && "b", "c")).toBe("a c");
  });
});
