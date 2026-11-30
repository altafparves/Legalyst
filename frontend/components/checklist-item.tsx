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
      <li className="flex items-center gap-md rounded-lg border border-border-subtle bg-bg-surface px-lg py-md">
        <Icon name="check_circle" filled className="text-text-success" />
        <span className="min-w-0 flex-1 text-body-2 text-text-secondary line-through">{o.title}</span>
        <Button type="button" variant="link" size="sm" onClick={onToggle} aria-label={`Batalkan selesai: ${o.title}`}>
          Batalkan
        </Button>
      </li>
    );
  }
  return (
    <li className="space-y-md rounded-lg border border-border-subtle bg-bg-surface p-lg">
      <Chip tone="neutral">{TRACK_TAG[o.track]}</Chip>
      <h3 className="break-words text-subtitle-1">{o.title}</h3>
      <p className="break-words text-body-2 text-text-secondary">{o.requirement_text}</p>
      {o.needs_manual_verification && o.notes && <p className="text-body-2">{o.notes}</p>}
      <CitationBadge citation={o.citation} onClick={() => onOpenLegal(o)} />
      <div className="flex flex-wrap gap-sm">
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
