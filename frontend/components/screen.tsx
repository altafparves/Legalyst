import { cn } from "@/lib/utils";

/** The 390 mobile column. Bottom padding clears the docked nav (64px + safe area). */
export function Screen({ children, bottomNav = true }: { children: React.ReactNode; bottomNav?: boolean }) {
  return (
    <div className={cn("mx-auto flex w-full max-w-[430px] flex-col gap-xl px-lg pt-xl", bottomNav ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-xl")}>
      {children}
    </div>
  );
}
