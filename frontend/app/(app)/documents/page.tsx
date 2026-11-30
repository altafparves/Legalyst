import type { Metadata } from "next";

import { DocumentsView } from "@/components/documents-view";

export const metadata: Metadata = {
  title: "Buat Dokumen | Legalyst",
};

/** Screen: Buat dokumen (Figma 11, 12, 13). Logic in components/documents-view.tsx, data in lib/documents.ts. */
export default function DocumentsPage() {
  return <DocumentsView />;
}
