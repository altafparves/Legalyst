"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/", label: "Beranda", icon: "home", mobile: true },
  { href: "/dashboard", label: "Checklist", icon: "checklist", mobile: true },
  { href: "/documents", label: "Dokumen", icon: "description", mobile: true },
  { href: "/tanya", label: "Tanya aturan", icon: "forum", mobile: false },
  { href: "/profil", label: "Profil", icon: "person", mobile: true },
];

/** Bottom nav below 1024px, left sidebar from 1024px up. One landmark, one set of links. */
export function AppNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const { profile } = useBusinessProfile();
  return (
    <nav
      aria-label="Menu utama"
      className={cn(
        "fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[430px] border-t border-border-subtle bg-bg-surface pb-[env(safe-area-inset-bottom)] sm:border-x",
        "lg:inset-y-0 lg:right-auto lg:left-0 lg:mx-0 lg:flex lg:w-[264px] lg:max-w-none lg:flex-col lg:gap-2xl lg:border-0 lg:bg-bg-inverse lg:p-xl lg:pb-xl",
        className,
      )}
    >
      <span className="hidden text-h3 text-text-on-inverse lg:block">Legalyst</span>
      <ul className="flex h-16 items-stretch lg:h-auto lg:flex-col lg:gap-xs">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.href} className={cn("flex-1 lg:flex-none", !tab.mobile && "hidden lg:block")}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-2xs text-label focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-accent",
                  "lg:min-h-12 lg:flex-row lg:justify-start lg:gap-md lg:rounded-md lg:px-lg lg:py-md lg:text-body-1",
                  active
                    ? "text-text-brand lg:bg-bg-accent lg:text-text-on-accent"
                    : "text-text-secondary lg:text-text-on-inverse lg:hover:bg-bg-brand",
                )}
              >
                <Icon name={tab.icon} className="text-[24px]" filled={active} />
                <span className={active ? "font-semibold" : undefined}>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {profile && (
        <div className="mt-auto hidden space-y-2xs rounded-md bg-bg-brand p-lg text-text-on-inverse lg:block">
          <p className="text-label uppercase text-bg-accent">Usaha Anda</p>
          <p className="truncate text-body-2-semibold">{profile.businessName || "Usaha Anda"}</p>
          <p className="truncate text-body-2">KBLI {profile.kbli.code}</p>
        </div>
      )}
    </nav>
  );
}
