"use client";

import { useRouter } from "next/navigation";

import { Icon } from "@/components/ui/icon";

type Props = { variant: "brand" } | { variant: "back"; title: string; onBack?: () => void };

export function TopBar(props: Props) {
  const router = useRouter();
  if (props.variant === "brand") {
    return (
      <header className="flex min-h-14 items-center lg:hidden">
        <span className="text-h3 text-text-brand">Legalyst</span>
      </header>
    );
  }
  return (
    <header className="flex min-h-14 items-center gap-sm">
      <button
        type="button"
        aria-label="Kembali"
        onClick={props.onBack ?? (() => router.back())}
        className="-ml-md flex size-11 items-center justify-center rounded-pill text-text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent"
      >
        <Icon name="arrow_back" />
      </button>
      <h1 className="text-subtitle-1 text-text-brand">{props.title}</h1>
    </header>
  );
}
