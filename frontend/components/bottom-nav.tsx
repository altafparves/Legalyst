"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Store, CheckSquare, FileText, LogOut } from "lucide-react";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { clearToken, useAuthToken } from "@/lib/token";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/onboarding", label: "Profil", icon: Store },
  { href: "/dashboard", label: "Checklist", icon: CheckSquare },
  { href: "/documents", label: "Dokumen", icon: FileText },
];

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { token, hydrated } = useAuthToken();
  const { setProfile } = useBusinessProfile();

  function handleLogout() {
    clearToken();
    setProfile(null);
    router.push("/login");
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 backdrop-blur-md md:hidden">
      <div className="flex h-16 items-center justify-around px-2">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href;
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-12 flex-1 flex-col items-center justify-center py-1 text-xs font-medium transition-colors",
                isActive
                  ? "text-primary font-bold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon aria-hidden className={cn("h-5 w-5 mb-1", isActive ? "stroke-[2.5]" : "stroke-[1.75]")} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        {hydrated && token && (
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-12 flex-1 flex-col items-center justify-center py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-destructive"
          >
            <LogOut className="mb-1 h-5 w-5 stroke-[1.75]" aria-hidden />
            <span>Keluar</span>
          </button>
        )}
      </div>
    </nav>
  );
}

