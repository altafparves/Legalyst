"use client";

import { useState } from "react";
import Link from "next/link";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { ChecklistError, ChecklistLoading } from "@/components/checklist-status";
import { ChecklistItem } from "@/components/checklist-item";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { LegalSheet } from "@/components/legal-sheet";
import { Screen } from "@/components/screen";
import { TopBar } from "@/components/top-bar";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Tab } from "@/components/ui/tab";
import { kbliLine } from "@/lib/business-profile";
import { TRACK_TAG, groupObligations } from "@/lib/checklist-groups";
import { isKbliInCorpus, type Obligation, type ObligationTrack } from "@/lib/compliance";
import { useChecklist } from "@/lib/use-checklist";

const TABS: { label: string; track?: ObligationTrack }[] = [
  { label: "Semua" },
  ...(["OSS", "PIRT", "HALAL", "SPT"] as const).map((t) => ({ label: TRACK_TAG[t], track: t })),
];

export function ComplianceChecklist() {
  const { profile, ready } = useBusinessProfile();
  const { status, obligations, errorMessage, done, toggle, retry } = useChecklist(
    profile?.kbli.code,
    profile?.description,
  );
  const [track, setTrack] = useState<ObligationTrack | undefined>();
  const [legal, setLegal] = useState<Obligation | null>(null);

  if (!ready) return <Screen><TopBar variant="brand" /></Screen>;

  if (!profile) {
    return (
      <Screen>
        <TopBar variant="brand" />
        <div className="space-y-md">
          <h1 className="text-h2">Checklist masih kosong</h1>
          <p className="text-body-1 text-text-secondary">
            Ceritakan usaha Anda dan pilih kode jenis usaha (KBLI) dulu, lalu checklist kewajiban akan disusun otomatis.
          </p>
          <Link href="/onboarding" className={buttonVariants({ className: "w-full" })}>
            Cari jenis usaha
          </Link>
        </div>
      </Screen>
    );
  }

  const doneCount = obligations.filter((o) => done.has(o.obligation_id)).length;
  const groups = groupObligations(obligations, done, track);
  const sections = [
    { title: "Perlu dikerjakan", items: groups.todo },
    { title: "Perlu dicek sendiri", items: groups.verify },
    { title: "Selesai", items: groups.finished },
  ];

  return (
    <Screen>
      <TopBar variant="brand" />
      <div className="space-y-sm">
        <h1 className="text-h2">Checklist kewajiban usaha</h1>
        <p className="text-body-2 text-text-secondary">{kbliLine(profile)}</p>
        {status === "done" && (
          <p className="text-body-1-semibold">
            {doneCount} dari {obligations.length} kewajiban selesai
          </p>
        )}
      </div>

      <div className="-mx-lg flex gap-sm overflow-x-auto px-lg pr-3xl [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-40px),transparent)] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-wrap lg:px-0 lg:[mask-image:none]" role="group" aria-label="Filter jenis kewajiban">
        {TABS.filter((t) => !t.track || obligations.some((o) => o.track === t.track)).map((t) => (
          <Tab key={t.label} selected={track === t.track} onClick={() => setTrack(t.track)}>
            {t.label}
          </Tab>
        ))}
      </div>

      {!isKbliInCorpus(profile.kbli.code) && (
        <p className="flex items-start gap-sm rounded-md bg-bg-sunken p-lg text-body-2">
          <Icon name="info" />
          <span>
            KBLI {profile.kbli.code} belum ada di data kewajiban kami, jadi yang tampil hanya kewajiban umum untuk usaha
            mikro. Kewajiban khusus bidang usaha Anda perlu dicek sendiri di Sistem OSS.
          </span>
        </p>
      )}

      {status === "loading" && <ChecklistLoading />}
      {status === "error" && <ChecklistError message={errorMessage} onRetry={retry} />}

      {status === "done" &&
        sections.map(
          (s) =>
            s.items.length > 0 && (
              <section key={s.title}>
                <h2 className="text-h3">
                  {s.title} ({s.items.length})
                </h2>
                <div
                  aria-hidden="true"
                  className="mt-md hidden grid-cols-[minmax(0,1fr)_250px_150px_270px] gap-xl px-xl text-label uppercase text-text-secondary lg:grid"
                >
                  <span>Kewajiban</span>
                  <span>Dasar hukum</span>
                  <span>Status</span>
                  <span className="text-right">Aksi</span>
                </div>
                <ul className="mt-md space-y-md lg:mt-sm lg:space-y-sm">
                  {s.items.map((o) => (
                    <ChecklistItem
                      key={o.obligation_id}
                      obligation={o}
                      done={done.has(o.obligation_id)}
                      onToggle={() => toggle(o.obligation_id)}
                      onOpenLegal={setLegal}
                    />
                  ))}
                </ul>
              </section>
            ),
        )}

      {status === "done" && obligations.length === 0 && (
        <p className="text-body-1 text-text-secondary">
          Belum ada kewajiban yang cocok untuk KBLI {profile.kbli.code}. Coba pilih kode lain atau cek langsung di Sistem OSS.
        </p>
      )}

      {status === "done" && (
        <Link href="/documents" className={buttonVariants({ className: "w-full lg:w-fit lg:px-2xl" })}>
          Generate Dokumen Kepatuhan Saya
        </Link>
      )}
      <DisclaimerBanner />
      <LegalSheet obligation={legal} onClose={() => setLegal(null)} />
    </Screen>
  );
}
