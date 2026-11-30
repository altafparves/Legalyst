import { Icon } from "@/components/ui/icon";
import { Label } from "@/components/ui/label";

export function Field({
  label,
  htmlFor,
  helper,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  helper?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-sm">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p role="alert" className="flex items-start gap-xs text-body-2 text-text-danger">
          <Icon name="error" className="text-[18px]" />
          <span>{error}</span>
        </p>
      ) : (
        helper && <p className="text-body-2 text-text-secondary">{helper}</p>
      )}
    </div>
  );
}
