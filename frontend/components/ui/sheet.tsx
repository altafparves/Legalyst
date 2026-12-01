"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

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
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-bg-inverse-deep/60 open:flex lg:m-auto lg:w-[560px] lg:max-w-[560px]"
    >
      <div className="relative mx-auto w-full max-w-[430px] space-y-lg rounded-t-xl bg-bg-surface p-xl pt-lg text-text-primary shadow-sheet lg:rounded-xl lg:pt-xl">
        <div data-slot="sheet-handle" aria-hidden="true" className="mx-auto h-1 w-10 rounded-pill bg-border-subtle lg:hidden" />
        <button
          type="button"
          aria-label="Tutup"
          onClick={onClose}
          className="absolute right-md top-md flex size-11 items-center justify-center rounded-pill text-text-brand hover:bg-bg-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent"
        >
          <Icon name="close" />
        </button>
        {children}
        <Button type="button" variant="link" className="w-full" onClick={onClose}>
          Tutup
        </Button>
      </div>
    </dialog>
  );
}
