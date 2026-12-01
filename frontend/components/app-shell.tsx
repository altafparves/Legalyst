"use client";

import { usePathname } from "next/navigation";

import { AppNav } from "@/components/app-nav";
import { cn } from "@/lib/utils";

/** Onboarding is a focused flow: no sidebar on desktop (mobile keeps the bottom nav). */
export function AppShell({ children }: { children: React.ReactNode }) {
  const desktopNav = usePathname() !== "/onboarding";
  return (
    <div className="flex min-h-screen flex-col bg-bg-page">
      <main className={cn("flex-1", desktopNav && "lg:pl-[264px]")}>{children}</main>
      <AppNav className={desktopNav ? undefined : "lg:hidden"} />
    </div>
  );
}
