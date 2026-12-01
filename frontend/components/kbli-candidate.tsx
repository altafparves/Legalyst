import { Chip } from "@/components/ui/chip";
import { RISK_LABEL, type KbliCandidate } from "@/lib/profiler";
import { cn } from "@/lib/utils";

export function matchLabel(confidence: number): "tinggi" | "sedang" | "rendah" {
  return confidence >= 0.75 ? "tinggi" : confidence >= 0.5 ? "sedang" : "rendah";
}

export function KbliCandidateRow({
  candidate,
  selected,
  onSelect,
}: {
  candidate: KbliCandidate;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full flex-col items-start gap-sm rounded-md p-lg text-left lg:h-full lg:rounded-lg lg:border lg:border-border-subtle lg:p-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent",
        selected ? "bg-bg-inverse text-text-on-inverse" : "bg-bg-surface text-text-primary",
      )}
    >
      <span className="text-label uppercase">KBLI {candidate.code}</span>
      <span className="text-subtitle-1">{candidate.title}</span>
      <span className="text-body-2">Kecocokan {matchLabel(candidate.confidence)}</span>
      <span className="text-body-2">{RISK_LABEL[candidate.risk]} · Skala mikro</span>
      {selected ? (
        <Chip tone="accent" icon="check">Dipilih</Chip>
      ) : (
        <span className="inline-flex min-h-11 items-center rounded-md border border-border-strong px-lg text-body-1-semibold text-text-brand">
          Pilih usaha ini
        </span>
      )}
    </button>
  );
}
