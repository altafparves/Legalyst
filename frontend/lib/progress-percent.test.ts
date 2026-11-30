import { describe, expect, it } from "vitest";

import { progressPercent } from "./progress-percent";

describe("progressPercent", () => {
  it("rounds to a whole percent", () => expect(progressPercent(5, 21)).toBe(24));
  it("is 0 when there is nothing to do", () => expect(progressPercent(0, 0)).toBe(0));
  it("clamps to 100", () => expect(progressPercent(3, 2)).toBe(100));
});
