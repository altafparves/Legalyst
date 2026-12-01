import type { Metadata } from "next";

import { ChatAsk } from "@/components/chat-ask";
import { Screen } from "@/components/screen";
import { TopBar } from "@/components/top-bar";

export const metadata: Metadata = { title: "Tanya aturan | Legalyst" };

export default function TanyaPage() {
  return (
    <Screen>
      <div className="lg:hidden">
        <TopBar variant="back" title="Tanya aturan" />
      </div>
      <h1 className="hidden text-h1 lg:block">Tanya aturan</h1>
      <ChatAsk />
    </Screen>
  );
}
