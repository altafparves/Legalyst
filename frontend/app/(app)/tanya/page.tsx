import type { Metadata } from "next";

import { ChatAsk } from "@/components/chat-ask";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { Screen } from "@/components/screen";
import { TopBar } from "@/components/top-bar";

export const metadata: Metadata = { title: "Tanya aturan | Legalyst" };

export default function TanyaPage() {
  return (
    <Screen>
      <TopBar variant="back" title="Tanya aturan" />
      <ChatAsk />
      <DisclaimerBanner />
    </Screen>
  );
}
