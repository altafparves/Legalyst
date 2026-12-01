import Link from "next/link";

import { CitationBadge } from "@/components/citation-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { TRACK_TAG, hasDocument } from "@/lib/checklist-groups";
import type { Obligation } from "@/lib/compliance";

export function ChecklistItem({
  obligation: o,
  done,
  onToggle,
  onOpenLegal,
}: {
  obligation: Obligation;
  done: boolean;
  onToggle: () => void;
  onOpenLegal: (o: Obligation) => void;
}) {
  if (done) {
    return (
      <li className="flex items-center gap-md rounded-lg border border-border-subtle bg-bg-surface px-lg py-md lg:rounded-md lg:px-xl lg:py-lg">
        <Icon name="check_circle" filled className="text-text-success" />
        <span className="min-w-0 flex-1 text-body-2 text-text-secondary line-through">{o.title}</span>
        <Button type="button" variant="link" size="sm" onClick={onToggle} aria-label={`Batalkan selesai: ${o.title}`}>
          Batalkan
        </Button>
      </li>
    );
  }
  return (
    <li className="space-y-md rounded-lg border border-border-subtle bg-bg-surface p-lg lg:grid lg:grid-cols-[minmax(0,1fr)_250px_150px_270px] lg:items-center lg:gap-xl lg:space-y-0 lg:rounded-md lg:px-xl">
      <div className="space-y-md lg:space-y-xs">
        <Chip tone="neutral">{TRACK_TAG[o.track]}</Chip>
        <h3 className="break-words text-subtitle-1">{o.title}</h3>
        <p className="break-words text-body-2 text-text-secondary lg:line-clamp-2">{o.requirement_text}</p>
        {o.needs_manual_verification && o.notes && <p className="text-body-2">{o.notes}</p>}
      </div>
      <div className="min-w-0">
        <CitationBadge citation={o.citation} onClick={() => onOpenLegal(o)} />
      </div>
      <div className="hidden lg:block">
        {o.needs_manual_verification ? (
          <Chip tone="neutral" icon="fact_check" className="normal-case">Perlu dicek</Chip>
        ) : (
          <Chip tone="accent" icon="pending_actions" className="normal-case">Perlu dikerjakan</Chip>
        )}
      </div>
      <div className="flex flex-wrap gap-sm lg:justify-end">
        <Button type="button" variant="outline" size="sm" onClick={onToggle} aria-label={`Tandai selesai: ${o.title}`}>
          Tandai selesai
        </Button>
        {o.needs_manual_verification && o.source_url && (
          <a
            href={o.source_url}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "link", size: "sm" })}
          >
            Cara mengeceknya<span className="sr-only"> (tab baru)</span>
          </a>
        )}
        {hasDocument(o) && (
          <Link href="/documents" className={buttonVariants({ variant: "link", size: "sm" })}>
            Buat dokumen
          </Link>
        )}
      </div>
    </li>
  );
}
