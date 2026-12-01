import type { Metadata } from "next";

import { BusinessProfiler } from "@/components/business-profiler";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { Screen } from "@/components/screen";
import { TopBar } from "@/components/top-bar";

export const metadata: Metadata = {
  title: "Profil Usaha & Rekomendasi KBLI | Legalyst",
};

export default function OnboardingPage() {
  return (
    <Screen className="lg:max-w-[1128px]">
      <TopBar variant="back" title="Profil usaha" />
      <BusinessProfiler />
      <DisclaimerBanner />
    </Screen>
  );
}
