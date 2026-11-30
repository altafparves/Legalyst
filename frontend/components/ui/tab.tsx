import { cn } from "@/lib/utils";

export function Tab({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "min-h-11 shrink-0 rounded-pill border px-lg text-body-2-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent",
        selected
          ? "border-bg-inverse bg-bg-inverse text-text-on-inverse"
          : "border-border-default bg-transparent text-text-brand hover:bg-bg-sunken",
      )}
    >
      {children}
    </button>
  );
}
