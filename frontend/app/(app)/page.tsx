"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { ChecklistError, ChecklistLoading } from "@/components/checklist-status";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { Screen } from "@/components/screen";
import { TopBar } from "@/components/top-bar";
import { buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { kbliLine } from "@/lib/business-profile";
import { TRACK_TAG, groupObligations } from "@/lib/checklist-groups";
import { progressPercent } from "@/lib/progress-percent";
import { useChecklist } from "@/lib/use-checklist";

const MOCK = !process.env.NEXT_PUBLIC_API_BASE_URL;

export default function Home() {
  const router = useRouter();
  const { profile, ready } = useBusinessProfile();
  const { status, obligations, errorMessage, done, retry } = useChecklist(
    profile?.kbli.code,
    profile?.description,
  );

  useEffect(() => {
    if (ready && !profile) router.replace("/onboarding");
  }, [ready, profile, router]);

  if (!profile) return <Screen><TopBar variant="brand" /></Screen>;

  const doneCount = obligations.filter((o) => done.has(o.obligation_id)).length;
  const percent = progressPercent(doneCount, obligations.length);
  const groups = groupObligations(obligations, done);
  const next = groups.todo.slice(0, 3);
  const tiles = [
    { label: "Perlu dikerjakan", count: groups.todo.length, icon: "pending_actions", tone: "bg-bg-accent text-text-on-accent" },
    { label: "Perlu dicek", count: groups.verify.length, icon: "fact_check", tone: "bg-bg-caution text-text-on-caution" },
    { label: "Selesai", count: groups.finished.length, icon: "check_circle", tone: "bg-bg-success text-text-on-success" },
  ];

  return (
    <Screen>
      <TopBar variant="brand" />
      <section className="space-y-sm">
        <p className="truncate text-label uppercase text-text-secondary">
          {MOCK && "CONTOH · "}
          {profile.businessName || "Usaha Anda"}
        </p>
        <h1 className="text-h1">Yang perlu Anda urus</h1>
        <p className="text-body-2 text-text-secondary">{kbliLine(profile)}</p>
      </section>

      {status === "loading" && <ChecklistLoading />}
      {status === "error" && <ChecklistError message={errorMessage} onRetry={retry} />}

      {status === "done" && (
        <>
          <section className="space-y-md rounded-lg bg-bg-surface p-lg shadow-sheet lg:space-y-lg lg:bg-bg-inverse lg:p-3xl lg:text-text-on-inverse">
            <p className="text-label uppercase text-text-secondary lg:text-bg-accent">Kemajuan</p>
            <p className="hidden font-heading text-[88px] font-bold leading-none lg:block" aria-hidden="true">
              {doneCount} dari {obligations.length}
            </p>
            <p className="text-subtitle-1">
              {doneCount} dari {obligations.length} kewajiban selesai
            </p>
            <div
              role="progressbar"
              aria-label="Kemajuan kewajiban"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-valuetext={`${percent} persen kewajiban selesai`}
              className="h-2 overflow-hidden rounded-pill bg-bg-sunken lg:h-3 lg:bg-bg-inverse-deep"
            >
              <div className="h-full rounded-pill bg-bg-brand lg:bg-bg-accent" style={{ width: `${percent}%` }} />
            </div>
            <Link href="/dashboard" className={buttonVariants({ className: "w-full lg:w-fit lg:bg-bg-accent lg:px-2xl lg:text-text-on-accent lg:hover:bg-bg-accent/90" })}>
              Lihat checklist
            </Link>
          </section>
        </>
      )}

      {status === "done" && (
        <ul className="hidden gap-lg lg:grid lg:grid-cols-3" aria-label="Ringkasan status">
          {tiles.map((t) => (
            <li key={t.label} className={`flex items-center gap-lg rounded-lg p-xl ${t.tone}`}>
              <Icon name={t.icon} className="text-[40px]" />
              <div>
                <p className="font-heading text-[40px] font-bold leading-none">{t.count}</p>
                <p className="text-body-2-semibold">{t.label}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="lg:grid lg:grid-cols-[1fr_320px] lg:items-start lg:gap-xl">
      <div className="grid grid-cols-2 gap-md lg:order-last lg:grid-cols-1">
        <Link
          href="/tanya"
          className="flex min-h-24 flex-col justify-between gap-sm rounded-lg border border-border-subtle bg-bg-surface p-lg"
        >
          <Icon name="forum" className="text-text-brand" />
          <span className="text-body-2-semibold">Tanya soal aturan</span>
        </Link>
        <Link
          href="/documents"
          className="flex min-h-24 flex-col justify-between gap-sm rounded-lg border border-border-subtle bg-bg-surface p-lg"
        >
          <Icon name="description" className="text-text-brand" />
          <span className="text-body-2-semibold">Dokumen siap dibuat</span>
        </Link>
      </div>

      {status === "done" && next.length > 0 && (
        <section className="space-y-md">
          <h2 className="text-h3">Berikutnya</h2>
          <ul className="space-y-md">
            {next.map((o) => (
              <li
                key={o.obligation_id}
                className="space-y-sm rounded-lg border border-border-subtle bg-bg-surface p-lg"
              >
                <Chip tone="neutral">{TRACK_TAG[o.track]}</Chip>
                <p className="break-words text-body-1-semibold">{o.title}</p>
                <p className="line-clamp-1 text-body-2 text-text-secondary">{o.requirement_text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
      <DisclaimerBanner />
    </Screen>
  );
}
