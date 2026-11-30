import * as React from "react";

import { control } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function Textarea({
  className,
  hint,
  ...props
}: React.ComponentProps<"textarea"> & { hint?: string }) {
  return (
    <div className="space-y-xs">
      <textarea
        data-slot="textarea"
        className={cn(control, "min-h-30 py-md", className)}
        {...props}
      />
      {hint && <p className="text-right text-body-2 text-text-secondary">{hint}</p>}
    </div>
  );
}
