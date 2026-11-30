import { expect, test } from "vitest";
import { chatBody } from "@/lib/chat";

test("chatBody trims and adds KBLI only when present", () => {
  expect(chatBody("  Apa itu NIB?  ")).toEqual({ question: "Apa itu NIB?" });
  expect(chatBody("Apa itu NIB?", "10794")).toEqual({ question: "Apa itu NIB?", kbli_code: "10794" });
});
