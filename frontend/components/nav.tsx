"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { clearToken, useAuthToken } from "@/lib/token";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Beranda" },
  { href: "/onboarding", label: "1. Profil Usaha" },
  { href: "/dashboard", label: "2. Checklist Kepatuhan" },
  { href: "/documents", label: "3. Draft Dokumen" },
];

export function Nav() {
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
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-(--container-5xl) items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex min-h-12 items-center gap-2 text-lg font-bold tracking-tight text-foreground">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-black">
            ⚖️
          </span>
          <span>Legalyst</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {links.map((link) => {
            const isActive =
              link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center rounded-md px-3 text-xs font-semibold transition-colors lg:min-h-8",
                  isActive
                    ? "bg-secondary text-secondary-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {hydrated && token ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="h-12 gap-1.5 px-4 lg:h-8 lg:px-3"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden />
              <span>Keluar</span>
            </Button>
          ) : (
            <>
              <Link
                href="/login"
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "h-12 px-4 lg:h-8 lg:px-3",
                })}
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className={buttonVariants({ size: "sm", className: "h-12 px-4 lg:h-8 lg:px-3" })}
              >
                Daftar
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
