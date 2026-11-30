import { Chip } from "@/components/ui/chip";

export function CitationBadge({ citation, onClick }: { citation: string; onClick?: () => void }) {
  const chip = <Chip tone="accent" icon="gavel" className="items-start rounded-xl text-left normal-case">{citation}</Chip>;
  if (!onClick) return chip;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Dasar hukum: ${citation}`}
      className="flex min-h-11 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent"
    >
      {chip}
    </button>
  );
}
