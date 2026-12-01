import { describe, expect, it } from "vitest";

import { formatAnswer, groupCitations } from "./chat-format";

describe("formatAnswer", () => {
  it("turns dash lists into list items and strips markdown symbols", () => {
    expect(formatAnswer("Izin:\n- **NIB** dulu\n- Halal\n\nCatatan")).toEqual([
      { type: "p", text: "Izin:" },
      { type: "ul", items: ["NIB dulu", "Halal"] },
      { type: "p", text: "Catatan" },
    ]);
  });
  it("handles star bullets and numbered lists", () => {
    expect(formatAnswer("* A\n* B")).toEqual([{ type: "ul", items: ["A", "B"] }]);
    expect(formatAnswer("1. A\n2. B")).toEqual([{ type: "ul", items: ["A", "B"] }]);
  });
  it("strips headings, backticks and underscores emphasis", () => {
    expect(formatAnswer("## Judul\n`kode` dan __tebal__")).toEqual([
      { type: "p", text: "Judul" },
      { type: "p", text: "kode dan tebal" },
    ]);
  });
  it("returns nothing for empty text", () => expect(formatAnswer("  \n ")).toEqual([]));
});

describe("groupCitations", () => {
  it("merges citations that share a URL and keeps every article", () => {
    const out = groupCitations([
      { obligation_id: "A", source_article: "UU 33/2014", source_url: "https://x" },
      { obligation_id: "B", source_article: "PP 42/2024", source_url: "https://x" },
      { obligation_id: "C", source_article: "PP 28/2025", source_url: "https://y" },
      { obligation_id: "D", source_article: "UU 33/2014", source_url: "https://x" },
    ]);
    expect(out).toEqual([
      { url: "https://x", articles: ["UU 33/2014", "PP 42/2024"] },
      { url: "https://y", articles: ["PP 28/2025"] },
    ]);
  });
  it("keeps citations that have no URL instead of dropping them", () => {
    expect(
      groupCitations([
        { obligation_id: "A", source_article: "PP 28/2025", source_url: "" },
        { obligation_id: "B", source_article: "UU 33/2014", source_url: "" },
      ]),
    ).toEqual([{ url: "", articles: ["PP 28/2025", "UU 33/2014"] }]);
  });
});

it("a year at line start is a paragraph, not a list item", () => {
  expect(formatAnswer("2025. Tahun berlakunya aturan")).toEqual([{ type: "p", text: "2025. Tahun berlakunya aturan" }]);
});

it("single-asterisk italics are unwrapped and empty bullets are dropped", () => {
  expect(formatAnswer("Ini *penting* sekali\n- \n- Halal")).toEqual([
    { type: "p", text: "Ini penting sekali" },
    { type: "ul", items: ["Halal"] },
  ]);
});
