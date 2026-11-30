"use client";

import { useEffect, useState } from "react";

import { LoadingSteps } from "@/components/loading-steps";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

const STEPS = [
  "Membaca profil usaha dan kode KBLI",
  "Mencocokkan aturan OSS-RBA sesuai tingkat risiko",
  "Menyusun checklist beserta sitasi regulasi",
];

export function ChecklistLoading() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setActive((s) => Math.min(s + 1, STEPS.length - 1)), 600);
    return () => clearInterval(t);
  }, []);
  return (
    <section aria-busy="true" className="space-y-md">
      <h2 className="text-subtitle-1">Menyusun checklist untuk usaha Anda</h2>
      <LoadingSteps steps={STEPS} active={active} />
      <p className="text-body-2 text-text-secondary">Biasanya selesai kurang dari 10 detik.</p>
    </section>
  );
}

export function ChecklistError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-md rounded-md bg-bg-sunken p-lg">
      <p className="flex items-start gap-sm text-body-2">
        <Icon name="error" className="text-text-danger" />
        <span>{message || "Checklist gagal disusun. Periksa koneksi lalu coba lagi."}</span>
      </p>
      <Button type="button" variant="outline" onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  );
}
