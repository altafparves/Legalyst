import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Custom `@utility text-*` classes in globals.css set the whole `font` shorthand, so they form
// their own group; without this tailwind-merge reads e.g. `text-label` as a text colour.
const twMerge = extendTailwindMerge<"typography">({
  extend: {
    classGroups: {
      rounded: [{ rounded: ["pill"] }],
      typography: [
        {
          text: [
            "h1",
            "h2",
            "h3",
            "subtitle-1",
            "subtitle-2",
            "body-1",
            "body-1-semibold",
            "body-2",
            "body-2-semibold",
            "label",
          ],
        },
      ],
    },
    conflictingClassGroups: { typography: ["font-size", "font-weight", "leading"] },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
