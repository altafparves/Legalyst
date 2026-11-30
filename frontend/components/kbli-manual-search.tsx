"use client";

import { useEffect, useState } from "react";

import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { RISK_LABEL, searchKbli, type KbliCandidate } from "@/lib/profiler";

const DEBOUNCE_MS = 250;

/** Manual KBLI 2025 search by code or keyword (FR 3). */
export function KbliManualSearch({ onSelect }: { onSelect: (candidate: KbliCandidate) => void }) {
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
      } catch {
        if (!cancelled) {
          setResults([]);
          setError("Gagal mencari kode KBLI. Coba lagi.");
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
    <div className="space-y-lg">
      <Field label="Cari jenis usaha" htmlFor="kbli-search" helper="Ketik nomor (mis. 10794) atau kata kunci (mis. kopi).">
        <Input
          id="kbli-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          trailing={<Icon name="search" className="text-text-secondary" />}
        />
      </Field>

      <p aria-live="polite" className="text-body-2 text-text-secondary">
        {loading
          ? "Mencari..."
          : error
            ? error
            : results.length === 0
              ? "Tidak ada kode KBLI yang cocok. Coba kata kunci lain."
              : `${results.length} hasil`}
      </p>

      {results.length > 0 && (
        <ul aria-label="Hasil pencarian KBLI" className="divide-y divide-border-subtle">
          {results.map((c) => (
            <li key={c.code}>
              <button
                type="button"
                onClick={() => onSelect(c)}
                className="flex min-h-12 w-full flex-col items-start gap-2xs py-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent"
              >
                <span className="text-label uppercase text-text-secondary">KBLI {c.code}</span>
                <span className="text-body-1-semibold text-text-brand">{c.title}</span>
                <span className="text-body-2 text-text-secondary">{RISK_LABEL[c.risk]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
