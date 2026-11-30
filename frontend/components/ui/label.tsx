import * as React from "react";

import { cn } from "@/lib/utils";

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn("text-body-2-semibold text-text-primary", className)}
      {...props}
    />
  );
}

export { Label };
