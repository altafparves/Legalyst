import { Suspense } from "react";

import { RedirectIfAuthed } from "@/components/auth-guard";
import { Icon } from "@/components/ui/icon";
import { Screen } from "@/components/screen";

const FEATURES = [
  { icon: "checklist", text: "Checklist kewajiban yang disusun otomatis" },
  { icon: "gavel", text: "Dasar hukum yang jelas di setiap kewajiban" },
  { icon: "description", text: "Dokumen kepatuhan siap diunduh" },
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="min-h-screen bg-bg-page lg:flex">
      <aside
        data-testid="auth-brand"
        className="hidden w-[640px] shrink-0 flex-col justify-between bg-bg-inverse p-4xl text-text-on-inverse lg:flex"
      >
        <span className="text-h3">Legalyst</span>
        <div className="space-y-2xl">
          <p className="font-heading text-[60px] font-bold leading-[64px] tracking-tight">Urus izin usaha, tanpa pusing.</p>
          <ul className="space-y-lg">
            {FEATURES.map((f) => (
              <li key={f.icon} className="flex items-center gap-md text-subtitle-2">
                <span className="flex size-10 items-center justify-center rounded-md bg-bg-accent text-text-on-accent">
                  <Icon name={f.icon} className="text-[24px]" />
                </span>
                {f.text}
              </li>
            ))}
          </ul>
        </div>
        <span className="text-body-2 text-bg-accent">Informasi ini panduan umum, bukan nasihat hukum.</span>
      </aside>
      <div className="flex-1 lg:flex lg:items-center lg:justify-center">
        <Screen bottomNav={false} className="lg:max-w-[520px] lg:px-xl">
          <Suspense fallback={null}>
            <RedirectIfAuthed>{children}</RedirectIfAuthed>
          </Suspense>
        </Screen>
      </div>
    </main>
  );
}
