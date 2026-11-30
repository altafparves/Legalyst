"use client";

import { useEffect, useId, useState } from "react";
import { Loader2, Search, X } from "lucide-react";

import { RISK_LABEL, searchKbli, type KbliCandidate } from "@/lib/profiler";
import { apiErrorMessage } from "@/lib/api";

type Props = {
  onSelect: (candidate: KbliCandidate) => void;
  onClose: () => void;
};

const DEBOUNCE_MS = 250;

/** Pencarian manual KBLI 2025 berdasarkan nomor atau kata kunci (FR 3). */
export function KbliManualSearch({ onSelect, onClose }: Props) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<KbliCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const found = await searchKbli(query);
        if (!cancelled) setResults(found);
      } catch (err) {
        if (!cancelled) {
          setResults([]);
          setError(apiErrorMessage(err, "mencari kode KBLI"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold text-foreground">
          Cari KBLI manual
        </label>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pencarian KBLI"
          className="inline-flex h-12 w-12 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ketik nomor (mis. 10794) atau kata kunci (mis. kopi)"
          autoComplete="off"
          autoFocus
          className="min-h-12 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-hidden focus:ring-2 focus:ring-primary/20 sm:text-sm"
        />
      </div>

      <div aria-live="polite" className="text-xs text-muted-foreground">
        {loading ? (
          <span className="inline-flex items-center gap-1.5">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Mencari...
          </span>
        ) : error ? (
          <span role="alert" className="text-red-600">
            {error}
          </span>
        ) : results.length === 0 ? (
          "Tidak ada kode KBLI yang cocok. Coba kata kunci lain."
        ) : (
          `${results.length} hasil`
        )}
      </div>

      {results.length > 0 && (
        <ul className="max-h-72 space-y-2 overflow-y-auto" aria-label="Hasil pencarian KBLI">
          {results.map((candidate) => (
            <li key={candidate.code}>
              <button
                type="button"
                onClick={() => onSelect(candidate)}
                className="flex min-h-12 w-full flex-col items-start gap-0.5 rounded-lg border border-border bg-background p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40"
              >
                <span className="text-sm font-semibold text-foreground">
                  KBLI {candidate.code}: {candidate.title}
                </span>
                <span className="text-xs text-muted-foreground">{RISK_LABEL[candidate.risk]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
