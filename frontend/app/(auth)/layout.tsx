import { Suspense } from "react";

import { RedirectIfAuthed } from "@/components/auth-guard";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <Suspense fallback={null}>
        <RedirectIfAuthed>{children}</RedirectIfAuthed>
      </Suspense>
    </main>
  );
}
