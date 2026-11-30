import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const TONES = {
  neutral: "bg-bg-sunken text-text-primary",
  accent: "bg-bg-accent text-text-on-accent",
  brand: "bg-bg-brand text-text-on-brand",
  success: "bg-bg-success text-text-on-success",
  caution: "bg-bg-caution text-text-on-caution",
  danger: "bg-bg-danger text-text-on-danger",
};

export function Chip({
  tone,
  icon,
  children,
  className,
}: {
  tone: keyof typeof TONES;
  icon?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-xs rounded-pill px-md py-xs text-label uppercase",
        TONES[tone],
        className,
      )}
    >
      {icon && <Icon name={icon} className="shrink-0 text-[16px]" />}
      {children}
    </span>
  );
}
