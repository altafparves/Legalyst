import * as React from "react";

import { cn } from "@/lib/utils";

const control =
  "w-full rounded-md border border-border-default bg-bg-surface px-lg text-body-1 text-text-primary placeholder:text-text-secondary focus-visible:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-border-strong aria-invalid:border-2 aria-invalid:border-bg-danger";

function Input({
  className,
  type,
  trailing,
  ...props
}: React.ComponentProps<"input"> & { trailing?: React.ReactNode }) {
  const input = (
    <input
      type={type}
      data-slot="input"
      className={cn(control, "min-h-12", trailing && "pr-4xl", className)}
      {...props}
    />
  );
  if (!trailing) return input;
  return (
    <div className="relative">
      {input}
      <div className="absolute inset-y-0 right-lg flex items-center">{trailing}</div>
    </div>
  );
}

export { Input, control };
