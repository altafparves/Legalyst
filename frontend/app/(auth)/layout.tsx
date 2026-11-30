import { Suspense } from "react";

import { RedirectIfAuthed } from "@/components/auth-guard";
import { Screen } from "@/components/screen";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="min-h-screen bg-bg-page">
      <Screen bottomNav={false}>
        <Suspense fallback={null}>
          <RedirectIfAuthed>{children}</RedirectIfAuthed>
        </Suspense>
      </Screen>
    </main>
  );
}
