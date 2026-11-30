"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // <dialog> restores focus to the opener on close by itself.
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-bg-inverse-deep/60 open:flex"
    >
      <div className="mx-auto w-full max-w-[430px] space-y-lg rounded-t-xl bg-bg-surface p-xl text-text-primary shadow-sheet">
        {children}
        <Button type="button" variant="outline" className="w-full" onClick={onClose}>
          Tutup
        </Button>
      </div>
    </dialog>
  );
}
