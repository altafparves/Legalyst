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
      className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[430px] px-lg pb-[max(env(safe-area-inset-bottom),16px)]"
    >
      <ul className="flex items-center justify-around rounded-pill bg-bg-inverse p-xs">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center rounded-pill text-label focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent",
                  active ? "bg-bg-accent text-text-on-accent" : "text-text-on-inverse",
                )}
              >
                <Icon name={tab.icon} className="text-[22px]" filled={active} />
                <span>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
