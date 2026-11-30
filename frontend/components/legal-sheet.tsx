import { CitationBadge } from "@/components/citation-badge";
import { Sheet } from "@/components/ui/sheet";
import { buttonVariants } from "@/components/ui/button";
import type { Obligation } from "@/lib/compliance";

export function LegalSheet({ obligation, onClose }: { obligation: Obligation | null; onClose: () => void }) {
  return (
    <Sheet open={obligation !== null} onClose={onClose} title="Dasar hukum">
      {obligation && (
        <div className="space-y-lg">
          <p className="text-label uppercase text-text-secondary">Dasar hukum</p>
          <h2 className="text-h3">{obligation.title}</h2>
          <div className="space-y-sm">
            <p className="text-label uppercase text-text-secondary">Kutipan · Contoh</p>
            <p className="text-body-1">{obligation.requirement_text}</p>
          </div>
          <CitationBadge citation={obligation.citation} />
          {obligation.source_url && (
            <a
              href={obligation.source_url}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "outline", className: "w-full" })}
            >
              Buka sumber resmi<span className="sr-only"> (tab baru)</span>
            </a>
          )}
        </div>
      )}
    </Sheet>
  );
}
