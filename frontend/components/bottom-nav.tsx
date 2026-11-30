"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/", label: "Beranda", icon: "home" },
  { href: "/dashboard", label: "Checklist", icon: "checklist" },
  { href: "/documents", label: "Dokumen", icon: "description" },
  { href: "/profil", label: "Profil", icon: "person" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[430px] sm:border-x border-t border-border-subtle bg-bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex h-16 items-stretch">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-2xs text-label focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-accent",
                  active ? "text-text-brand" : "text-text-secondary",
                )}
              >
                <Icon name={tab.icon} className="text-[24px]" filled={active} />
                <span className={active ? "font-semibold" : undefined}>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
