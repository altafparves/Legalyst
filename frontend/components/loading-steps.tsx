import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

/** Rows before `active` are Selesai, `active` is Berjalan, the rest Menunggu. */
export function LoadingSteps({ steps, active }: { steps: string[]; active: number }) {
  return (
    <ol aria-live="polite" className="divide-y divide-border-subtle">
      {steps.map((label, i) => {
        const state = i < active ? "Selesai" : i === active ? "Berjalan" : "Menunggu";
        return (
          <li key={label} className="flex items-center gap-md py-md">
            <Icon
              name={i < active ? "check_circle" : i === active ? "progress_activity" : "radio_button_unchecked"}
              className={cn(
                i < active && "text-text-success",
                i === active && "animate-spin text-text-brand",
                i > active && "text-text-secondary",
              )}
            />
            <span className={cn("flex-1 text-body-1", i > active && "text-text-secondary")}>{label}</span>
            <span className="text-label uppercase text-text-secondary">{state}</span>
          </li>
        );
      })}
    </ol>
  );
}
