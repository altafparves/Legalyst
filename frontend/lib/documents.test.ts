import { describe, expect, it } from "vitest";

import { DOCUMENTS, mergeStatuses, onlyReturned, type DocumentStatusItem } from "@/lib/documents";

describe("mergeStatuses", () => {
  it("keeps the template order and overwrites status by id", () => {
    const list: DocumentStatusItem[] = [
      { id: "surat_ikrar_halal", status: "failed" },
      { id: "surat_pernyataan_mandiri_oss", status: "ready" },
    ];
    const merged = mergeStatuses(DOCUMENTS, list);
    expect(merged.map((d) => d.id)).toEqual(DOCUMENTS.map((d) => d.id));
    expect(merged.map((d) => d.status)).toEqual(["ready", undefined, "failed"]);
  });

  it("ignores ids that are not in the list", () => {
    const list = [{ id: "dokumen_lain", status: "ready" }] as unknown as DocumentStatusItem[];
    expect(mergeStatuses(DOCUMENTS, list)).toEqual(DOCUMENTS);
  });
});

describe("onlyReturned", () => {
  it("hides documents the backend did not return for this KBLI", () => {
    const list: DocumentStatusItem[] = [
      { id: "surat_pernyataan_mandiri_oss", status: "ready" },
      { id: "surat_ikrar_halal", status: "ready" },
    ];
    expect(onlyReturned(DOCUMENTS, list).map((d) => d.id)).toEqual([
      "surat_pernyataan_mandiri_oss",
      "surat_ikrar_halal",
    ]);
  });
});
