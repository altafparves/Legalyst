import { cn } from "@/lib/utils";

/** The 390 mobile column. Bottom padding clears the docked nav (64px + safe area). */
export function Screen({ children, bottomNav = true, className }: { children: React.ReactNode; bottomNav?: boolean; className?: string }) {
  return (
    <div className={cn("mx-auto flex w-full max-w-[430px] flex-col gap-xl px-lg pt-xl lg:max-w-[1176px] lg:gap-2xl lg:px-4xl lg:pt-3xl lg:pb-4xl", bottomNav ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-xl", className)}>
      {children}
    </div>
  );
}
